/**
 * Side panel: on load requests analysis (getAnalysis). Shows loading, then
 * score, verdict, metadata, and annotation cards. Errors show message + Try again.
 * All user-facing text via textContent only (no innerHTML of untrusted data).
 */

/** Default API base for "Get full explanation". Overridden by chrome.storage.local.apiBaseUrl. */
const DEFAULT_API_BASE_URL = 'http://localhost:3000';
const STORAGE_API_KEY = 'apiBaseUrl';
const STORAGE_REFRESH_KEY = 'panelRefreshSuggested';

const FETCH_TIMEOUT_MS = 10000;
const FETCH_RETRY_DELAY_MS = 2000;
const FETCH_RETRY_COUNT = 1;

const root = document.getElementById('root');

/**
 * POST to url with body, timeout, and one retry after delay on failure (timeout, 5xx, network).
 * @returns {Promise<object>} Parsed JSON on success
 * @throws on failure after retry
 */
async function fetchWithRetry(url, body, timeoutMs, retryDelayMs) {
  const doFetch = () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    }).then((res) => {
      clearTimeout(timeoutId);
      if (res.status >= 500) throw new Error('Server error');
      return res;
    }, (err) => {
      clearTimeout(timeoutId);
      throw err;
    });
  };

  let lastErr;
  for (let attempt = 0; attempt <= FETCH_RETRY_COUNT; attempt++) {
    try {
      const res = await doFetch();
      if (!res.ok) throw new Error('Request failed');
      return await res.json();
    } catch (e) {
      lastErr = e;
      if (attempt < FETCH_RETRY_COUNT) await new Promise((r) => setTimeout(r, retryDelayMs));
    }
  }
  throw lastErr;
}

function clearRoot() {
  root.textContent = '';
}

function setRootLoading() {
  clearRoot();
  const wrap = document.createElement('div');
  wrap.className = 'panel-loading-wrap';
  const spinner = document.createElement('div');
  spinner.className = 'panel-spinner';
  spinner.setAttribute('aria-hidden', 'true');
  const p = document.createElement('p');
  p.className = 'panel-loading';
  p.textContent = 'Analyzing page…';
  wrap.appendChild(spinner);
  wrap.appendChild(p);
  root.appendChild(wrap);
}

function renderError(message, canRetry = true) {
  clearRoot();
  const wrap = document.createElement('div');
  wrap.className = 'panel-error-wrap';
  const p = document.createElement('p');
  p.className = 'panel-error';
  p.setAttribute('role', 'alert');
  p.textContent = message;
  wrap.appendChild(p);
  if (canRetry) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'panel-try-again';
    btn.textContent = 'Try again';
    btn.addEventListener('click', () => requestAnalysis());
    wrap.appendChild(btn);
  }
  root.appendChild(wrap);
}

/** Normalize error message for display. (a) Invalid page, (b) extraction, (c) detector/other. */
function errorMessage(response) {
  const err = response?.error;
  if (typeof err !== 'string') return 'Analysis failed. Try again or try another page.';
  if (err === "This page can't be analyzed.") return err;
  if (/extract|enough text|text from/i.test(err)) return "Couldn't extract enough text from this page.";
  return err || 'Analysis failed. Try again or try another page.';
}

function truncateUrl(url, maxLen = 50) {
  if (!url || url.length <= maxLen) return url || '';
  return url.slice(0, maxLen - 3) + '…';
}

/** Format content type for display (slop-first labels). */
function formatContentType(ct) {
  const map = { article: 'Article', blog: 'Blog post', linkedin: 'LinkedIn post', news: 'News', generic: 'Page' };
  return map[ct] || ct || 'Page';
}

/** Verdict band: score 0–100. Slop-first wording. */
function getVerdict(score100) {
  if (score100 >= 70) return 'Looks like slop';
  if (score100 <= 30) return 'Mostly human';
  return 'Borderline';
}

