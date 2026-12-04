(() => {
  "use strict";

  function directChild(parent, name) {
    return parent ? Array.from(parent.children).find(child => child.localName === name) : null;
  }

  function childText(parent, name) {
    return directChild(parent, name)?.textContent.trim() || "";
  }

  function parseBoolean(value) {
    if (typeof value === "boolean") return value;
    return ["1", "true", "ja", "y", "yes"].includes(String(value || "").trim().toLowerCase());
  }

  function normalizedContent(contentElement) {
    const lines = (contentElement?.innerHTML.trim() || "").split("\n");
    const indents = lines.filter(line => line.trim()).map(line => line.match(/^[ \t]*/)[0].length);
    const commonIndent = indents.length ? Math.min(...indents) : 0;
    return lines.map(line => line.slice(commonIndent)).join("\n");
  }

  function numberAttribute(element, name) {
    return element.hasAttribute(name) ? Number(element.getAttribute(name)) : undefined;
  }

  function readDocumentQuiz(quizElement) {
    const pages = Array.from(quizElement.children)
      .filter(child => child.localName === "page")
      .map(page => {
        const answer = directChild(page, "answer");
        const answersElement = directChild(page, "answers");
        const answerSource = answersElement || answer;
        const type = answerSource?.getAttribute("type") || "text";
        const answers = answersElement ? Array.from(answersElement.children)
          .filter(child => child.localName === "answer")
          .map(answerElement => ({
            match: answerElement.getAttribute("match") || "",
            next: answerElement.getAttribute("next") || ""
          })) : [];
        const data = {
          pageId: page.getAttribute("pageId") || page.getAttribute("page-id") || page.getAttribute("id") || "",
          content: normalizedContent(directChild(page, "content")),
          question: childText(page, "question"),
          answer: !answersElement && type === "text" ? childText(page, "answer") : answerSource?.getAttribute("answer") || "",
          answers,
          continueOnWrongAnswer: parseBoolean(childText(page, "continue-on-wrong-answer")),
          hints: directChild(page, "hints")
            ? Array.from(directChild(page, "hints").children)
              .filter(child => child.localName === "hint")
              .map(hint => hint.textContent.trim())
            : [childText(page, "hint")].filter(Boolean),
          type
        };

        if (type === "auswahl") {
          data.options = answersElement ? answers.map(answerRule => answerRule.match) : Array.from(answer.children)
            .filter(child => child.localName === "option")
            .map(option => option.textContent.trim());
        }

        if (type === "skala") {
          data.minimum = numberAttribute(answerSource, "minimum");
          data.maximum = numberAttribute(answerSource, "maximum");
          data.startwert = numberAttribute(answerSource, "startwert");
          data.schritt = numberAttribute(answerSource, "schritt");
          data.textMinimum = answerSource.getAttribute("text-minimum") || "";
          data.textMaximum = answerSource.getAttribute("text-maximum") || "";
        }

        return data;
      });

    return {
      quizId: quizElement.getAttribute("id") || "quiz",
      postUrl: quizElement.getAttribute("post-url") || "/api/ergebnisse",
      postEachAnswer: parseBoolean(quizElement.getAttribute("post-each-answer")),
      pages
    };
  }

  const quizElement = document.querySelector("quiz");
  const quizConfig = quizElement ? readDocumentQuiz(quizElement) : {
    quizId,
    postUrl,
    postEachAnswer: typeof postEachAnswer !== "undefined" && parseBoolean(postEachAnswer),
    pages
  };
  const quizPages = quizConfig.pages;

  if (!quizPages.length) throw new Error("Das Quiz enthält keine Seiten.");

  document.head.insertAdjacentHTML("beforeend", `
    <style>
      :root {
        --primary: #2563eb;
        --primary-hover: #1d4ed8;
        --bg: #f8fafc;
        --card-bg: #ffffff;
        --text: #1e293b;
        --muted: #64748b;
        --border: #e2e8f0;
      }

      * {
        box-sizing: border-box;
      }

      quiz {
        display: none;
      }

      body {
        font-family: system-ui, -apple-system, sans-serif;
        background: var(--bg);
        color: var(--text);
        line-height: 1.6;
        max-width: 780px;
        margin: 0 auto;
        padding: 2rem 1rem;
      }

      .progress-wrapper {
        margin-bottom: 1.5rem;
      }

      .progress-info {
        display: flex;
        justify-content: space-between;
        font-size: 0.9rem;
        color: var(--muted);
        margin-bottom: 0.4rem;
        font-weight: 600;
      }

      .progress-track {
        width: 100%;
        height: 10px;
        background: var(--border);
        border-radius: 999px;
        overflow: hidden;
      }

      .progress-fill {
        height: 100%;
        width: 0%;
        background: var(--primary);
        transition: width 0.3s ease;
      }

      .quiz-card {
        background: var(--card-bg);
        padding: 2rem;
        border-radius: 14px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
        border: 1px solid var(--border);
      }

      .content-area h1,
      .content-area h2,
      .content-area h3 {
        margin-top: 0;
        color: #0f172a;
      }

      .content-area img {
        max-width: 100%;
        height: auto;
        border-radius: 8px;
        margin: 1rem 0;
        display: block;
      }

      .content-area ul {
        padding-left: 1.4rem;
      }

      hr {
        border: 0;
        border-top: 1px solid var(--border);
        margin: 1.8rem 0;
      }

      h4 {
        margin: 0 0 1rem 0;
        font-size: 1.15rem;
      }

      label {
        display: block;
        margin-bottom: 0.4rem;
        font-weight: 600;
      }

      #login-form button {
        width: 100%;
        margin-top: 1rem;
      }

      input[type="text"],
      select {
        width: 100%;
        padding: 0.75rem 1rem;
        font-size: 1rem;
        border: 2px solid var(--border);
        border-radius: 8px;
        outline: none;
        background: var(--card-bg);
        color: var(--text);
      }

      input[type="text"]:focus,
      select:focus {
        border-color: var(--primary);
      }

      input[type="text"]:disabled,
      select:disabled {
        background: #f1f5f9;
        color: var(--muted);
      }

      .scale-value {
        margin-bottom: 0.25rem;
        color: var(--primary);
        font-size: 1.6rem;
        font-weight: 700;
        text-align: center;
      }

      input[type="range"] {
        width: 100%;
        margin: 0.5rem 0;
        accent-color: var(--primary);
        cursor: pointer;
      }

      .scale-labels {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        color: var(--muted);
        font-size: 0.9rem;
      }

      .scale-labels span {
        max-width: 45%;
      }

      .scale-labels span:last-child {
        text-align: right;
      }

      .button-group {
        display: flex;
        gap: 0.75rem;
        margin-top: 1rem;
        flex-wrap: wrap;
      }

      button {
        padding: 0.7rem 1.3rem;
        font-size: 1rem;
        font-weight: 600;
        border-radius: 8px;
        border: none;
        cursor: pointer;
        background: var(--primary);
        color: #fff;
      }

      button:hover {
        background: var(--primary-hover);
      }

      button.secondary {
        background: transparent;
        color: var(--text);
        border: 1px solid var(--border);
      }

      button.secondary:hover {
        background: #f1f5f9;
      }

      .feedback {
        padding: 0.9rem 1rem;
        border-radius: 8px;
        margin-top: 1rem;
        display: none;
        font-weight: 500;
      }

      .feedback.error {
        background: #fee2e2;
        color: #991b1b;
        border: 1px solid #fca5a5;
      }

      .feedback.success {
        background: #dcfce7;
        color: #166534;
        border: 1px solid #86efac;
      }

      .hint-box {
        background: #fef9c3;
        color: #854d0e;
        border: 1px solid #fde047;
        padding: 0.9rem 1rem;
        border-radius: 8px;
        margin-top: 0.8rem;
        display: none;
      }

      .hint-item + .hint-item {
        margin-top: 0.6rem;
      }

      .status-box {
        padding: 1rem;
        border-radius: 8px;
        margin: 1rem 0;
        font-weight: 500;
      }

      .status-sending {
        background: #e0f2fe;
        color: #075985;
      }

      .status-ok {
        background: #dcfce7;
        color: #166534;
      }

      .status-err {
        background: #fee2e2;
        color: #991b1b;
      }
    </style>
  `);

  document.body.insertAdjacentHTML("afterbegin", `
    <main>
      <article class="quiz-card" id="login-screen">
        <h2>Anmeldung</h2>
        <p>Bitte gib deine Nutzerkennung ein, bevor du das Quiz startest.</p>
        <form id="login-form">
          <label for="user-id">Nutzerkennung</label>
          <input type="text" id="user-id" placeholder="z. B. teilnehmer-01" required maxlength="100" autocomplete="username">
          <button type="submit">Quiz starten ➔</button>
        </form>
      </article>
      <div id="quiz-area" style="display: none;">
        <div class="progress-wrapper">
          <div class="progress-info">
            <span id="step-counter">Seite 1 von ${quizPages.length}</span>
            <span id="step-percent">0%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="progress-bar"></div>
          </div>
        </div>
        <article class="quiz-card" id="quiz-container">
          <div id="markdown-content" class="content-area"></div>
          <hr>
          <div>
            <h4 id="question-text"></h4>
            <form id="quiz-form">
              <input type="text" id="answer-input" placeholder="Deine Antwort hier eingeben..." required autocomplete="off">
              <select id="answer-select" style="display: none;" disabled></select>
              <div id="scale-container" style="display: none;">
                <div class="scale-value"><output id="scale-value" for="answer-scale">50</output></div>
                <input type="range" id="answer-scale" min="0" max="100" value="50" disabled>
                <div class="scale-labels">
                  <span id="scale-min-label">0</span>
                  <span id="scale-max-label">100</span>
                </div>
              </div>
              <div class="button-group">
                <button type="submit" id="action-btn">Antwort prüfen</button>
                <button type="button" id="hint-btn" class="secondary" style="display: none;">💡 Hilfestellung anzeigen</button>
              </div>
            </form>
            <div id="feedback-box" class="feedback"></div>
            <div id="hint-box" class="hint-box"></div>
            <button id="next-btn" style="display: none; margin-top: 1.5rem; width: 100%;">Weiter zur nächsten Seite ➔</button>
          </div>
        </article>
        <article class="quiz-card" id="end-screen" style="display: none; text-align: center;">
          <h2>🎉 Vielen Dank!</h2>
          <p>Du hast alle Stationen abgeschlossen.</p>
          <div id="submit-status" class="status-box status-sending">Daten werden übermittelt...</div>
          <button id="restart-btn" style="margin-top: 1rem;">Neu starten</button>
        </article>
      </div>
    </main>
  `);

  function mdToHtml(md) {
    let html = md.trim()
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:2px 5px;border-radius:4px;">$1</code>')
      .replace(/^\s*[-*] (.*$)/gim, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');
    return html.split(/\n\n+/).map(b => b.trim().startsWith('<') ? b : `<p>${b.replace(/\n/g, '<br>')}</p>`).join('\n');
  }

  let currentStep = 0, currentAttempts = [], allResults = [];
  let currentUser = "";
  let pendingNextPageId = "";
  let sendQueue = Promise.resolve();
  const el = id => document.getElementById(id);

  function getAnswerRules(data) {
    if (Array.isArray(data.answers) && data.answers.length) return data.answers;
    return data.answer !== undefined && String(data.answer).trim()
      ? [{ match: String(data.answer), next: "" }]
      : [];
  }

  function getHints(data) {
    if (Array.isArray(data.hints)) return data.hints.filter(hint => hint && hint.trim());
    return data.hint ? [data.hint] : [];
  }

  function showHints(hints) {
    el("hint-box").innerHTML = hints.map((hint, index) =>
      `<div class="hint-item"><strong>💡 Tipp ${index + 1}:</strong> ${hint}</div>`
    ).join("");
    el("hint-box").style.display = hints.length ? "block" : "none";
  }

  function loadStep(index) {
    const data = quizPages[index];
    const pct = Math.round((index / quizPages.length) * 100);
    const isSelection = data.type === "auswahl";
    const isScale = data.type === "skala";
    const isText = !isSelection && !isScale;
    const answerInput = el("answer-input");
    const answerSelect = el("answer-select");
    const answerScale = el("answer-scale");
    const hints = getHints(data);
    currentAttempts = [];
    pendingNextPageId = "";
    el("step-counter").textContent = `Seite ${index + 1} von ${quizPages.length}`;
    el("step-percent").textContent = `${pct}%`;
    el("progress-bar").style.width = `${pct}%`;
    el("markdown-content").innerHTML = mdToHtml(data.content);
    el("question-text").textContent = data.question;

    answerInput.value = "";
    answerInput.style.display = isText ? "block" : "none";
    answerInput.required = isText;
    answerInput.disabled = !isText;
    answerSelect.style.display = isSelection ? "block" : "none";
    answerSelect.required = isSelection;
    answerSelect.disabled = !isSelection;
    answerSelect.replaceChildren();
    el("scale-container").style.display = isScale ? "block" : "none";
    answerScale.disabled = !isScale;

    if (isSelection) {
      const placeholder = new Option("Bitte auswählen …", "");
      placeholder.disabled = true;
      placeholder.selected = true;
      answerSelect.add(placeholder);
      const options = data.options || getAnswerRules(data).map(answerRule => answerRule.match);
      for (const option of options) {
        answerSelect.add(new Option(option, option));
      }
      answerSelect.value = "";
    }

    if (isScale) {
      const minimum = data.minimum ?? 0;
      const maximum = data.maximum ?? 100;
      const startwert = data.startwert ?? Math.round((Number(minimum) + Number(maximum)) / 2);
      answerScale.min = minimum;
      answerScale.max = maximum;
      answerScale.step = data.schritt ?? 1;
      answerScale.value = startwert;
      el("scale-value").textContent = answerScale.value;
      el("scale-min-label").textContent = data.textMinimum ? `${minimum} – ${data.textMinimum}` : minimum;
      el("scale-max-label").textContent = data.textMaximum ? `${maximum} – ${data.textMaximum}` : maximum;
    }

    el("feedback-box").style.display = "none";
    el("hint-box").style.display = "none";
    el("next-btn").style.display = "none";
    el("hint-btn").textContent = hints.length > 1 ? "💡 Hilfestellungen anzeigen" : "💡 Hilfestellung anzeigen";
    if (!parseBoolean(data.continueOnWrongAnswer)) {
      el("action-btn").textContent = "Antwort prüfen";
      el("action-btn").style.display = "inline-block";
      el("hint-btn").style.display = "none";
    } else {
      el("action-btn").textContent = (index === quizPages.length - 1) ? "Abschließen & Absenden ✔" : "Weiter ➔";
      el("action-btn").style.display = "inline-block";
      el("hint-btn").style.display = hints.length ? "inline-block" : "none";
    }
    (isSelection ? answerSelect : isScale ? answerScale : answerInput).focus();
  }

  function recordStepResult(finalVal, isCorrect) {
    allResults.push({
      seite: currentStep + 1,
      pageId: quizPages[currentStep].pageId,
      frage: quizPages[currentStep].question,
      continueOnWrongAnswer: parseBoolean(quizPages[currentStep].continueOnWrongAnswer),
      finaleEingabe: finalVal,
      korrekt: isCorrect,
      versucheAnzahl: currentAttempts.length,
      "eingabe-log": currentAttempts
    });
  }

  function createPayload() {
    return {
      quizId: quizConfig.quizId,
      nutzerkennung: currentUser,
      abgeschlossenAm: new Date().toISOString(),
      ergebnisse: JSON.parse(JSON.stringify(allResults))
    };
  }

  async function postResults(payload) {
    const res = await fetch(quizConfig.postUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  }

  function saveIntermediateResults() {
    if (!quizConfig.postEachAnswer) return;
    const payload = createPayload();
    sendQueue = sendQueue
      .then(() => postResults(payload))
      .catch(err => console.error("POST-Fehler beim Zwischenspeichern:", err, payload));
  }

  function goNext(nextPageId = "") {
    if (nextPageId) {
      const targetIndex = quizPages.findIndex(page => page.pageId === nextPageId);
      if (targetIndex < 0) throw new Error(`Unbekannte pageId: ${nextPageId}`);
      currentStep = targetIndex;
    } else {
      currentStep++;
    }
    if (currentStep < quizPages.length) loadStep(currentStep);
    else finishQuiz();
  }

  el("login-form").addEventListener("submit", e => {
    e.preventDefault();
    currentUser = el("user-id").value.trim();
    if (!currentUser) return;
    el("login-screen").style.display = "none";
    el("quiz-area").style.display = "block";
    loadStep(0);
  });

  el("quiz-form").addEventListener("submit", e => {
    e.preventDefault();
    const data = quizPages[currentStep];
    const answerField = data.type === "auswahl" ? el("answer-select") : data.type === "skala" ? el("answer-scale") : el("answer-input");
    const userVal = answerField.value.trim();
    const answerRules = getAnswerRules(data);
    const matchedAnswer = answerRules.find(answerRule =>
      String(answerRule.match ?? "").trim().toLowerCase() === userVal.toLowerCase()
    );
    const isCorrect = answerRules.length ? Boolean(matchedAnswer) : null;
    currentAttempts.push({ eingabe: userVal, korrekt: isCorrect, zeitstempel: new Date().toISOString() });

    if (parseBoolean(data.continueOnWrongAnswer)) {
      recordStepResult(userVal, isCorrect);
      saveIntermediateResults();
      goNext(matchedAnswer?.next || "");
      return;
    }

    if (isCorrect) {
      pendingNextPageId = matchedAnswer?.next || "";
      recordStepResult(userVal, true);
      saveIntermediateResults();
      el("feedback-box").textContent = "✅ Richtig! Gut gemacht.";
      el("feedback-box").className = "feedback success";
      el("feedback-box").style.display = "block";
      el("hint-box").style.display = "none";
      el("hint-btn").style.display = "none";
      answerField.disabled = true;
      el("action-btn").style.display = "none";
      el("next-btn").textContent = (currentStep === quizPages.length - 1) ? "Abschließen & Absenden ✔" : "Weiter zur nächsten Seite ➔";
      el("next-btn").style.display = "block";
      el("next-btn").focus();
    } else {
      el("feedback-box").textContent = "❌ Das ist leider nicht richtig. Versuche es noch einmal!";
      el("feedback-box").className = "feedback error";
      el("feedback-box").style.display = "block";
      showHints(getHints(data).slice(0, currentAttempts.length));
      el("hint-btn").style.display = "none";
    }
  });

  el("hint-btn").addEventListener("click", () => {
    showHints(getHints(quizPages[currentStep]));
  });

  el("answer-scale").addEventListener("input", e => {
    el("scale-value").textContent = e.target.value;
  });

  el("next-btn").addEventListener("click", () => goNext(pendingNextPageId));

  async function finishQuiz() {
    el("progress-bar").style.width = "100%";
    el("step-percent").textContent = "100%";
    el("quiz-container").style.display = "none";
    el("end-screen").style.display = "block";
    const statusEl = el("submit-status");
    statusEl.className = "status-box status-sending";
    statusEl.textContent = "Antworten werden übermittelt...";
    const payload = createPayload();

    try {
      await sendQueue;
      await postResults(payload);
      statusEl.className = "status-box status-ok";
      statusEl.textContent = "✅ Deine Antworten wurden erfolgreich gespeichert!";
    } catch (err) {
      console.error("POST-Fehler:", err, payload);
      statusEl.className = "status-box status-err";
      statusEl.textContent = "❌ Fehler beim Senden der Antworten. (JSON-Daten siehe Browser-Konsole)";
    }
  }

  function restartQuiz() {
    currentStep = 0;
    allResults = [];
    el("end-screen").style.display = "none";
    el("quiz-container").style.display = "block";
    loadStep(0);
  }

  el("restart-btn").addEventListener("click", restartQuiz);
})();
