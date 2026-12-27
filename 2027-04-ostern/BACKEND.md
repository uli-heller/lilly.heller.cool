# Survey-Backend

`backend.py` benötigt nur **Python 3.8 oder neuer**. Es gibt keine Pakete zu installieren und keine Datenbank einzurichten.

## Starten

```bash
python3 backend.py
```

Standardwerte:

- Adresse: `127.0.0.1:8080`
- Endpunkte: `POST /api/results` und `GET /api/user`
- Datenverzeichnis: `./survey-daten`

Das Backend sollte bei einem Reverse Proxy auf demselben Host nur auf `127.0.0.1` lauschen. Der Reverse Proxy leitet `/api/results` an `http://127.0.0.1:8080/api/results` weiter und übernimmt TLS.

## Betrieb im Container mit externem Reverse Proxy

Wenn der Reverse Proxy – beispielsweise unter `https://survey-results.heller.cool` – auf einem anderen Server läuft, muss der Container-Prozess auf allen Container-Interfaces lauschen:

```bash
HOST=0.0.0.0 PORT=8080 SURVEY_DATA_DIR=/data python3 backend.py
```

`/data` sollte als Volume eingebunden werden, damit die Ergebnisse einen Neustart oder die Neuerstellung des Containers überstehen. Der Port 8080 muss aus dem Container-Netzwerk für den Reverse Proxy erreichbar sein, sollte aber nicht unnötig öffentlich ins Internet freigegeben werden.

Der Proxy leitet HTTPS extern an HTTP intern weiter:

```text
Browser
  POST https://survey-results.heller.cool/api/results
       │
       ▼
Externer Reverse Proxy mit TLS-Zertifikat
       │  HTTP, Pfad unverändert weiterreichen
       ▼
Container: http://backend:8080/api/results
```

Beispiel für **Apache 2.4** im vorhandenen HTTPS-VirtualHost (`survey-backend:8080` durch die erreichbare Container-Adresse ersetzen):

```apache
<VirtualHost *:443>
    ServerName survey-results.heller.cool

    SSLEngine on
    # Die bereits vorhandenen SSLCertificateFile-/SSLCertificateKeyFile-
    # Anweisungen bleiben unverändert.

    ProxyPreserveHost On
    ProxyPass "/api/results" "http://survey-backend:8080/api/results"
    ProxyPassReverse "/api/results" "http://survey-backend:8080/api/results"
    RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

Dafür werden die Apache-Module `proxy`, `proxy_http`, `headers` und `ssl` benötigt. Unter Debian/Ubuntu können sie so aktiviert werden:

```bash
sudo a2enmod proxy proxy_http headers ssl
sudo apache2ctl configtest
sudo systemctl reload apache2
```

Der Request-Pfad `/api/results` bleibt bei dieser Konfiguration erhalten. Apache leitet dabei sowohl `POST` als auch `OPTIONS` weiter; eine gesonderte Regel für die CORS-Prüfung ist nicht erforderlich. `X-Forwarded-For` wird von Apache standardmäßig ergänzt.

Im Frontend steht dann:

```js
const postUrl = "https://survey-results.heller.cool/api/results";
```

Liegt die Survey-Seite auf einer anderen Origin, beispielsweise `https://lernen.example.de`, wird zusätzlich deren Origin im Backend freigegeben:

```bash
HOST=0.0.0.0 \
PORT=8080 \
SURVEY_DATA_DIR=/data \
ALLOWED_ORIGIN=https://lernen.example.de \
python3 backend.py
```

Die Origin besteht nur aus Schema, Hostname und gegebenenfalls Port – ohne Pfad oder abschließenden Schrägstrich. Wird die Survey-Seite ebenfalls über `https://survey-results.heller.cool` ausgeliefert, ist keine CORS-Einstellung nötig.

## Konfiguration

Alle Einstellungen sind optional und erfolgen über Umgebungsvariablen:

| Variable | Standard | Bedeutung |
|---|---|---|
| `HOST` | `127.0.0.1` | Adresse, auf der das Backend lauscht |
| `PORT` | `8080` | TCP-Port |
| `SURVEY_DATA_DIR` | `./survey-daten` | Zielverzeichnis für die JSON- und Markdown-Dateien |
| `ALLOWED_ORIGIN` | leer | Nur bei abweichender Frontend-Domain setzen, z. B. `https://survey.example.de` |

Beispiel:

```bash
SURVEY_DATA_DIR=/var/lib/survey-daten PORT=8080 python3 backend.py
```