/** Short explanation for a signal (1–2 sentences) from label/category; safe generic fallback. */
function signalExplanation(signal) {
  const cat = signal.category || '';
  const label = (signal.label || signal.id || '').toLowerCase();
  if (cat === 'punctuation' || /em dash|en dash|semicolon/.test(label)) {
    return 'Heavy or formulaic punctuation often appears in AI-generated text.';
  }
  if (cat === 'structure' || /sentence|repetition|burst/.test(label)) {
    return 'Uniform or repetitive sentence structure can indicate generated content.';
  }
  if (cat === 'hedge' || /hedge|phrase|opener/.test(label)) {
    return 'Common hedging phrases and listicle patterns are frequent in slop.';
  }
  if (cat === 'quality' || /generic|takeaway/.test(label)) {
    if (/sensational|emotional|front-loaded|autobait/.test(label)) {
      return 'Sensational or front-loaded emotional language is associated with made-for-advertising and AutoBait-style slop (DoubleVerify).';
    }
    if (/clickbait|headline-style/.test(label)) {
      return 'Clickbait or ultra-literal headline-style phrases in the body often appear in slop and made-for-advertising content.';
    }
    if (/slideshow|paginated|made-for-advertising/.test(label)) {
      return 'Slideshow or paginated list structure is common in made-for-advertising and fraud networks (AutoBait).';
    }
    return 'Generic phrasing and filler reduce perceived human authorship.';
  }
  if (cat === 'metadata') {
    return 'Missing or vague metadata sometimes correlates with generated content.';
  }
  return 'This signal contributes to the overall slop score.';
}

/** Render "Full analysis" section (score, contentMeta, signals, details) into container. Same shape as main result. */
function renderFullAnalysisSection(container, apiResult) {
  container.textContent = '';
  const section = document.createElement('section');
  section.className = 'panel-full-analysis';
  const heading = document.createElement('h2');
  heading.className = 'panel-annotations-title';
  heading.textContent = 'Full analysis';
  section.appendChild(heading);

  const scoreRaw = Number(apiResult.score);
  const score100 = Math.min(100, Math.max(0, Math.round(scoreRaw * 100)));
  const verdict = getVerdict(score100);
  const scoreClass = score100 >= 70 ? 'score-high' : score100 <= 30 ? 'score-low' : 'score-mid';

  const scoreBlock = document.createElement('div');
  scoreBlock.className = 'panel-score-block';
  const scoreEl = document.createElement('p');
  scoreEl.className = 'panel-score';
  const scoreVal = document.createElement('span');
  scoreVal.className = `score-value ${scoreClass}`;
  scoreVal.textContent = `${score100}`;
  scoreEl.appendChild(document.createTextNode('Slop score: '));
  scoreEl.appendChild(scoreVal);
  scoreEl.appendChild(document.createTextNode('/100'));
  const verdictEl = document.createElement('p');
  verdictEl.className = `panel-verdict verdict-${score100 >= 70 ? 'slop' : score100 <= 30 ? 'human' : 'borderline'}`;
  verdictEl.textContent = verdict;
  scoreBlock.appendChild(scoreEl);
  scoreBlock.appendChild(verdictEl);
  if (typeof apiResult.confidence === 'number') {
    const confPct = Math.round(apiResult.confidence * 100);
    const confEl = document.createElement('p');
    confEl.className = 'panel-confidence';
    confEl.textContent = `Confidence: ${confPct}%`;
    confEl.title = 'Score is F1-balanced: adjusted toward 50 when confidence is low to minimize false positives and false negatives.';
    scoreBlock.appendChild(confEl);
  }
  if (apiResult.details && typeof apiResult.details.rawScore === 'number') {
    const rawPct = Math.round(apiResult.details.rawScore * 100);
    const rawEl = document.createElement('p');
    rawEl.className = 'panel-meta';
    rawEl.textContent = `Raw score (before adjustment): ${rawPct}/100`;
    scoreBlock.appendChild(rawEl);
  }
  section.appendChild(scoreBlock);

  const meta = apiResult.contentMeta;
  if (meta && (meta.contentType || meta.domain)) {
    const metaEl = document.createElement('p');
    metaEl.className = 'panel-meta';
    const parts = [];
    if (meta.contentType) parts.push(formatContentType(meta.contentType));
    if (meta.domain) parts.push(meta.domain);
    metaEl.textContent = parts.join(' · ');
    section.appendChild(metaEl);
  }

  const signals = Array.isArray(apiResult.signals) ? apiResult.signals : [];
  const sorted = signals.slice().sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const sigHeading = document.createElement('h2');
  sigHeading.className = 'panel-annotations-title';
  sigHeading.textContent = 'Signals';
  section.appendChild(sigHeading);
  if (sorted.length > 0) {
    const list = document.createElement('div');
    list.className = 'panel-annotation-cards';
    for (const s of sorted) {
      const card = document.createElement('div');
      card.className = 'panel-annotation-card';
      const labelEl = document.createElement('div');
      labelEl.className = 'annotation-label';
      labelEl.textContent = s.label || s.id || 'Signal';
      const strengthEl = document.createElement('div');
      strengthEl.className = 'annotation-strength';
      strengthEl.textContent = `${Math.round((s.strength ?? 0) * 100)}%`;
      const explainEl = document.createElement('p');
      explainEl.className = 'annotation-explanation';
      explainEl.textContent = signalExplanation(s);
      card.appendChild(labelEl);
      card.appendChild(strengthEl);
      card.appendChild(explainEl);
      if (s.snippet && typeof s.snippet === 'string' && s.snippet.trim()) {
        const snipEl = document.createElement('blockquote');
        snipEl.className = 'annotation-snippet';
        snipEl.textContent = s.snippet.trim();
        card.appendChild(snipEl);
      }
      list.appendChild(card);
    }
    section.appendChild(list);
  } else {
    const emptyP = document.createElement('p');
    emptyP.className = 'panel-signals-empty';
    emptyP.textContent = 'No strong slop signals detected for this page.';
    section.appendChild(emptyP);
  }

  if (apiResult.details && typeof apiResult.details === 'object') {
    const detailsEl = document.createElement('p');
    detailsEl.className = 'panel-meta';
    detailsEl.textContent = JSON.stringify(apiResult.details);
    section.appendChild(detailsEl);
  }

  container.appendChild(section);
}

