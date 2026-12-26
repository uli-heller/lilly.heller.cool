# Quiz-Format (v2)

Das Quiz kann auf zwei Arten definiert werden. Beide Varianten werden von
derselben Darstellung/Logik (`quiz-basis.js`) verarbeitet und verwenden
dieselben Feldnamen.

- **Dokument-Variante:** `<quiz>`-Block in der HTML-Datei (siehe `quiz-document.html`).
- **JavaScript-Variante:** `const quiz = { ... }` und `const pages = [ ... ]`
  (siehe `quiz-javascript.html`).

Es gibt keinen Legacy-Modus mehr: die unten gezeigte Struktur ist die kanonische.

## Grundregeln

- **Booleans** sind echte Wahrheitswerte: in XML als Elementinhalt
  `<post-each-answer>false</post-each-answer>`, in JS als `true`/`false`.
- **Dokument-Variante:** konfigurierbare Werte stehen als **Kindelemente**
  (nicht als Attribute), damit sie einzeln auskommentiert werden können. Das
  `<quiz>`-Element selbst trägt keine Konfigurationsattribute.
- **Eindeutige Begriffe:** `id` (Quiz/Seite), `label` (Button/Option),
  `input` (Eingabe-UI), `rules` (Auswertung), `buttons` (Navigationsaktionen),
  `hints` (Hilfen).
- **Dokument-Element für die Eingabe:** `<input-field>` statt `<input>`, weil
  `<input>` in HTML ein Void-Element ist und keine Kindelemente (`<type>`,
  `<rows>`, `<options>` …) enthalten darf. In der JavaScript-Variante bleibt
  der Feldname `input`.

## Quiz-Ebene

```xml
<quiz>
  <id>beispielquiz</id>
  <user-id>anonymous</user-id>
  <login-button-text>Starten</login-button-text>
  <post-url>https://example.org/api/results</post-url>
  <post-enabled>true</post-enabled>          <!-- false: alle POSTs abschalten -->
  <post-each-answer>false</post-each-answer>
  <post-format>both</post-format>            <!-- json | md | both -->
  <show-final-document>true</show-final-document>
  <show-back-button>true</show-back-button>
  <success-message>✅ Richtig!</success-message> <!-- optional, globaler Standard -->

  <page>...</page>
</quiz>
```

```js
const quiz = {
  id: "beispielquiz",
  userId: "anonymous",
  loginButtonText: "Starten",
  postUrl: "https://example.org/api/results",
  postEnabled: true, // false: alle POSTs abschalten
  postEachAnswer: false,
  postFormat: "both",
  showFinalDocument: true,
  showBackButton: true,
  successMessage: "✅ Richtig!" // optional
};
```

`show-back-button` ist standardmäßig `true` (Button „← Zurück" ab der zweiten
besuchten Seite).

`post-enabled` / `postEnabled` ist standardmäßig `true`. Bei `false` werden
weder Zwischen-POSTs (`post-each-answer`) noch Abschluss-POSTs gesendet; die
Abschlussseite zeigt dann „✅ Das Quiz ist abgeschlossen." ohne Sende-Status.

## Seite (gemeinsame Felder)

```xml
<page>
  <id>station-1</id>
  <content>## Markdown-Inhalt</content>
  <question>Frage?</question>
  <success-message>✅ Genau!</success-message>        <!-- optional -->
  <continue-on-wrong-answer>false</continue-on-wrong-answer>
  <continue-on-correct-answer>true</continue-on-correct-answer>
  <show-hint-button>false</show-hint-button>          <!-- optional -->
  <hint-button-text>💡 Hilfe anzeigen</hint-button-text> <!-- optional -->

  <!-- genau EIN Interaktions-Block: <input-field> ODER <buttons> -->
  <!-- optional <rules> (für text/multiline/select/scale) -->
  <!-- optional <hints> -->
</page>
```

- `<continue-on-wrong-answer>true</continue-on-wrong-answer>`: weiter auch bei
  falscher/leerer Antwort.
- `continue-on-correct-answer="true"`: nach richtiger Antwort sofort weiter
  (ohne Erfolgsbox); sonst bleibt die Seite stehen und zeigt die Erfolgsbox.
- `show-hint-button`: `true` blendet den Hilfebutton dauerhaft ein; ohne Angabe
  erscheint er nur, wenn `continue-on-wrong-answer` `true` ist.

## Interaktion: Eingabe + Regeln

### Text (einzeilig, Standard)

