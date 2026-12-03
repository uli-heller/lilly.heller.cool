# Quiz-Backend

`backend.py` benötigt nur **Python 3.8 oder neuer**. Es gibt keine Pakete zu installieren und keine Datenbank einzurichten.

## Starten

```bash
python3 backend.py
```

Standardwerte:

- Adresse: `127.0.0.1:8080`
- Endpunkt: `POST /api/ergebnisse`
- Datenverzeichnis: `./quiz-daten`

Das Backend sollte normalerweise nur auf `127.0.0.1` lauschen. Der vorhandene Reverse Proxy leitet `/api/ergebnisse` an `http://127.0.0.1:8080/api/ergebnisse` weiter und übernimmt TLS. Wenn HTML und API unter derselben Domain erreichbar sind, funktioniert die bereits eingetragene relative Frontend-Adresse `/api/ergebnisse` ohne CORS-Konfiguration.

## Konfiguration

Alle Einstellungen sind optional und erfolgen über Umgebungsvariablen:

| Variable | Standard | Bedeutung |
|---|---|---|
| `HOST` | `127.0.0.1` | Adresse, auf der das Backend lauscht |
| `PORT` | `8080` | TCP-Port |
| `QUIZ_DATA_DIR` | `./quiz-daten` | Zielverzeichnis für die JSON-Dateien |
| `ALLOWED_ORIGIN` | leer | Nur bei abweichender Frontend-Domain setzen, z. B. `https://quiz.example.de` |

Beispiel:

```bash
QUIZ_DATA_DIR=/var/lib/quiz-daten PORT=8080 python3 backend.py
```

Das Prozesskonto benötigt Schreibrechte auf dem Datenverzeichnis.

## Gespeicherte Daten

Ein POST muss JSON mit `quizId`, `nutzerkennung` und einer Liste `ergebnisse` enthalten. Beispiel:

```json
{
  "quizId": "beispielquiz",
  "nutzerkennung": "teilnehmer-01",
  "abgeschlossenAm": "2026-12-03T12:34:56.000Z",
  "ergebnisse": []
}
```

Speicherort und Dateiname:

```text
quiz-daten/
└── beispielquiz/
    └── teilnehmer-01_20261203-123456.json
```

Der Dateiname verwendet UTC. Bei mehreren Speicherungen innerhalb derselben Sekunde wird `_1`, `_2` usw. angehängt. Datei- und Verzeichnisnamen werden bereinigt; im JSON bleiben die gesendeten IDs unverändert erhalten. Die maximale Request-Größe beträgt 1 MiB.

Kurzer Funktionstest bei laufendem Backend:

```bash
curl -i http://127.0.0.1:8080/api/ergebnisse \
  -H 'Content-Type: application/json' \
  -d '{"quizId":"testquiz","nutzerkennung":"testnutzer","ergebnisse":[]}'
```

Eine erfolgreiche Speicherung liefert HTTP `201` und den relativen Dateipfad zurück.

## Mehrere Quizze

Für jedes Quiz kann eine Kopie der HTML-Datei verwendet werden. Dort lediglich eine eindeutige ID eintragen:

```js
const QUIZ_ID = "tulpenquiz-2026";
```

Alle Quizze können dieselbe `quiz-basis.js` und dasselbe Backend verwenden. Die Ergebnisse landen automatisch in getrennten Verzeichnissen.

## Dauerbetrieb mit systemd

Beispiel für `/etc/systemd/system/quiz-backend.service` (Pfade und Benutzer anpassen):

```ini
[Unit]
Description=Quiz-Backend
After=network.target

[Service]
Type=simple
User=quizbackend
WorkingDirectory=/var/www/quiz
Environment=HOST=127.0.0.1
Environment=PORT=8080
Environment=QUIZ_DATA_DIR=/var/lib/quiz-daten
ExecStart=/usr/bin/python3 /var/www/quiz/backend.py
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Anschließend:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now quiz-backend
```

Die Nutzerkennung ist eine selbst eingegebene Kennung, keine Authentifizierung. Falls nur bestimmte Personen teilnehmen dürfen, sollte der Zugriff zusätzlich im Reverse Proxy beschränkt werden.
