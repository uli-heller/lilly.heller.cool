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