Das Prozesskonto benötigt Schreibrechte auf dem Datenverzeichnis.

## Automatische Anmeldung mit mod_auth_openidc

Wenn Apache das Survey und die API unter derselben Origin ausliefert, kann die durch `mod_auth_openidc` festgestellte Identität direkt übernommen werden. Die folgende Konfiguration verwendet den OIDC-Claim `email` als Nutzerkennung. Sie ergänzt die bereits vorhandene Provider- und TLS-Konfiguration; die bisherige Proxy-Weiterleitung nur für `/api/results` wird dabei durch die Weiterleitung für ganz `/api/` ersetzt:

```apache
OIDCScope "openid email"
OIDCRemoteUserClaim email
OIDCAuthNHeader X-OIDC-User

ProxyPass "/api/" "http://127.0.0.1:8080/api/"
ProxyPassReverse "/api/" "http://127.0.0.1:8080/api/"

<Location "/api/">
    AuthType openid-connect
    Require valid-user
</Location>
```

Auch der Pfad der statischen Survey-Seiten muss wie bisher durch `AuthType openid-connect` und `Require valid-user` geschützt sein. `OIDCRemoteUserClaim email` wählt die E-Mail-Adresse aus; `OIDCAuthNHeader` übergibt sie als `X-OIDC-User` an das Backend. Der OIDC-Provider muss den Claim `email` für den angeforderten Scope auch tatsächlich liefern.

Das Backend darf nicht öffentlich direkt erreichbar sein, sondern ausschließlich über den konfigurierten Apache. Andernfalls könnte ein Client den Identitäts-Header selbst setzen. Bei direktem Zugriff ohne Apache bleibt die manuelle Nutzerkennung aktiv.

Beim Laden fragt das Frontend standardmäßig `GET /api/user` ab. Mit gültiger OIDC-Identität lautet die Antwort beispielsweise:

```json
{
  "userId": "teilnehmer@example.de"
}
```

In diesem Fall wird die Anmeldemaske übersprungen und das Survey startet sofort. Ohne Identitäts-Header antwortet der Endpunkt mit HTTP `401`; bei `401`, einem nicht vorhandenen Endpunkt oder einem Netzwerkfehler erscheint die bisherige manuelle Anmeldemaske.

Die Adresse kann in der JavaScript-Variante angepasst werden:

```js
const authUrl = "/api/user";
```

In der Dokument-Variante lautet die entsprechende Einstellung:

```html
<survey>
  <auth-url>/api/user</auth-url>
  ...
</survey>
```

Ein leerer Wert (`const authUrl = "";` beziehungsweise `<auth-url></auth-url>`) deaktiviert die automatische Abfrage. Bei `POST /api/results` ersetzt eine vorhandene OIDC-Identität die vom Browser gesendete Nutzerkennung im JSON und bestimmt bei JSON und Markdown den Benutzeranteil des Dateinamens. Dadurch kann die normale Browser-Anfrage keine abweichende Ablagekennung vortäuschen.

## Anmeldemaske überspringen

Mit einer vorgegebenen `userId` startet das Survey sofort, ohne die OIDC-Abfrage oder die manuelle Anmeldemaske anzuzeigen. In der JavaScript-Variante:

```js
const userId = "anonymous";
```

In der Dokument-Variante:

```html
<survey>
  <user-id>anonymous</user-id>
  ...
</survey>
```

Anstelle von `anonymous` kann auch eine andere feste Kennung verwendet werden. Ohne `userId` bleibt das bisherige Verhalten mit OIDC beziehungsweise manueller Anmeldung erhalten.

## Gespeicherte Daten

Der Endpunkt akzeptiert JSON und Markdown. Zwischenstände werden bei aktiviertem `postEachAnswer` weiterhin als JSON gesendet. Für den Abschluss stehen drei Frontend-Einstellungen zur Verfügung:

| `postFormat` | Abschluss-POSTs |
|---|---|
| `"json"` | Ein JSON-Request (Standard, bisheriges Verhalten) |
| `"md"` | Ein Markdown-Request |
| `"both"` | Zwei getrennte Requests: JSON und Markdown |

Ein JSON-POST mit `Content-Type: application/json` muss `surveyId`, `userId` und eine Liste `results` enthalten:

```json
{
  "surveyId": "beispielsurvey",
  "userId": "teilnehmer-01",
  "completedAt": "2026-12-03T12:34:56.000Z",
  "results": []
}
```

