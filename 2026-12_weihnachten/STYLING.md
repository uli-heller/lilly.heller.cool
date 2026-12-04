# Quiz-Styling anpassen

Die Gestaltung ist vom Quizinhalt und von der Quizlogik getrennt:

- `quiz-basis.css`: Grundlayout und Darstellung der Quiz-Elemente; normalerweise nicht ändern.
- `quiz-styling.css`: eigene Farben sowie Abstände und Schriftgestaltung für Kopf- und Fußzeile.
- `quiz-styling.js`: Logo, Spruch und Texte für die Fußzeile.
- `logo.svg`: austauschbares Beispiel-Logo.

## Kopfzeile

In `quiz-styling.js` können der Pfad zum Logo, dessen Alternativtext und der Spruch rechts daneben angepasst werden:

```js
window.quizStyling = {
  logo: {
    src: "logo.svg",
    alt: "Logo meiner Organisation"
  },
  slogan: "Gemeinsam Wissen entdecken.",
  createdAt: "2026-12-04T09:00:00+01:00",
  copyright: "© 2026 Meine Organisation",
  confidentiality: "Vertraulich – nur für den internen Gebrauch."
};
```

Der Logo-Pfad wird relativ zur HTML-Datei aufgelöst. Neben SVG sind beispielsweise auch PNG und WebP möglich. Das Logo erscheint links, der Spruch rechts. Auf schmalen Bildschirmen stehen sie untereinander.

## Fußzeile und Erstellungszeitpunkt

`createdAt` ist der feste Erstellungszeitpunkt des Quiz und nicht der Zeitpunkt, an dem jemand die Seite öffnet. Empfohlen wird ein ISO-Wert:

- Nur Datum: `"2026-12-04"`
- Datum und Uhrzeit mit Zeitzone: `"2026-12-04T09:00:00+01:00"`

Die Ausgabe erfolgt deutsch formatiert in einem HTML-`time`-Element; der ursprüngliche Wert bleibt maschinenlesbar erhalten. `copyright` und `confidentiality` werden als eigene Angaben in der Fußzeile dargestellt.

Leere Texte (`""`) blenden die jeweilige Angabe aus. Wenn Logo und Spruch leer sind, entfällt die gesamte Kopfzeile. Wenn alle drei Fußzeilenwerte leer sind, entfällt die gesamte Fußzeile.

## Farben und Abstände

Die CSS-Variablen am Anfang von `quiz-styling.css` steuern unter anderem Primärfarbe, Hintergrund, Text und Rahmen. Weitere CSS-Regeln können ebenfalls in dieser Datei ergänzt werden. Da sie nach `quiz-basis.css` eingebunden wird, überschreibt sie gleich spezifische Basisregeln.

Beide Stylesheets und `quiz-styling.js` sind bereits in `quiz.html`, `quiz-document.html`, `quiz-javascript.html` und `index-kombiniert.html` eingebunden. `quiz-styling.js` muss vor `quiz-basis.js` geladen werden.