function renderResult(data) {
  const { result, url } = data;
  if (!result) {
    renderError('No result.', true);
    return;
  }
  if (result.error) {
    renderError(errorMessage({ error: result.error }), true);
    return;
  }
  clearRoot();

  const title = document.createElement('h1');
  title.className = 'panel-title';
  title.textContent = 'AI Slop';
  root.appendChild(title);

  const urlEl = document.createElement('p');
  urlEl.className = 'panel-url';
  urlEl.title = url || '';
  urlEl.textContent = truncateUrl(url);
  root.appendChild(urlEl);

  const scoreRaw = Number(result.score);
  const score100 = Math.min(100, Math.max(0, Math.round(scoreRaw * 100)));
  const verdict = getVerdict(score100);
  const scoreClass = score100 >= 70 ? 'score-high' : score100 <= 30 ? 'score-low' : 'score-mid';

  const scoreBlock = document.createElement('div');
  scoreBlock.className = 'panel-score-block';
  const scoreEl = document.createElement('p');
  scoreEl.className = 'panel-score';
  const scoreVal = document.createElement('span');
  scoreVal.className = `score-value ${scoreClass}`;
  scoreVal.textContent = `${score100}`;
  scoreEl.appendChild(document.createTextNode('Slop score: '));
  scoreEl.appendChild(scoreVal);
  scoreEl.appendChild(document.createTextNode('/100'));
  const verdictEl = document.createElement('p');
  verdictEl.className = `panel-verdict verdict-${score100 >= 70 ? 'slop' : score100 <= 30 ? 'human' : 'borderline'}`;
  verdictEl.textContent = verdict;
  scoreBlock.appendChild(scoreEl);
  scoreBlock.appendChild(verdictEl);
  if (typeof result.confidence === 'number') {
    const confPct = Math.round(result.confidence * 100);
    const confEl = document.createElement('p');
    confEl.className = 'panel-confidence';
    confEl.textContent = `Confidence: ${confPct}%`;
    confEl.title = 'Score is adjusted toward neutral when confidence is low to reduce false positives and false negatives (F1-balanced).';
    scoreBlock.appendChild(confEl);
  }
  root.appendChild(scoreBlock);

  const meta = result.contentMeta;
  if (meta && (meta.contentType || meta.domain)) {
    const metaEl = document.createElement('p');
    metaEl.className = 'panel-meta';
    const parts = [];
    if (meta.contentType) parts.push(formatContentType(meta.contentType));
    if (meta.domain) parts.push(meta.domain);
    metaEl.textContent = parts.join(' · ');
    root.appendChild(metaEl);
  }

  const signals = Array.isArray(result.signals) ? result.signals : [];
  const sorted = signals.slice().sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const section = document.createElement('section');
  section.className = 'panel-annotations';
  const heading = document.createElement('h2');
  heading.className = 'panel-annotations-title';
  heading.textContent = 'Signals';
  section.appendChild(heading);
  if (sorted.length > 0) {
    const list = document.createElement('div');
    list.className = 'panel-annotation-cards';
    for (const s of sorted) {
      const card = document.createElement('div');
      card.className = 'panel-annotation-card';
      const labelEl = document.createElement('div');
      labelEl.className = 'annotation-label';
      labelEl.textContent = s.label || s.id || 'Signal';
      const strengthEl = document.createElement('div');
      strengthEl.className = 'annotation-strength';
      strengthEl.textContent = `${Math.round((s.strength ?? 0) * 100)}%`;
      const explainEl = document.createElement('p');
      explainEl.className = 'annotation-explanation';
      explainEl.textContent = signalExplanation(s);
      card.appendChild(labelEl);
      card.appendChild(strengthEl);
      card.appendChild(explainEl);
      if (s.snippet && typeof s.snippet === 'string' && s.snippet.trim()) {
        const snipEl = document.createElement('blockquote');
        snipEl.className = 'annotation-snippet';
        snipEl.textContent = s.snippet.trim();
        card.appendChild(snipEl);
      }
      list.appendChild(card);
    }
    section.appendChild(list);
  } else {
    const emptyP = document.createElement('p');
    emptyP.className = 'panel-signals-empty';
    emptyP.textContent = 'No strong slop signals detected for this page.';
    section.appendChild(emptyP);
  }
  root.appendChild(section);

  if (typeof result.score === 'number' && url) {
    const wrap = document.createElement('div');
    wrap.className = 'panel-full-explanation-wrap';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'panel-get-full-explanation';
    btn.textContent = 'Get full explanation';
    wrap.appendChild(btn);

    const requestFullExplanation = () => {
      wrap.textContent = '';
      const loadingP = document.createElement('p');
      loadingP.className = 'panel-loading';
      loadingP.textContent = 'Loading full analysis…';
      wrap.appendChild(loadingP);

      chrome.storage.local.get([STORAGE_API_KEY], (data) => {
        const base = (data[STORAGE_API_KEY] || '').trim() || DEFAULT_API_BASE_URL;
        const apiUrl = base.replace(/\/$/, '') + '/api/analyze';
        fetchWithRetry(apiUrl, { url }, FETCH_TIMEOUT_MS, FETCH_RETRY_DELAY_MS)
          .then((apiResult) => {
            wrap.textContent = '';
            renderFullAnalysisSection(wrap, apiResult);
          })
          .catch(() => {
            wrap.textContent = '';
            const errP = document.createElement('p');
            errP.className = 'panel-error';
            errP.setAttribute('role', 'alert');
            errP.textContent = 'Explanation service unavailable.';
            const hintP = document.createElement('p');
            hintP.className = 'panel-error-hint';
            hintP.textContent = 'Set a deployed app URL in Settings below, or run the web app locally (npm run dev in ai-slop) and leave the URL blank.';
          wrap.appendChild(errP);
          wrap.appendChild(hintP);
          const tryAgainBtn = document.createElement('button');
          tryAgainBtn.type = 'button';
          tryAgainBtn.className = 'panel-try-again';
          tryAgainBtn.textContent = 'Try again';
          tryAgainBtn.addEventListener('click', () => requestFullExplanation());
          wrap.appendChild(tryAgainBtn);
          });
      });
    };

    btn.addEventListener('click', requestFullExplanation);
    root.appendChild(wrap);

    // Settings: API URL for deeper analysis (for non-technical users who deploy to Vercel etc.)
    const settingsWrap = document.createElement('div');
    settingsWrap.className = 'panel-settings-wrap';
    const settingsLabel = document.createElement('label');
    settingsLabel.className = 'panel-settings-label';
    settingsLabel.textContent = 'Deeper analysis URL (optional)';
    const settingsHint = document.createElement('span');
    settingsHint.className = 'panel-settings-hint';
    settingsHint.textContent = ' Leave blank for local app, or paste a deployed app URL (e.g. from Vercel).';
    const settingsRow = document.createElement('div');
    settingsRow.className = 'panel-settings-row';
    const settingsInput = document.createElement('input');
    settingsInput.type = 'url';
    settingsInput.placeholder = DEFAULT_API_BASE_URL;
    settingsInput.className = 'panel-settings-input';
    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'panel-settings-save';
    settingsBtn.textContent = 'Save';
    chrome.storage.local.get([STORAGE_API_KEY], (data) => {
      const val = (data[STORAGE_API_KEY] || '').trim();
      if (val) settingsInput.value = val;
    });
    settingsBtn.addEventListener('click', () => {
      const val = (settingsInput.value || '').trim();
      chrome.storage.local.set({ [STORAGE_API_KEY]: val || '' });
      settingsBtn.textContent = 'Saved';
      setTimeout(() => { settingsBtn.textContent = 'Save'; }, 1500);
    });
    settingsRow.appendChild(settingsInput);
    settingsRow.appendChild(settingsBtn);
    settingsWrap.appendChild(settingsLabel);
    settingsWrap.appendChild(settingsHint);
    settingsWrap.appendChild(settingsRow);
    root.appendChild(settingsWrap);
  }
}