Ein Markdown-POST verwendet `Content-Type: text/markdown; charset=utf-8`. Der Request-Body ist das unveränderte, menschenlesbare Abschlussdokument:

```markdown
# Survey-Abschluss

- **Survey-ID:** beispielsurvey
- **Name des Survey-Teilnehmers:** teilnehmer-01
- **Datum:** 03.12.2026, 13:34

## Seite 1 – station-1

**Frage:** Wie heißt die Hauptstadt von Deutschland?

**Antwort:** Berlin
```

Damit das Backend die Ablagestruktur bestimmen kann, enthält dieser Request zusätzlich die Header `X-Survey-Id` und `X-Survey-User`. Das Frontend kodiert deren Werte mit `encodeURIComponent`; das Backend dekodiert sie wieder. Die IDs stehen außerdem im Dokument selbst.

Speicherort und Dateinamen bei `postFormat = "both"`:

```text
survey-daten/
└── beispielsurvey/
    ├── teilnehmer-01_20261203-123456.json
    └── teilnehmer-01_20261203-123456.md
```

Der Dateiname verwendet UTC. JSON und Markdown haben in der Regel denselben Basisnamen; bei Dateikollisionen wird unabhängig `_1`, `_2` usw. angehängt. Datei- und Verzeichnisnamen werden bereinigt, während die Dokumentinhalte unverändert bleiben. Die maximale Größe beträgt 1 MiB pro Request.

Kurze Funktionstests bei laufendem Backend:

```bash
curl -i http://127.0.0.1:8080/api/results \
  -H 'Content-Type: application/json' \
  -d '{"surveyId":"testsurvey","userId":"testnutzer","results":[]}'

curl -i http://127.0.0.1:8080/api/results \
  -H 'Content-Type: text/markdown; charset=utf-8' \
  -H 'X-Survey-Id: testsurvey' \
  -H 'X-Survey-User: testnutzer' \
  --data-binary $'# Survey-Abschluss\n\n- **Survey-ID:** testsurvey\n- **Name des Survey-Teilnehmers:** testnutzer\n- **Datum:** 03.12.2026\n'
```

Eine erfolgreiche Speicherung liefert HTTP `201` und den relativen Dateipfad zurück.

## Mehrere Surveys

Für jedes Survey kann eine Kopie der HTML-Datei verwendet werden. Dort lediglich eine eindeutige ID eintragen:

```js
const survey = {
  id: "tulpensurvey-2026"
};
```

Alle Surveys können dieselbe `survey-basis.js` und dasselbe Backend verwenden. Die Ergebnisse landen automatisch in getrennten Verzeichnissen.

## Abschlussformat und Dokumentanzeige

In der JavaScript-Variante werden beide Funktionen unabhängig voneinander konfiguriert:

```js
const survey = {
  id: "beispielsurvey",
  postFormat: "both",        // "json", "md" oder "both"
  showFinalDocument: true    // true oder false
};
```

In der Dokument-Variante lauten die entsprechenden Kindelemente:

```html
<survey>
  <id>beispielsurvey</id>
  <post-format>both</post-format>
  <show-final-document>true</show-final-document>
</survey>
```

`showFinalDocument` beziehungsweise `show-final-document` blendet am Ende eine formatierte Ansicht mit Survey-ID, Name, Datum, allen besuchten Stationen und den gegebenen Antworten ein. Zusätzlich lässt sich dort der Markdown-Quelltext aufklappen. Die Anzeige funktioniert bei jedem der drei POST-Formate und ist standardmäßig deaktiviert.

## Dauerbetrieb mit systemd

Beispiel für `/etc/systemd/system/survey-backend.service` (Pfade und Benutzer anpassen):

```ini
[Unit]
Description=Survey-Backend
After=network.target

[Service]
Type=simple
User=surveybackend
WorkingDirectory=/var/www/survey
Environment=HOST=127.0.0.1
Environment=PORT=8080
Environment=SURVEY_DATA_DIR=/var/lib/survey-daten
ExecStart=/usr/bin/python3 /var/www/survey/backend.py
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Anschließend:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now survey-backend
```

Ohne `mod_auth_openidc` ist die Nutzerkennung eine selbst eingegebene Kennung, keine Authentifizierung. Falls nur bestimmte Personen teilnehmen dürfen, sollte der Zugriff zusätzlich im Reverse Proxy beschränkt werden. Mit der oben beschriebenen OIDC-Konfiguration übernimmt das Backend dagegen die authentifizierte E-Mail-Adresse aus `X-OIDC-User`.
