# Quiz-Styling anpassen

Die Gestaltung ist vom Quizinhalt und von der Quizlogik getrennt:

- `quiz-basis.css`: Grundlayout und Darstellung der Quiz-Elemente; normalerweise nicht ändern.
- `quiz-styling.css`: Farben sowie Abstände und Schriftgestaltung des Standardthemes.
- `quiz-styling.js`: Logo, Spruch und Texte für die Fußzeile im Standardtheme.
- `logo.svg`: austauschbares Beispiel-Logo des Standardthemes.
- `quiz-styling-dp.css`: vollständiges gelbes DP-Theme als Alternative zum Standardtheme.
- `quiz-styling-dp.js`: DP-Logo, DP-Spruch und Fußzeilentexte für das DP-Theme.
- `dp-logo.svg`: lokales DP-Logo mit Schriftzug; es werden keine Bilder von daemons-point.com nachgeladen.
- `quiz-styling-weihnacht.css`: Weihnachtsthema „Lillys Weihnachtsrätsel“.
- `quiz-styling-weihnacht.js`: Katzenbild, Titel, Spruch und Fußzeilentexte für das Weihnachtsthema.
- `weihnachts-katze.jpg`: Bild für das Weihnachtsthema (80 × 60 px dargestellt).

## Theme beim Erstellen des Quiz auswählen

Das Theme wird **in der HTML-Datei des Quiz** festgelegt, nicht durch eine Schaltfläche für Quizteilnehmer. `quiz-basis.css`, `quiz-basis.js` und die Quizinhalte bleiben bei allen Themes unverändert. Es darf jeweils nur eines der Themes eingebunden werden.

Für das **Standardtheme** stehen im `<head>` und am Ende des `<body>` diese beiden Angaben:

```html
<link rel="stylesheet" href="quiz-styling.css">
<script src="quiz-styling.js"></script>
```

Für das **gelbe DP-Theme** werden nur die beiden Dateinamen ersetzt:

```html
<link rel="stylesheet" href="quiz-styling-dp.css">
<script src="quiz-styling-dp.js"></script>
```

Die vollständige Reihenfolge im `<head>` lautet damit beispielsweise:

```html
<link rel="stylesheet" href="quiz-basis.css">
<link rel="stylesheet" href="quiz-styling-dp.css">
```

Und am Ende des `<body>`:

```html
<script src="quiz-styling-dp.js"></script>
<script src="quiz-basis.js"></script>
```

Für das **Weihnachtsthema „Lillys Weihnachtsrätsel“** werden ebenfalls nur die beiden Dateinamen ersetzt:

```html
<link rel="stylesheet" href="quiz-styling-weihnacht.css">
<script src="quiz-styling-weihnacht.js"></script>
```

Zum Zurückwechseln werden `-dp` beziehungsweise `-weihnacht` in beiden Dateinamen wieder entfernt. Wenn mehrere Varianten gleichzeitig bereitgestellt werden sollen, wird die HTML-Datei kopiert und in jeder Kopie eines der Themes referenziert. Beim Ausliefern des DP-Themes müssen `quiz-styling-dp.css`, `quiz-styling-dp.js` und `dp-logo.svg`, beim Weihnachtsthema `quiz-styling-weihnacht.css`, `quiz-styling-weihnacht.js` und `weihnachts-katze.jpg` zusammen mit der HTML-Datei kopiert werden.

Die Dateien `quiz.html`, `quiz-document.html`, `quiz-javascript.html`, `index-kombiniert.html` und `weihnachts-quiz.html` verwenden derzeit das Weihnachtsthema; `encrypt-pq-solokey.html` verwendet das DP-Theme.

## Kopfzeile

In der jeweiligen `quiz-styling-*.js` können der Pfad zum Logo, dessen Alternativtext, ein optionaler Titel neben dem Logo und der Spruch rechts daneben angepasst werden:

```js
window.quizStyling = {
  logo: {
    src: "logo.svg",
    alt: "Logo meiner Organisation"
  },
  title: "Mein Quiz",
  slogan: "Gemeinsam Wissen entdecken.",
  createdAt: "2026-12-04T09:00:00+01:00",
  copyright: "© 2026 Meine Organisation",
  confidentiality: "Vertraulich – nur für den internen Gebrauch."
};
```

Der Logo-Pfad wird relativ zur HTML-Datei aufgelöst. Neben SVG sind beispielsweise auch JPG, PNG und WebP möglich. Logo und Titel stehen links beieinander, der Spruch rechts. Ein leerer Titel (`title: ""`) blendet den Titel aus. Auf schmalen Bildschirmen stehen die Bereiche untereinander.

## Fußzeile und Erstellungszeitpunkt

`createdAt` ist der feste Erstellungszeitpunkt des Quiz und nicht der Zeitpunkt, an dem jemand die Seite öffnet. Empfohlen wird ein ISO-Wert:

- Nur Datum: `"2026-12-04"`
- Datum und Uhrzeit mit Zeitzone: `"2026-12-04T09:00:00+01:00"`

Die Ausgabe erfolgt deutsch formatiert in einem HTML-`time`-Element; der ursprüngliche Wert bleibt maschinenlesbar erhalten. `copyright` und `confidentiality` werden als eigene Angaben in der Fußzeile dargestellt.

Leere Texte (`""`) blenden die jeweilige Angabe aus. Wenn Logo und Spruch leer sind, entfällt die gesamte Kopfzeile. Wenn alle drei Fußzeilenwerte leer sind, entfällt die gesamte Fußzeile.

## Farben und Abstände

Die CSS-Variablen am Anfang von `quiz-styling.css`, `quiz-styling-dp.css` beziehungsweise `quiz-styling-weihnacht.css` steuern unter anderem Primärfarbe, Hintergrund, Text und Rahmen. Weitere CSS-Regeln können ebenfalls in der jeweiligen Datei ergänzt werden. Da das Theme nach `quiz-basis.css` eingebunden wird, überschreibt es gleich spezifische Basisregeln.

Die Standarddateien sind bereits in `quiz.html`, `quiz-document.html`, `quiz-javascript.html` und `index-kombiniert.html` eingebunden. Das jeweils gewählte Styling-Skript muss vor `quiz-basis.js` geladen werden.
