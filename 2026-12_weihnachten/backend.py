#!/usr/bin/env python3
"""Kleines, abhängigkeitsfreies Backend für die Quiz-Ergebnisse."""

import json
import os
import re
import tempfile
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8080"))
DATA_DIR = Path(os.environ.get("QUIZ_DATA_DIR", "./quiz-daten")).resolve()
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "").strip()
OIDC_USER_HEADER = "X-OIDC-User"
MAX_BODY_SIZE = 1024 * 1024


def safe_component(value):
    """Erzeugt einen sicheren Datei- bzw. Verzeichnisnamen."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("quizId und nutzerkennung müssen nicht-leere Texte sein")
    value = re.sub(r"[^\w.@+-]+", "_", value.strip(), flags=re.UNICODE)
    value = value.strip(" .")[:100].rstrip(" .")
    if not value:
        raise ValueError("quizId und nutzerkennung enthalten keine verwendbaren Zeichen")
    return value


def save_document(quiz_id, user_id, extension, write_content):
    """Speichert ein Ergebnisdokument atomar unter einer eindeutigen Datei."""
    quiz_id = safe_component(quiz_id)
    user_id = safe_component(user_id)
    quiz_dir = DATA_DIR / quiz_id
    quiz_dir.mkdir(parents=True, exist_ok=True)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    base_name = f"{user_id}_{timestamp}"

    # Der exklusive Link verhindert, dass gleichzeitige Requests Dateien überschreiben.
    for counter in range(1000):
        suffix = "" if counter == 0 else f"_{counter}"
        destination = quiz_dir / f"{base_name}{suffix}.{extension}"
        temporary_name = None
        try:
            # Erst in eine temporäre Datei schreiben, dann atomar verlinken.
            fd, temporary_name = tempfile.mkstemp(dir=quiz_dir, prefix=".tmp-", suffix=f".{extension}")
            with os.fdopen(fd, "w", encoding="utf-8") as file:
                write_content(file)
            os.link(temporary_name, destination)
            return destination.relative_to(DATA_DIR).as_posix()
        except FileExistsError:
            continue
        finally:
            if temporary_name:
                Path(temporary_name).unlink(missing_ok=True)

    raise RuntimeError("Zu viele Dateinamens-Kollisionen")


def save_payload(payload):
    def write_json(file):
        json.dump(payload, file, ensure_ascii=False, indent=2)
        file.write("\n")

    return save_document(payload.get("quizId"), payload.get("nutzerkennung"), "json", write_json)


def save_markdown(markdown, quiz_id, user_id):
    if not markdown.strip():
        raise ValueError("Markdown-Dokument darf nicht leer sein")

    def write_markdown(file):
        file.write(markdown.rstrip() + "\n")

    return save_document(quiz_id, user_id, "md", write_markdown)


class QuizHandler(BaseHTTPRequestHandler):
    server_version = "QuizBackend/1.0"

    def end_headers(self):
        if ALLOWED_ORIGIN:
            self.send_header("Access-Control-Allow-Origin", ALLOWED_ORIGIN)
            self.send_header("Vary", "Origin")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def authenticated_user(self):
        """Liest die ausschließlich vom vertrauenswürdigen Reverse Proxy gesetzte Identität."""
        return self.headers.get(OIDC_USER_HEADER, "").strip()

    def do_OPTIONS(self):
        if urlparse(self.path).path != "/api/ergebnisse":
            self.send_json(404, {"fehler": "Endpunkt nicht gefunden"})
            return
        self.send_response(204)
        self.send_header("Allow", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Quiz-Id, X-Quiz-User")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        if urlparse(self.path).path != "/api/ergebnisse":
            self.send_json(404, {"fehler": "Endpunkt nicht gefunden"})
            return

        content_type = self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
        if content_type not in ("application/json", "text/markdown"):
            self.send_json(415, {"fehler": "Content-Type muss application/json oder text/markdown sein"})
            return

        try:
            length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            length = -1
        if length < 0:
            self.send_json(411, {"fehler": "Content-Length fehlt oder ist ungültig"})
            return
        if length > MAX_BODY_SIZE:
            self.send_json(413, {"fehler": "Daten sind zu groß"})
            return

        try:
            body = self.rfile.read(length).decode("utf-8")
            authenticated_user = self.authenticated_user()
            if content_type == "application/json":
                payload = json.loads(body)
                if not isinstance(payload, dict) or not isinstance(payload.get("ergebnisse"), list):
                    raise ValueError("JSON muss ein Objekt mit einer Ergebnisliste sein")
                if authenticated_user:
                    payload["nutzerkennung"] = authenticated_user
                filename = save_payload(payload)
            else:
                quiz_id = unquote(self.headers.get("X-Quiz-Id", ""), errors="strict")
                user_id = unquote(self.headers.get("X-Quiz-User", ""), errors="strict")
                filename = save_markdown(body, quiz_id, authenticated_user or user_id)
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            self.send_json(400, {"fehler": str(error)})
            return
        except OSError as error:
            self.log_error("Fehler beim Speichern: %s", error)
            self.send_json(500, {"fehler": "Ergebnisse konnten nicht gespeichert werden"})
            return

        self.send_json(201, {"status": "ok", "datei": filename})

    def do_GET(self):
        if urlparse(self.path).path != "/api/benutzer":
            self.send_json(404, {"fehler": "Endpunkt nicht gefunden"})
            return

        user_id = self.authenticated_user()
        if not user_id:
            self.send_json(401, {"fehler": "Keine OIDC-Nutzerkennung übergeben"})
            return
        self.send_json(200, {"nutzerkennung": user_id})


if __name__ == "__main__":
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Quiz-Backend: http://{HOST}:{PORT}/api/ergebnisse")
    print(f"Datenverzeichnis: {DATA_DIR}")
    ThreadingHTTPServer((HOST, PORT), QuizHandler).serve_forever()
