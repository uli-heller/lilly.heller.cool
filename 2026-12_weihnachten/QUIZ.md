# Meldung bei richtiger Antwort pro Seite

Standardmäßig erscheint nach einer richtigen Antwort `✅ Richtig! Gut gemacht.`
(`quiz-basis.js`: `DEFAULT_SUCCESS_MESSAGE`). Dieser Text lässt sich global,
pro Seite und optional pro Antwortregel überschreiben.

Die Meldung wird angezeigt, wenn nach der richtigen Antwort auf derselben Seite
gewartet wird (also nicht bei `continue-on-wrong-answer` bzw.
`continue-on-correct-answer` mit Wert `y`, wo direkt zur nächsten Seite
gesprungen wird). Beim Wiederherstellen eines gespeicherten Fortschritts wird
ebenfalls die Meldung der jeweiligen Seite verwendet.

## JavaScript-Variante (`pages`)

```js
const successMessage = "✅ Richtig!"; // optional: Standard für alle Seiten

const pages = [
  {
    pageId: "station-1",
    question: "Welches Wort wird fett dargestellt?",
    successMessage: "✅ Genau! „fett“ ist der gesuchte Begriff.",
    answers: [
      { match: "fett", next: "station-2", successMessage: "✅ Perfekt, weiter geht's!" }
    ]
  },
  {
    pageId: "station-5",
    question: "Wie heißt die Hauptstadt von Deutschland?",
    successMessage: "✅ Berlin – damit hast du das Quiz abgeschlossen!",
    answers: [{ match: "Berlin" }]
  }
];
```

## Dokument-Variante (`<quiz>`)

Auf einer `<page>` kann die Meldung als Kindelement oder als Attribut stehen;
das Kindelement hat Vorrang:

```html
<quiz id="beispielquiz" success-message="✅ Richtig!">
  <page pageId="station-1">
    <question>Welches Wort wird fett dargestellt?</question>
    <success-message>✅ Genau! „fett“ ist der gesuchte Begriff.</success-message>
    <answers>
      <answer match="fett" next="station-2" success-message="✅ Perfekt, weiter geht's!"></answer>
    </answers>
  </page>

  <page pageId="station-5" success-message="✅ Berlin – damit hast du das Quiz abgeschlossen!">
    <question>Wie heißt die Hauptstadt von Deutschland?</question>
    <answers>
      <answer match="Berlin"></answer>
    </answers>
  </page>
</quiz>
```

## Gültigkeit und Reihenfolge

Die Meldung wird in dieser Reihenfolge bestimmt (erster nicht leerer Wert):

1. `successMessage` / `success-message` der getroffenen Antwortregel (`<answer>`)
2. `successMessage` / `success-message` der Seite (`<page>`)
3. `successMessage` / `success-message` des Quiz (`<quiz>` bzw. globale Variable)
4. Standardtext `✅ Richtig! Gut gemacht.`

Der eigene Text wird unverändert ausgegeben (also ohne automatisch ergänztes
`✅`) und als reiner Text gesetzt, nicht als HTML.

## Groß-/Kleinschreibung bei Antwortregeln

Antwortregeln werden standardmäßig **ohne** Berücksichtigung von Groß-/Kleinschreibung
geprüft; die **erste** passende Regel bestimmt das Ziel (`next`). Sollen sich
Regeln nur durch Groß-/Kleinschreibung unterscheiden, markiere die betroffene
Regel mit `case-sensitive="y"` (Dokument-Variante) bzw. `caseSensitive: true`
(JavaScript-Variante):

```html
<answers>
  <answer match="Kornwestheim" next="hilfe-1" case-sensitive="y"></answer>
  <answer match="kornwestheim" next="frage-2" case-sensitive="y"></answer>
</answers>
```

```js
answers: [
  { match: "Kornwestheim", next: "hilfe-1", caseSensitive: true },
  { match: "kornwestheim", next: "frage-2", caseSensitive: true }
]
```

Für Regex-Regeln (`regex="y"` bzw. `/.../`) steuern die Regex-Flags die
Groß-/Kleinschreibung: ohne `i` case-sensitiv, mit `i` case-insensitiv.
Beispiel: `<answer match="^Kornwestheim$" regex="y" next="hilfe-1">`.

## „Zurück"-Button

Ab der zweiten besuchten Seite erscheint bei jeder Frage ein Button
`← Zurück`, der zur zuletzt besuchten Seite zurückkehrt. Der Verlauf folgt den
tatsächlichen `next`-Sprüngen (nicht einfach `Seite - 1`), wird im
Fortschritt gespeichert und beim Zurückgehen werden die Ergebnisse der
verlassenen Seite verworfen, damit beim erneuten Beantworten keine Doppelungen
entstehen.

Der Button lässt sich bei Bedarf abschalten:

- Dokument-Variante: `<quiz show-back-button="n" ...>`
- JavaScript-Variante: `const showBackButton = "n";`

Standard ist `"y"` (eingeschaltet).

## Hilfe per Knopf anzeigen

Standardmäßig erscheint der Hilfebutton nur bei Seiten mit
`continue-on-wrong-answer="y"`; die Hinweise werden dort außerdem automatisch
nach falschen Antworten eingeblendet. Mit `show-hint-button="y"` auf einer
`<page>` (bzw. `showHintButton: true` in `pages`) ist der Button **immer**
verfügbar, auch wenn `continue-on-wrong-answer="n"` gilt – die Hilfe kann dann
schon vor der ersten Antwort per Klick eingeblendet werden:

```html
<page pageId="alte-schmiede" show-hint-button="y" hint-button-text="💡 Hilfe anzeigen">
  ...
  <continue-on-wrong-answer>n</continue-on-wrong-answer>
  <hints>
    <hint>Wenn ihr bei der Kirche steht und hangabwärts schaut, dann rechts halten!</hint>
  </hints>
</page>
```

In der JavaScript-Variante:

```js
{
  pageId: "alte-schmiede",
  showHintButton: true,
  hintButtonText: "💡 Hilfe anzeigen",
  continueOnWrongAnswer: "n",
  hints: ["Wenn ihr bei der Kirche steht und hangabwärts schaut, dann rechts halten!"]
}
```

`hint-button-text` / `hintButtonText` ist optional; ohne Angabe bleibt der
bisherige Text („💡 Hilfestellung anzeigen“, bei mehreren noch ausstehenden
Hinweisen Plural). Umgekehrt blendet `show-hint-button="n"` /
`showHintButton: false` den Button auch dann aus, wenn
`continue-on-wrong-answer="y"` gesetzt ist.

Jeder Klick auf den Button blendet **nur den nächsten** Hinweis ein (erst
„Tipp 1", dann „Tipp 1" + „Tipp 2" usw.); sind alle Hinweise sichtbar,
verschwindet der Button. Auch bei falschen Antworten werden Hinweise
schrittweise aufgedeckt, und bereits angezeigte Hinweise bleiben erhalten.
Der aktuelle Stand wird im Fortschritt gespeichert.
