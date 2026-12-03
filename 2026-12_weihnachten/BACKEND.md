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

Das Backend sollte bei einem Reverse Proxy auf demselben Host nur auf `127.0.0.1` lauschen. Der Reverse Proxy leitet `/api/ergebnisse` an `http://127.0.0.1:8080/api/ergebnisse` weiter und übernimmt TLS.

## Betrieb im Container mit externem Reverse Proxy

Wenn der Reverse Proxy – beispielsweise unter `https://quiz-results.heller.cool` – auf einem anderen Server läuft, muss der Container-Prozess auf allen Container-Interfaces lauschen:

```bash
HOST=0.0.0.0 PORT=8080 QUIZ_DATA_DIR=/data python3 backend.py
```

`/data` sollte als Volume eingebunden werden, damit die Ergebnisse einen Neustart oder die Neuerstellung des Containers überstehen. Der Port 8080 muss aus dem Container-Netzwerk für den Reverse Proxy erreichbar sein, sollte aber nicht unnötig öffentlich ins Internet freigegeben werden.

Der Proxy leitet HTTPS extern an HTTP intern weiter:

```text
Browser
  POST https://quiz-results.heller.cool/api/ergebnisse
       │
       ▼
Externer Reverse Proxy mit TLS-Zertifikat
       │  HTTP, Pfad unverändert weiterreichen
       ▼
Container: http://backend:8080/api/ergebnisse
```

Beispiel für **Apache 2.4** im vorhandenen HTTPS-VirtualHost (`quiz-backend:8080` durch die erreichbare Container-Adresse ersetzen):

```apache
<VirtualHost *:443>
    ServerName quiz-results.heller.cool

    SSLEngine on
    # Die bereits vorhandenen SSLCertificateFile-/SSLCertificateKeyFile-
    # Anweisungen bleiben unverändert.

    ProxyPreserveHost On
    ProxyPass "/api/ergebnisse" "http://quiz-backend:8080/api/ergebnisse"
    ProxyPassReverse "/api/ergebnisse" "http://quiz-backend:8080/api/ergebnisse"
    RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

Dafür werden die Apache-Module `proxy`, `proxy_http`, `headers` und `ssl` benötigt. Unter Debian/Ubuntu können sie so aktiviert werden:

```bash
sudo a2enmod proxy proxy_http headers ssl
sudo apache2ctl configtest
sudo systemctl reload apache2
```

Der Request-Pfad `/api/ergebnisse` bleibt bei dieser Konfiguration erhalten. Apache leitet dabei sowohl `POST` als auch `OPTIONS` weiter; eine gesonderte Regel für die CORS-Prüfung ist nicht erforderlich. `X-Forwarded-For` wird von Apache standardmäßig ergänzt.

Im Frontend steht dann:

```js
const POST_URL = "https://quiz-results.heller.cool/api/ergebnisse";
```

Liegt die Quizseite auf einer anderen Origin, beispielsweise `https://lernen.example.de`, wird zusätzlich deren Origin im Backend freigegeben:

```bash
HOST=0.0.0.0 \
PORT=8080 \
QUIZ_DATA_DIR=/data \
ALLOWED_ORIGIN=https://lernen.example.de \
python3 backend.py
```

Die Origin besteht nur aus Schema, Hostname und gegebenenfalls Port – ohne Pfad oder abschließenden Schrägstrich. Wird die Quizseite ebenfalls über `https://quiz-results.heller.cool` ausgeliefert, ist keine CORS-Einstellung nötig.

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
