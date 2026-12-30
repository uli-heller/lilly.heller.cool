(() => {
  "use strict";

  function directChild(parent, name) {
    return parent ? Array.from(parent.children).find(child => child.localName === name) : null;
  }

  function childText(parent, name) {
    return directChild(parent, name)?.textContent.trim() || "";
  }

  function parseBoolean(value, defaultValue = false) {
    if (value === undefined || value === null || value === "") return defaultValue;
    if (typeof value === "boolean") return value;
    const normalized = String(value).trim().toLowerCase();
    if (["true", "1", "yes", "y"].includes(normalized)) return true;
    if (["false", "0", "no", "n"].includes(normalized)) return false;
    return defaultValue;
  }

  function hasChild(parent, name) {
    return Boolean(directChild(parent, name));
  }

  function childBool(parent, name, defaultValue = false) {
    const node = directChild(parent, name);
    return node ? parseBoolean(node.textContent.trim(), defaultValue) : defaultValue;
  }

  function childNumber(parent, name) {
    const node = directChild(parent, name);
    if (!node) return undefined;
    const value = Number(node.textContent.trim());
    return Number.isFinite(value) ? value : undefined;
  }

  function normalizedContent(contentElement) {
    const lines = (contentElement?.innerHTML.trim() || "").split("\n");
    const indents = lines.filter(line => line.trim()).map(line => line.match(/^[ \t]*/)[0].length);
    const commonIndent = indents.length ? Math.min(...indents) : 0;
    return lines.map(line => line.slice(commonIndent)).join("\n");
  }

  const DEFAULT_SUCCESS_MESSAGE = "✅ Richtig! Gut gemacht.";

  function readRule(rule) {
    return {
      match: childText(rule, "match"),
      next: childText(rule, "next"),
      finish: childBool(rule, "finish"),
      successMessage: childText(rule, "success-message"),
      caseSensitive: childBool(rule, "case-sensitive"),
      regex: childBool(rule, "regex")
    };
  }

  function readInput(inputElement) {
    const type = childText(inputElement, "type") || "text";
    const input = { type };

    if (type === "multiline") {
      input.rows = childNumber(inputElement, "rows");
    }

    if (type === "select") {
      const optionsElement = directChild(inputElement, "options");
      input.options = optionsElement
        ? Array.from(optionsElement.children)
          .filter(child => child.localName === "option")
          .map(option => ({
            label: childText(option, "label"),
            next: childText(option, "next"),
            finish: childBool(option, "finish")
          }))
        : [];
    }

    if (type === "scale") {
      input.minimum = childNumber(inputElement, "minimum");
      input.maximum = childNumber(inputElement, "maximum");
      input.startValue = childNumber(inputElement, "start-value");
      input.step = childNumber(inputElement, "step");
      input.minimumLabel = childText(inputElement, "minimum-label");
      input.maximumLabel = childText(inputElement, "maximum-label");
    }

    return input;
  }

  function readDocumentSurvey(surveyElement) {
    const pages = Array.from(surveyElement.children)
      .filter(child => child.localName === "page")
      .map(page => {
        const inputElement = directChild(page, "input-field");
        const rulesElement = directChild(page, "rules");
        const buttonsElement = directChild(page, "buttons");
        const hintsElement = directChild(page, "hints");

        return {
          id: childText(page, "id"),
          content: normalizedContent(directChild(page, "content")),
          question: childText(page, "question"),
          successMessage: childText(page, "success-message"),
          continueOnWrongAnswer: childBool(page, "continue-on-wrong-answer"),
          continueOnCorrectAnswer: childBool(page, "continue-on-correct-answer"),
          showHintButton: hasChild(page, "show-hint-button")
            ? childBool(page, "show-hint-button")
            : undefined,
          hintButtonText: childText(page, "hint-button-text"),
          input: inputElement ? readInput(inputElement) : undefined,
          rules: rulesElement
            ? Array.from(rulesElement.children)
              .filter(child => child.localName === "rule")
              .map(readRule)
            : [],
          buttons: buttonsElement
            ? Array.from(buttonsElement.children)
              .filter(child => child.localName === "button")
              .map(button => ({
                label: childText(button, "label"),
                next: childText(button, "next"),
                finish: childBool(button, "finish"),
                showHint: childBool(button, "show-hint")
              }))
            : [],
          hints: hintsElement
            ? Array.from(hintsElement.children)
              .filter(child => child.localName === "hint")
              .map(normalizedContent)
              .filter(Boolean)
            : []
        };
      });

    return {
      id: childText(surveyElement, "id") || "survey",
      postUrl: childText(surveyElement, "post-url") || "/api/results",
      authUrl: childText(surveyElement, "auth-url") || "/api/user",
      userId: childText(surveyElement, "user-id"),
      loginButtonText: childText(surveyElement, "login-button-text") || "Survey starten ➔",
      successMessage: childText(surveyElement, "success-message"),
      postEnabled: childBool(surveyElement, "post-enabled", true),
      postEachAnswer: childBool(surveyElement, "post-each-answer"),
      postFormat: childText(surveyElement, "post-format") || "json",
      showFinalDocument: childBool(surveyElement, "show-final-document"),
      showBackButton: childBool(surveyElement, "show-back-button", true),
      pages
    };
  }

  function normalizeSurvey(config) {
    const survey = config.survey || config;
    const normalized = {
      id: String(survey.id ?? survey.surveyId ?? "survey"),
      postUrl: String(survey.postUrl ?? "/api/results"),
      authUrl: String(survey.authUrl ?? "/api/user"),
      userId: String(survey.userId ?? ""),
      loginButtonText: String(survey.loginButtonText ?? "Survey starten ➔"),
      successMessage: String(survey.successMessage ?? ""),
      postEnabled: parseBoolean(survey.postEnabled, true),
      postEachAnswer: parseBoolean(survey.postEachAnswer, false),
      postFormat: String(survey.postFormat ?? "json").trim().toLowerCase(),
      showFinalDocument: parseBoolean(survey.showFinalDocument, false),
      showBackButton: parseBoolean(survey.showBackButton, true),
      pages: Array.isArray(config.pages) ? config.pages.map(normalizePage) : []
    };

    if (normalized.postFormat === "markdown") normalized.postFormat = "md";
    if (!["json", "md", "both"].includes(normalized.postFormat)) {
      throw new Error('postFormat muss "json", "md" oder "both" sein.');
    }
    if (!normalized.pages.length) throw new Error("Das Survey enthält keine Seiten.");
    return normalized;
  }

  function normalizePage(page) {
    const input = page.input ? { ...page.input } : undefined;
    if (input && input.type === "select") {
      input.options = Array.isArray(input.options)
        ? input.options.map(option => ({
          label: String(option.label ?? ""),
          next: String(option.next ?? ""),
          finish: parseBoolean(option.finish, false)
        }))
        : [];
    }

    return {
      id: String(page.id ?? ""),
      content: String(page.content ?? ""),
      question: String(page.question ?? ""),
      successMessage: String(page.successMessage ?? ""),
      continueOnWrongAnswer: parseBoolean(page.continueOnWrongAnswer, false),
      continueOnCorrectAnswer: parseBoolean(page.continueOnCorrectAnswer, false),
      showHintButton: page.showHintButton === undefined ? undefined : parseBoolean(page.showHintButton),
      hintButtonText: String(page.hintButtonText ?? ""),
      input,
      rules: Array.isArray(page.rules)
        ? page.rules.map(rule => ({
          match: String(rule.match ?? ""),
          next: String(rule.next ?? ""),
          finish: parseBoolean(rule.finish, false),
          successMessage: String(rule.successMessage ?? ""),
          caseSensitive: parseBoolean(rule.caseSensitive, false),
          regex: parseBoolean(rule.regex, false)
        }))
        : [],
      buttons: Array.isArray(page.buttons)
        ? page.buttons.map(button => ({
          label: String(button.label ?? ""),
          next: String(button.next ?? ""),
          finish: parseBoolean(button.finish, false),
          showHint: parseBoolean(button.showHint, false)
        }))
        : [],
      hints: Array.isArray(page.hints)
        ? page.hints.map(hint => String(hint ?? "").trim()).filter(Boolean)
        : []
    };
  }

  const surveyElement = document.querySelector("survey");
  const surveyConfig = normalizeSurvey(surveyElement
    ? readDocumentSurvey(surveyElement)
    : { survey: typeof survey !== "undefined" ? survey : {}, pages: typeof pages !== "undefined" ? pages : [] });
  const surveyPages = surveyConfig.pages;

  document.body.insertAdjacentHTML("afterbegin", `
    <main>
      <article class="survey-card" id="auth-check">
        <p>Anmeldung wird geprüft …</p>
      </article>
      <article class="survey-card" id="login-screen" style="display: none;">
        <h2>Anmeldung</h2>
        <p>Bitte gib deine Nutzerkennung ein, bevor du das Survey startest.</p>
        <form id="login-form">
          <label for="user-id">Nutzerkennung</label>
          <input type="text" id="user-id" placeholder="z. B. teilnehmer-01" required maxlength="100" autocomplete="username">
          <button type="submit" id="login-submit">Survey starten ➔</button>
        </form>
      </article>
      <div id="survey-area" style="display: none;">
        <div class="progress-wrapper">
          <div class="progress-info">
            <span id="step-counter">Seite 1 von ${surveyPages.length}</span>
            <span id="step-percent">0%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="progress-bar"></div>
          </div>
        </div>
        <article class="survey-card" id="survey-container">
          <div id="markdown-content" class="content-area"></div>
          <hr>
          <div>
            <h4 id="question-text"></h4>
            <div id="feedback-box" class="feedback"></div>
            <div id="hint-box" class="hint-box"></div>
            <form id="survey-form">
              <input type="text" id="answer-input" placeholder="Deine Antwort hier eingeben..." required autocomplete="off">
              <textarea id="answer-textarea" rows="4" placeholder="Deine Antwort hier eingeben..." style="display: none;" disabled></textarea>
              <select id="answer-select" style="display: none;" disabled></select>
              <div id="answer-buttons" class="button-group" style="display: none;"></div>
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
                <button type="button" id="back-btn" class="secondary" style="display: none;">← Zurück</button>
                <button type="button" id="reset-btn" class="secondary">Neu starten</button>
              </div>
            </form>
            <button id="next-btn" style="display: none; margin-top: 1.5rem; width: 100%;">Weiter zur nächsten Seite ➔</button>
          </div>
        </article>
        <article class="survey-card" id="end-screen" style="display: none; text-align: center;">
          <h2>🎉 Vielen Dank!</h2>
          <p>Du hast alle Stationen abgeschlossen.</p>
          <div id="submit-status" class="status-box status-sending">Daten werden übermittelt...</div>
          <section id="final-document" class="final-document" aria-labelledby="final-document-title" hidden>
            <h3 id="final-document-title">Dein Abschlussdokument</h3>
            <div id="final-document-content" class="final-document-content"></div>
            <details class="final-document-source">
              <summary>Markdown-Quelltext anzeigen</summary>
              <pre><code id="final-document-markdown"></code></pre>
            </details>
          </section>
          <button id="restart-btn" style="margin-top: 1rem;">Neu starten</button>
        </article>
      </div>
    </main>
  `);

  function formatCreatedAt(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
    const options = dateOnly
      ? { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }
      : { dateStyle: "medium", timeStyle: "short" };
    return new Intl.DateTimeFormat("de-DE", options).format(date);
  }

  function addBranding() {
    const styling = window.surveyStyling || {};
    const main = document.querySelector("main");
    const logo = styling.logo || {};
    const title = String(styling.title || "").trim();
    const slogan = String(styling.slogan || "").trim();
    const createdAt = String(styling.createdAt || "").trim();
    const copyright = String(styling.copyright || "").trim();
    const confidentiality = String(styling.confidentiality || "").trim();

    if (logo.src || title || slogan) {
      const header = document.createElement("header");
      header.className = "survey-header";

      if (logo.src || title) {
        const brand = document.createElement("div");
        brand.className = "survey-brand";

        if (logo.src) {
          const image = document.createElement("img");
          image.className = "survey-logo";
          image.src = logo.src;
          image.alt = logo.alt || "Logo";
          brand.append(image);
        }

        if (title) {
          const titleElement = document.createElement("p");
          titleElement.className = "survey-title";
          titleElement.textContent = title;
          brand.append(titleElement);
        }

        header.append(brand);
      }

      if (slogan) {
        const sloganElement = document.createElement("p");
        sloganElement.className = "survey-slogan";
        sloganElement.textContent = slogan;
        header.append(sloganElement);
      }

      main.before(header);
    }

    if (createdAt || copyright || confidentiality) {
      const footer = document.createElement("footer");
      footer.className = "survey-footer";

      if (createdAt || copyright) {
        const meta = document.createElement("div");
        meta.className = "survey-footer-meta";

        if (createdAt) {
          const created = document.createElement("p");
          created.append("Erstellt am ");
          const time = document.createElement("time");
          time.dateTime = createdAt;
          time.textContent = formatCreatedAt(createdAt);
          created.append(time);
          meta.append(created);
        }

        if (copyright) {
          const copyrightElement = document.createElement("p");
          copyrightElement.textContent = copyright;
          meta.append(copyrightElement);
        }

        footer.append(meta);
      }

      if (confidentiality) {
        const notice = document.createElement("p");
        notice.className = "survey-confidentiality";
        notice.textContent = confidentiality;
        footer.append(notice);
      }

      main.after(footer);
    }
  }

  addBranding();

  /*
   * Nur für Code-Blöcke!
   */
  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function decodeHtmlEntities(value) {
    const textarea = document.createElement("textarea");
    textarea.innerHTML = value;
    return textarea.value;
  }

  function mdToHtml(md, decodeCodeEntities = false) {
    const codeBlocks = [];
    const inlineCodes = [];

    // Einfaches Escape nur für HTML-Sicherheit (keine Pfeil-Umwandlung)
    function escapeHtmlBasic(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }

    // 1. Code-Blöcke extrahieren
    let source = md.trim().replace(/^([ \t]*)```[^\n`]*\r?\n([\s\S]*?)^[ \t]*```[ \t]*$/gim, (match, indent, code) => {
      const marker = `@@SURVEY_CODE_BLOCK_${codeBlocks.length}@@`;
      const normalizedCode = code.replace(/\r\n?/g, "\n").replace(/\n$/, "")
        .split("\n")
        .map(line => line.startsWith(indent) ? line.slice(indent.length) : line)
        .join("\n");
      const codeText = decodeCodeEntities ? decodeHtmlEntities(normalizedCode) : normalizedCode;
      codeBlocks.push(
        `<div class="code-block"><div class="code-block-toolbar"><button type="button" class="copy-code-btn">Code kopieren</button></div><pre><code>${escapeHtml(codeText)}</code></pre></div>`
      );
      return marker;
    });

    // 2. Inline-Code extrahieren (Backticks) - vor Pfeil-Ersetzung!
    // WICHTIG: Erst HTML-Entities decodieren (Browser liefert -&gt;), dann nur Basis-Escape
    source = source.replace(/`([^`]+)`/g, (match, code) => {
      const marker = `@@SURVEY_INLINE_CODE_${inlineCodes.length}@@`;
      const decoded = decodeHtmlEntities(code); // -&gt; -> ->
      inlineCodes.push(`<code style="background:#f1f5f9;padding:2px 5px;border-radius:4px;">${escapeHtmlBasic(decoded)}</code>`);
      return marker;
    });

    // 3. Pfeile im restlichen Markdown ersetzen (nicht in Code-Blöcken, nicht in Inline-Code)
    source = source
      .replace(/-&gt;/g, "&rarr;")
      .replace(/=&gt;/g, "&rArr;");

    // 4. Restliches Markdown verarbeiten
    let html = source
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/^\s*[-*] (.*$)/gim, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
      // Keine <br> zwischen Listenpunkten (sonst entstehen Leerzeilen zwischen den Bullets).
      .replace(/(<\/li>)\s*\n\s*(?=<li>|<\/ul>)/g, "$1");

    // 5. Inline-Code-Marker durch echte HTML ersetzen
    html = html.replace(/@@SURVEY_INLINE_CODE_(\d+)@@/g, (match, idx) => inlineCodes[Number(idx)]);

    // 6. Blöcke zusammenfügen (Code-Block-Marker ersetzen)
    return html.split(/\n\n+/).map(block => {
      const trimmed = block.trim();
      const marker = trimmed.match(/^@@SURVEY_CODE_BLOCK_(\d+)@@$/);
      if (marker) return codeBlocks[Number(marker[1])];
      if (trimmed.startsWith('<')) return trimmed;
      // Listen nicht in <p> verschachteln; ein Umbruch vor <ul> entfällt (CSS regelt den Abstand).
      const [lead, ...listAndRest] = trimmed.split(/(?=<ul>)/);
      const leadHtml = lead.replace(/\n/g, '<br>').replace(/<br>\s*$/, "").trim();
      return [leadHtml ? `<p>${leadHtml}</p>` : "", ...listAndRest.map(part => part.trim())]
        .filter(Boolean)
        .join('\n');
    }).join('\n');
  }

  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // Bei nicht sicheren Origins oder fehlender Berechtigung: klassische Kopie.
      }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Kopieren wurde vom Browser abgelehnt");
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest(".copy-code-btn");
    if (!button) return;

    const code = button.closest(".code-block").querySelector("code").textContent;
    try {
      await copyText(code);
      button.textContent = "Kopiert!";
    } catch {
      button.textContent = "Kopieren fehlgeschlagen";
    }
    setTimeout(() => {
      if (button.isConnected) button.textContent = "Code kopieren";
    }, 2000);
  });

  let currentStep = 0, currentAttempts = [], allResults = [];
  let currentUser = "";
  let pendingNextPageId = "";
  let pendingFinish = false;
  let currentHintCount = 0;
  let currentPageCompleted = false;
  let currentSuccessMessage = "";
  let pageHistory = [];
  let sendQueue = Promise.resolve();
  const el = id => document.getElementById(id);
  const progressStorageKey = `survey-progress-v2:${surveyConfig.id}`;
  el("login-submit").textContent = surveyConfig.loginButtonText;

  const isTouchDevice = () => Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const scrollBehavior = () =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  function scrollToTop() {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function focusWithoutScroll(element) {
    // Auf Touch-Geräten kein Eingabefeld automatisch fokussieren: das öffnet
    // die Tastatur und scrollt die neue Seite automatisch nach unten.
    if (!element || isTouchDevice()) return;
    element.focus({ preventScroll: true });
  }

  function revealMessages() {
    const visible = [el("feedback-box"), el("hint-box"), el("next-btn")]
      .filter(element => element.style.display !== "none");
    if (!visible.length) return;
    const first = visible[0];
    const last = visible[visible.length - 1];
    const fits = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top
      <= window.innerHeight - 32;
    // Gemeinsam sichtbar, wenn es passt; sonst den Hinweis bzw. Weiter-Button priorisieren.
    (fits ? first : last).scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }

  function getAnswerRules(data) {
    const rules = Array.isArray(data.rules) ? [...data.rules] : [];
    if (data.input?.type === "select") {
      for (const option of data.input.options || []) {
        if (option.next) {
          rules.push({
            match: option.label,
            next: option.next,
            finish: Boolean(option.finish),
            successMessage: "",
            caseSensitive: false,
            regex: false
          });
        }
      }
    }
    return rules;
  }

  function testAnswerRule(rule, userValue) {
    const matchStr = String(rule.match ?? "").trim();
    const userStr = String(userValue ?? "").trim();

    if (rule.regex) {
      try {
        const regex = new RegExp(matchStr);
        return regex.test(userStr);
      } catch {
        return rule.caseSensitive
          ? matchStr === userStr
          : matchStr.toLowerCase() === userStr.toLowerCase();
      }
    }

    return rule.caseSensitive
      ? matchStr === userStr
      : matchStr.toLowerCase() === userStr.toLowerCase();
  }

  function getButtons(data) {
    return Array.isArray(data.buttons) ? data.buttons : [];
  }

  function getHints(data) {
    return Array.isArray(data.hints) ? data.hints.filter(hint => hint && hint.trim()) : [];
  }

  function getSuccessMessage(data, matchedAnswer = null) {
    return String(matchedAnswer?.successMessage || data?.successMessage || surveyConfig.successMessage || "").trim()
      || DEFAULT_SUCCESS_MESSAGE;
  }

  // Ohne Angabe bleibt das bisherige Verhalten: Hilfebutton nur bei continueOnWrongAnswer.
  function wantsHintButton(data) {
    return data.showHintButton !== undefined
      ? parseBoolean(data.showHintButton)
      : parseBoolean(data.continueOnWrongAnswer);
  }

  function getInputType(data) {
    if (Array.isArray(data.buttons) && data.buttons.length) return "buttons";
    return data.input?.type || "text";
  }

  function updateHintButton(data) {
    const hints = getHints(data);
    const isButtons = getInputType(data) === "buttons";
    const remaining = hints.length - currentHintCount;
    el("hint-btn").textContent = data.hintButtonText
      || (remaining > 1 ? "💡 Hilfestellungen anzeigen" : "💡 Hilfestellung anzeigen");
    el("hint-btn").style.display = !isButtons && wantsHintButton(data) && remaining > 0
      ? "inline-block" : "none";
  }

  function getAnswerField(data) {
    const type = getInputType(data);
    if (type === "select") return el("answer-select");
    if (type === "scale") return el("answer-scale");
    if (type === "buttons") return null;
    return type === "multiline" ? el("answer-textarea") : el("answer-input");
  }

  function readStoredProgress() {
    try {
      const progress = JSON.parse(sessionStorage.getItem(progressStorageKey));
      if (!progress || progress.version !== 2 || progress.surveyId !== surveyConfig.id) return null;
      if (typeof progress.userId !== "string" || !progress.userId.trim()) return null;
      if (!Number.isInteger(progress.currentStep) || progress.currentStep < 0 || progress.currentStep >= surveyPages.length) return null;
      const resultsCount = Array.isArray(progress.results) ? progress.results.length : 0;
      const validHistory = Array.isArray(progress.history)
        ? progress.history.filter(entry =>
            entry
            && Number.isInteger(entry.step) && entry.step >= 0 && entry.step < surveyPages.length
            && Number.isInteger(entry.resultsCount) && entry.resultsCount >= 0 && entry.resultsCount <= resultsCount
          )
        : [];
      progress.history = validHistory.length
        && validHistory[validHistory.length - 1].step === progress.currentStep
        ? validHistory
        : [{ step: progress.currentStep, resultsCount }];
      return progress;
    } catch {
      return null;
    }
  }

  function saveProgress() {
    if (!currentUser || currentStep < 0 || currentStep >= surveyPages.length) return;
    const answerField = getAnswerField(surveyPages[currentStep]);
    const progress = {
      version: 2,
      surveyId: surveyConfig.id,
      userId: currentUser,
      currentStep,
      results: allResults,
      attempts: currentAttempts,
      pendingNextPageId,
      pendingFinish,
      hintCount: currentHintCount,
      pageCompleted: currentPageCompleted,
      successMessage: currentSuccessMessage,
      history: pageHistory,
      draft: answerField?.value || ""
    };
    try {
      sessionStorage.setItem(progressStorageKey, JSON.stringify(progress));
    } catch {
      // Ohne verfügbaren sessionStorage funktioniert das Survey wie bisher im Speicher.
    }
  }

  function clearStoredProgress() {
    try {
      sessionStorage.removeItem(progressStorageKey);
    } catch {
      // Ein blockierter sessionStorage verhindert den Abschluss nicht.
    }
  }

  function showHints(hints, reveal = true) {
    el("hint-box").innerHTML = hints.map((hint, index) =>
      `<div class="hint-item"><strong>💡 Tipp ${index + 1}:</strong> ${hint}</div>`
    ).join("");
    el("hint-box").style.display = hints.length ? "block" : "none";
    if (reveal && hints.length) revealMessages();
  }

  function loadStep(index, progress = null) {
    const data = surveyPages[index];
    const pct = Math.round((index / surveyPages.length) * 100);
    const type = getInputType(data);
    const isSelection = type === "select";
    const isScale = type === "scale";
    const isButtons = type === "buttons";
    const isMultilineAnswer = type === "multiline";
    const isText = type === "text";
    const answerInput = el("answer-input");
    const answerTextarea = el("answer-textarea");
    const answerSelect = el("answer-select");
    const answerScale = el("answer-scale");
    const answerButtons = el("answer-buttons");
    const hints = getHints(data);
    currentAttempts = Array.isArray(progress?.attempts) ? progress.attempts : [];
    pendingNextPageId = typeof progress?.pendingNextPageId === "string" ? progress.pendingNextPageId : "";
    pendingFinish = Boolean(progress?.pendingFinish);
    currentHintCount = Math.min(hints.length, Math.max(0, Number(progress?.hintCount) || 0));
    currentPageCompleted = Boolean(progress?.pageCompleted);
    currentSuccessMessage = typeof progress?.successMessage === "string" ? progress.successMessage : "";
    el("step-counter").textContent = `Seite ${index + 1} von ${surveyPages.length}`;
    el("step-percent").textContent = `${pct}%`;
    el("progress-bar").style.width = `${pct}%`;
    el("markdown-content").innerHTML = mdToHtml(data.content, Boolean(surveyElement));
    el("question-text").textContent = data.question;

    answerInput.value = "";
    answerInput.style.display = isText ? "block" : "none";
    answerInput.required = isText;
    answerInput.disabled = !isText;
    answerTextarea.value = "";
    answerTextarea.rows = Math.max(1, Number(data.input?.rows) || 4);
    answerTextarea.style.display = isMultilineAnswer ? "block" : "none";
    answerTextarea.required = isMultilineAnswer;
    answerTextarea.disabled = !isMultilineAnswer;
    answerSelect.style.display = isSelection ? "block" : "none";
    answerSelect.required = isSelection;
    answerSelect.disabled = !isSelection;
    answerSelect.replaceChildren();
    answerButtons.style.display = isButtons ? "flex" : "none";
    answerButtons.replaceChildren();
    el("scale-container").style.display = isScale ? "block" : "none";
    answerScale.disabled = !isScale;

    if (isButtons) {
      for (const buttonData of getButtons(data)) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = String(buttonData.label ?? "");
        button.addEventListener("click", () => {
          const buttonText = String(buttonData.label ?? "");
          currentAttempts.push({ input: buttonText, correct: null, timestamp: new Date().toISOString() });
          if (buttonData.showHint) {
            currentHintCount = Math.min(currentAttempts.length, hints.length);
            showHints(hints.slice(0, currentHintCount));
            saveProgress();
            return;
          }
          recordStepResult(buttonText, null);
          saveIntermediateResults();
          goNext(buttonData.next || "", buttonData.finish);
        });
        answerButtons.append(button);
      }
    }

    if (isSelection) {
      const placeholder = new Option("Bitte auswählen …", "");
      placeholder.disabled = true;
      placeholder.selected = true;
      answerSelect.add(placeholder);
      for (const option of data.input.options || []) {
        answerSelect.add(new Option(option.label, option.label));
      }
      answerSelect.value = "";
    }

    if (isScale) {
      const minimum = data.input.minimum ?? 0;
      const maximum = data.input.maximum ?? 100;
      const startValue = data.input.startValue ?? Math.round((Number(minimum) + Number(maximum)) / 2);
      answerScale.min = minimum;
      answerScale.max = maximum;
      answerScale.step = data.input.step ?? 1;
      answerScale.value = startValue;
      el("scale-value").textContent = answerScale.value;
      el("scale-min-label").textContent = data.input.minimumLabel ? `${minimum} – ${data.input.minimumLabel}` : minimum;
      el("scale-max-label").textContent = data.input.maximumLabel ? `${maximum} – ${data.input.maximumLabel}` : maximum;
    }

    el("feedback-box").style.display = "none";
    el("hint-box").style.display = "none";
    el("next-btn").style.display = "none";
    el("back-btn").style.display = surveyConfig.showBackButton && pageHistory.length > 1 ? "inline-block" : "none";
    if (isButtons) {
      el("action-btn").style.display = "none";
    } else if (!data.continueOnWrongAnswer) {
      el("action-btn").textContent = "Antwort prüfen";
      el("action-btn").style.display = "inline-block";
    } else {
      el("action-btn").textContent = (index === surveyPages.length - 1) ? "Abschließen & Absenden ✔" : "Weiter ➔";
      el("action-btn").style.display = "inline-block";
    }
    updateHintButton(data);
    focusWithoutScroll(isButtons ? answerButtons.querySelector("button") : isSelection ? answerSelect : isScale ? answerScale : isMultilineAnswer ? answerTextarea : answerInput);

    if (progress) {
      const answerField = getAnswerField(data);
      if (answerField && typeof progress.draft === "string") {
        answerField.value = progress.draft;
        if (isScale) el("scale-value").textContent = answerScale.value;
      }
      if (currentHintCount) showHints(hints.slice(0, currentHintCount), false);

      if (currentPageCompleted && answerField) {
        answerField.disabled = true;
        el("feedback-box").textContent = currentSuccessMessage || getSuccessMessage(data);
        el("feedback-box").className = "feedback success";
        el("feedback-box").style.display = "block";
        el("hint-box").style.display = "none";
        el("hint-btn").style.display = "none";
        el("action-btn").style.display = "none";
        el("next-btn").textContent = (index === surveyPages.length - 1) ? "Abschließen & Absenden ✔" : "Weiter zur nächsten Seite ➔";
        el("next-btn").style.display = "block";
        focusWithoutScroll(el("next-btn"));
      } else if (currentAttempts[currentAttempts.length - 1]?.correct === false) {
        el("feedback-box").textContent = "❌ Das ist leider nicht richtig. Versuche es noch einmal!";
        el("feedback-box").className = "feedback error";
        el("feedback-box").style.display = "block";
      }
    }
    saveProgress();
    scrollToTop();
  }

  function recordStepResult(finalVal, isCorrect) {
    allResults.push({
      step: currentStep + 1,
      pageId: surveyPages[currentStep].id,
      question: surveyPages[currentStep].question,
      continueOnWrongAnswer: surveyPages[currentStep].continueOnWrongAnswer,
      continueOnCorrectAnswer: surveyPages[currentStep].continueOnCorrectAnswer,
      finalAnswer: finalVal,
      correct: isCorrect,
      attemptCount: currentAttempts.length,
      inputLog: currentAttempts
    });
  }

  function createPayload(completedAt = new Date().toISOString()) {
    return {
      surveyId: surveyConfig.id,
      userId: currentUser,
      completedAt,
      results: JSON.parse(JSON.stringify(allResults))
    };
  }

  function escapeMarkdown(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/([`*_\[\]<>])/g, "\\$1")
      .replace(/\r?\n/g, " ");
  }

  function createFinalDocument(completedAt) {
    const lines = [
      "# Survey-Abschluss",
      "",
      `- **Survey-ID:** ${escapeMarkdown(surveyConfig.id)}`,
      `- **Name des Survey-Teilnehmers:** ${escapeMarkdown(currentUser)}`,
      `- **Datum:** ${formatCreatedAt(completedAt.toISOString())}`,
      ""
    ];

    for (const result of allResults) {
      const station = result.pageId ? ` – ${escapeMarkdown(result.pageId)}` : "";
      lines.push(
        `## Seite ${result.step}${station}`,
        "",
        `**Frage:** ${escapeMarkdown(result.question)}`,
        "",
        `**Antwort:** ${result.finalAnswer === "" ? "_Keine Antwort_" : escapeMarkdown(result.finalAnswer)}`,
        ""
      );
    }

    return lines.join("\n").trimEnd() + "\n";
  }

  function renderFinalDocument(completedAt, markdown) {
    const content = el("final-document-content");
    content.replaceChildren();

    const title = document.createElement("h4");
    title.className = "final-document-heading";
    title.textContent = "Survey-Abschluss";
    content.append(title);

    const metadata = document.createElement("dl");
    metadata.className = "final-document-metadata";
    const entries = [
      ["Survey-ID", surveyConfig.id],
      ["Name des Survey-Teilnehmers", currentUser],
      ["Datum", formatCreatedAt(completedAt.toISOString())]
    ];
    for (const [label, value] of entries) {
      const row = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      metadata.append(row);
    }
    content.append(metadata);

    for (const result of allResults) {
      const page = document.createElement("section");
      page.className = "final-document-page";
      const heading = document.createElement("h4");
      heading.textContent = `Seite ${result.step}${result.pageId ? ` – ${result.pageId}` : ""}`;
      const question = document.createElement("p");
      const questionLabel = document.createElement("strong");
      questionLabel.textContent = "Frage: ";
      question.append(questionLabel, document.createTextNode(result.question));
      const answer = document.createElement("p");
      answer.className = "final-document-answer";
      const answerLabel = document.createElement("strong");
      answerLabel.textContent = "Antwort: ";
      answer.append(answerLabel, document.createTextNode(result.finalAnswer || "Keine Antwort"));
      page.append(heading, question, answer);
      content.append(page);
    }

    el("final-document-markdown").textContent = markdown;
    el("final-document").hidden = false;
  }

  async function postResults(payload) {
    const res = await fetch(surveyConfig.postUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`JSON-POST: HTTP ${res.status}`);
  }

  async function postFinalDocument(markdown) {
    const res = await fetch(surveyConfig.postUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "X-Survey-Id": encodeURIComponent(surveyConfig.id),
        "X-Survey-User": encodeURIComponent(currentUser)
      },
      body: markdown
    });
    if (!res.ok) throw new Error(`Markdown-POST: HTTP ${res.status}`);
  }

  function saveIntermediateResults() {
    if (!surveyConfig.postEnabled || !surveyConfig.postEachAnswer) return;
    const payload = createPayload();
    sendQueue = sendQueue
      .then(() => postResults(payload))
      .catch(err => console.error("POST-Fehler beim Zwischenspeichern:", err, payload));
  }

  function goNext(nextPageId = "", finish = false) {
    if (finish) {
      currentStep = surveyPages.length;
    } else if (nextPageId) {
      const targetIndex = surveyPages.findIndex(page => page.id === nextPageId);
      if (targetIndex < 0) throw new Error(`Unbekannte Seiten-ID: ${nextPageId}`);
      currentStep = targetIndex;
    } else {
      currentStep++;
    }
    if (currentStep < surveyPages.length) {
      pageHistory.push({ step: currentStep, resultsCount: allResults.length });
      loadStep(currentStep);
    } else {
      finishSurvey();
    }
  }

  function goBack() {
    if (pageHistory.length <= 1) return;
    pageHistory.pop();
    const previous = pageHistory[pageHistory.length - 1];
    allResults.length = Math.min(previous.resultsCount, allResults.length);
    currentStep = previous.step;
    loadStep(currentStep);
  }

  function startSurvey(userId) {
    currentUser = String(userId || "").trim();
    if (!currentUser) return;
    const storedProgress = readStoredProgress();
    const progress = storedProgress?.userId === currentUser ? storedProgress : null;
    currentStep = progress ? progress.currentStep : 0;
    allResults = progress && Array.isArray(progress.results) ? progress.results : [];
    pageHistory = progress?.history || [{ step: currentStep, resultsCount: allResults.length }];
    el("auth-check").style.display = "none";
    el("login-screen").style.display = "none";
    el("end-screen").style.display = "none";
    el("survey-container").style.display = "block";
    el("survey-area").style.display = "block";
    loadStep(currentStep, progress);
  }

  async function initializeSurvey() {
    if (String(surveyConfig.userId || "").trim()) {
      startSurvey(surveyConfig.userId);
      return;
    }

    if (surveyConfig.authUrl) {
      try {
        const res = await fetch(surveyConfig.authUrl, {
          headers: { "Accept": "application/json" },
          credentials: "same-origin",
          cache: "no-store"
        });
        if (res.ok) {
          const identity = await res.json();
          if (typeof identity.userId === "string" && identity.userId.trim()) {
            startSurvey(identity.userId);
            return;
          }
        }
      } catch {
        // Ohne erreichbaren OIDC-Endpunkt bleibt die manuelle Anmeldung verfügbar.
      }
    }

    const storedProgress = readStoredProgress();
    if (storedProgress) {
      startSurvey(storedProgress.userId);
      return;
    }

    el("auth-check").style.display = "none";
    el("login-screen").style.display = "block";
    focusWithoutScroll(el("user-id"));
    scrollToTop();
  }

  el("login-form").addEventListener("submit", e => {
    e.preventDefault();
    startSurvey(el("user-id").value);
  });

  el("survey-form").addEventListener("submit", e => {
    e.preventDefault();
    const data = surveyPages[currentStep];
    if (getInputType(data) === "buttons") return;
    const answerField = getAnswerField(data);
    const userVal = answerField.value.trim();
    const answerRules = getAnswerRules(data);
    const matchedAnswer = answerRules.find(answerRule =>
      testAnswerRule(answerRule, userVal)
    );
    const isCorrect = answerRules.length ? Boolean(matchedAnswer) : null;
    currentAttempts.push({ input: userVal, correct: isCorrect, timestamp: new Date().toISOString() });

    if (data.continueOnWrongAnswer || (isCorrect && data.continueOnCorrectAnswer)) {
      recordStepResult(userVal, isCorrect);
      saveIntermediateResults();
      goNext(matchedAnswer?.next || "", Boolean(matchedAnswer?.finish));
      return;
    }

    if (isCorrect) {
      pendingNextPageId = matchedAnswer?.next || "";
      pendingFinish = Boolean(matchedAnswer?.finish);
      recordStepResult(userVal, true);
      currentPageCompleted = true;
      currentHintCount = 0;
      saveIntermediateResults();
      saveProgress();
      currentSuccessMessage = getSuccessMessage(data, matchedAnswer);
      el("feedback-box").textContent = currentSuccessMessage;
      el("feedback-box").className = "feedback success";
      el("feedback-box").style.display = "block";
      el("hint-box").style.display = "none";
      el("hint-btn").style.display = "none";
      answerField.disabled = true;
      el("action-btn").style.display = "none";
      el("next-btn").textContent = (currentStep === surveyPages.length - 1) ? "Abschließen & Absenden ✔" : "Weiter zur nächsten Seite ➔";
      el("next-btn").style.display = "block";
      focusWithoutScroll(el("next-btn"));
      revealMessages();
    } else {
      el("feedback-box").textContent = "❌ Das ist leider nicht richtig. Versuche es noch einmal!";
      el("feedback-box").className = "feedback error";
      el("feedback-box").style.display = "block";
      const hints = getHints(data);
      currentHintCount = Math.max(currentHintCount, Math.min(currentAttempts.length, hints.length));
      showHints(hints.slice(0, currentHintCount));
      updateHintButton(data);
      saveProgress();
    }
  });

  el("hint-btn").addEventListener("click", () => {
    const data = surveyPages[currentStep];
    const hints = getHints(data);
    currentHintCount = Math.min(hints.length, currentHintCount + 1);
    showHints(hints.slice(0, currentHintCount));
    updateHintButton(data);
    saveProgress();
  });

  el("survey-form").addEventListener("input", saveProgress);
  el("survey-form").addEventListener("change", saveProgress);

  el("answer-scale").addEventListener("input", e => {
    el("scale-value").textContent = e.target.value;
  });

  el("next-btn").addEventListener("click", () => goNext(pendingNextPageId, pendingFinish));
  el("back-btn").addEventListener("click", goBack);

  async function finishSurvey() {
    el("progress-bar").style.width = "100%";
    el("step-percent").textContent = "100%";
    el("survey-container").style.display = "none";
    el("end-screen").style.display = "block";
    scrollToTop();
    const statusEl = el("submit-status");
    statusEl.className = "status-box status-sending";
    statusEl.textContent = "Abschlussdaten werden übermittelt...";

    const completedAt = new Date();
    const markdown = createFinalDocument(completedAt);
    if (surveyConfig.showFinalDocument) renderFinalDocument(completedAt, markdown);

    if (!surveyConfig.postEnabled) {
      clearStoredProgress();
      statusEl.className = "status-box status-ok";
      statusEl.textContent = "✅ Das Survey ist abgeschlossen.";
      return;
    }

    const payload = createPayload(completedAt.toISOString());

    try {
      await sendQueue;
      const submissions = [];
      if (["json", "both"].includes(surveyConfig.postFormat)) submissions.push(postResults(payload));
      if (["md", "both"].includes(surveyConfig.postFormat)) submissions.push(postFinalDocument(markdown));
      const outcomes = await Promise.allSettled(submissions);
      const failures = outcomes.filter(outcome => outcome.status === "rejected");
      if (failures.length) {
        const reasons = failures.map(outcome => outcome.reason?.message || String(outcome.reason)).join("; ");
        throw new Error(`${failures.length} von ${outcomes.length} Abschluss-POSTs fehlgeschlagen: ${reasons}`);
      }

      clearStoredProgress();
      statusEl.className = "status-box status-ok";
      statusEl.textContent = "✅ Deine Antworten wurden erfolgreich gespeichert!";
    } catch (err) {
      console.error("POST-Fehler:", err, { json: payload, markdown });
      statusEl.className = "status-box status-err";
      statusEl.textContent = "❌ Fehler beim Senden der Abschlussdaten. (Details siehe Browser-Konsole)";
    }
  }

  function restartSurvey() {
    clearStoredProgress();
    currentStep = 0;
    allResults = [];
    currentAttempts = [];
    pendingNextPageId = "";
    pendingFinish = false;
    currentHintCount = 0;
    currentPageCompleted = false;
    currentSuccessMessage = "";
    pageHistory = [{ step: 0, resultsCount: 0 }];
    sendQueue = Promise.resolve();
    el("final-document").hidden = true;
    el("end-screen").style.display = "none";
    el("survey-container").style.display = "block";
    loadStep(0);
  }

  el("restart-btn").addEventListener("click", restartSurvey);
  el("reset-btn").addEventListener("click", () => {
    if (window.confirm("Survey wirklich neu starten? Alle bisherigen Eingaben auf diesem Gerät gehen verloren.")) {
      restartSurvey();
    }
  });
  initializeSurvey();
})();