function requestAnalysis() {
  setRootLoading();
  chrome.runtime.sendMessage({ type: 'getAnalysis' }, (response) => {
    if (chrome.runtime.lastError) {
      renderError(chrome.runtime.lastError.message || 'Extension error.', true);
      return;
    }
    if (response?.error) {
      renderError(errorMessage(response), true);
      return;
    }
    if (response?.result != null) {
      renderResult({ result: response.result, url: response.url || '' });
      return;
    }
    renderError('Unexpected response.', true);
  });
}

/** Show "Page changed. [Analyze again]" banner when user navigates in the analyzed tab. */
function showPageChangedBanner() {
  if (document.querySelector('.panel-page-changed-banner')) return;
  const banner = document.createElement('div');
  banner.className = 'panel-page-changed-banner';
  const p = document.createElement('p');
  p.textContent = 'Page changed. ';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'panel-try-again';
  btn.textContent = 'Analyze again';
  btn.addEventListener('click', () => {
    banner.remove();
    requestAnalysis();
  });
  p.appendChild(btn);
  banner.appendChild(p);
  root.insertBefore(banner, root.firstChild);
  chrome.storage.local.set({ [STORAGE_REFRESH_KEY]: false });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes[STORAGE_REFRESH_KEY]) return;
  if (changes[STORAGE_REFRESH_KEY].newValue === true) showPageChangedBanner();
});

// On load: ask background for analysis (background gets tab, content script, runs detector, replies).
requestAnalysis();