```xml
<input-field>
  <type>text</type>
</input-field>
<rules>
  <rule>
    <match>fett</match>
    <next>station-2</next>
  </rule>
</rules>
```

### Mehrzeiliger Text

```xml
<input-field>
  <type>multiline</type>
  <rows>5</rows>
</input-field>
```

(Ohne `<rules>` ist die Eingabe frei und wird beim Weitergehen gespeichert.)

### Auswahl (Select)

Optionen sind Anzeige; `next` beziehungsweise `finish` sitzt an der Option
(keine Duplikate). Für Sonderfälle können zusätzlich `<rules>` verwendet werden.

```xml
<input-field>
  <type>select</type>
  <options>
    <option>
      <label>Apfel</label>
      <next>station-4</next>
    </option>
    <option>
      <label>Birne</label>
      <next>station-4</next>
    </option>
  </options>
</input-field>
```

### Skala

```xml
<input-field>
  <type>scale</type>
  <minimum>0</minimum>
  <maximum>100</maximum>
  <start-value>50</start-value>
  <step>1</step>
  <minimum-label>überhaupt nicht</minimum-label>
  <maximum-label>toll, es gibt nix besseres</maximum-label>
</input-field>
<rules>
  <rule>
    <match>50</match>
    <next>station-5</next>
  </rule>
</rules>
```

## Interaktion: Buttons (Navigation/Aktion)

Buttons sind ein eigener Block (keine Eingabe, keine Regeln):

```xml
<buttons>
  <button>
    <label>OK</label>
    <next>station-1</next>
  </button>
  <button>
    <label>Hilfe</label>
    <show-hint>true</show-hint>
  </button>
  <button>
    <label>Direkt abschließen</label>
    <finish>true</finish>
  </button>
</buttons>
```

`finish: true` (`<finish>true</finish>`) beendet das Quiz und zeigt die
Abschlussseite. Es kann an Buttons, Regeln und Select-Optionen stehen und hat
Vorrang vor `next`. Es gibt keine reservierte Seiten-`id` für das Ende.

## Regeln (`<rule>` / `rules[]`)

Eine Regel vergleicht die Eingabe mit `match`. Die **erste** passende Regel
gewinnt.

- `match` (Text): Vergleichswert.
- `next` (optional): Ziel-Seiten-`id`; ohne Angabe geht es zur nächsten Seite der Reihe nach.
- `finish` (optional, `false`): `true` beendet das Quiz (Vorrang vor `next`).
- `case-sensitive` (optional, `false`): Groß-/Kleinschreibung beachten.
- `regex` (optional, `false`): `match` als regulären Ausdruck (JavaScript
  `RegExp`) auswerten.
- `success-message` (optional): Meldung nur für diese Regel.

```xml
<rules>
  <rule>
    <match>Kornwestheim</match>
    <next>hilfe-1</next>
    <case-sensitive>true</case-sensitive>
  </rule>
  <rule>
    <match>kornwestheim</match>
    <next>frage-2</next>
  </rule>
</rules>
```

Regex-Beispiel (case-sensitiv, weil ohne `i`): `<match>^Kornwestheim$</match>`
mit `<regex>true</regex>`.

## Hinweise

```xml
<hints>
  <hint>Erster Hinweis.</hint>
  <hint>Zweiter Hinweis.</hint>
</hints>
```

- Hilfebutton-Klick blendet **einen weiteren** Hinweis ein (schrittweise).
- Bei falschen Antworten werden Hinweise ebenfalls schrittweise aufgedeckt.
- Bereits sichtbare Hinweise bleiben erhalten; der Stand wird im Fortschritt
  gespeichert.

## Erfolgs-Meldung (Reihenfolge)

Die Meldung nach richtiger Antwort wird so bestimmt (erster nicht-leerer Wert):

1. `success-message` der getroffenen Regel
2. `success-message` der Seite
3. `success-message` des Quiz
4. Standard: `✅ Richtig! Gut gemacht.`

Die Meldung wird als reiner Text ausgegeben (kein HTML) und nur angezeigt,
wenn die Seite nach der richtigen Antwort stehen bleibt (also nicht bei
`continue-on-correct-answer: true` / direktem `next`-Sprung).

## Navigation / Verlauf

- „Zurück" führt zur tatsächlich zuvor besuchten Seite (auch bei `next`-Sprüngen),
  verwirft die Ergebnisse der verlassenen Seite und wird im Fortschritt
  gespeichert.
- `finish: true` an Button, Regel oder Select-Option beendet das Quiz und zeigt
  die Abschlussseite; `next` enthält ausschließlich echte Seiten-`id`s.
