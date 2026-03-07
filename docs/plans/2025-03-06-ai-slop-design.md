# AI Slop: Design Document

**Date:** 2025-03-06  
**Status:** Approved

---

## 1. Architecture & Repos

**Repos**

- **Repo A — Web app** (e.g. `ai-slop` or `ai-slop-app`)
  - Next.js app (App Router).
  - Depends on shared detector package (npm or workspace).
  - API route: `POST /api/analyze` (URL → fetch, extract, heuristics, optional LLM → score + signals + optional LLM explanation).
  - Dashboard UI + “egregious example” view with annotated sidebar.

- **Repo B — Chrome extension** (e.g. `ai-slop-extension`)
  - Runs the same detector package in-browser (heuristics only).
  - Optional “Get full explanation” calls web app API for LLM pass.

- **Shared logic — `ai-slop-detector`**
  - Published on npm (or local/workspace package).
  - Pure TS/JS: URL → fetch + extract main text → heuristics → `{ score, signals, contentMeta?, details? }`.
  - No LLM in package; LLM only in web app API.

**Workspace**

- “AI Slop” workspace contains (or links to) detector package, web app, and extension for local development.

---

## 2. Detector Package — Heuristics, Style & Research

**Package: `ai-slop-detector`**

- **Input:** `url: string` (and optionally raw HTML or pre-extracted text).
- **Output:** `{ score, signals[], contentMeta?, details? }` (typed).

### 2.1 URL & source metadata

- **Domain/path:** Parse URL for domain, path segments, subdomain.
- **Content type hint:** Map to `article | blog | linkedin | news | generic` (e.g. linkedin.com → linkedin, /blog/ → blog, blog.* → blog).
- **Source tier (optional):** Allowlist/blocklist of domains → `reputable | suspicious | unknown`.
- **URL structure:** Long query strings, heavy UTM, “syndication”/“feed” in path as weak signals.

### 2.2 Content metadata from page

- Author (present / missing / generic), date (present / vague / missing), reading time / word count.
- Meta tags: og:description, meta description length and reuse.
- Schema.org / markup as context.

### 2.3 Semantic / style signals (including punctuation)

- **Em dash (—) and en dash (–):** Count per 100 words; high density → strong slop signal.
- **Semicolon:** Low/zero semicolons with high dash use → slop.
- **Sentence rhythm:** Variance in sentence length (burstiness proxy); low variance → uniform “AI” rhythm.
- **Repetitive sentence starts:** Same 2–3 opening words across sentences.
- **“Too perfect” grammar:** Optional weak signal (e.g. no common typos, very consistent caps).

### 2.4 Research-backed linguistic heuristics

- **Hedge phrases:** “it’s worth noting”, “it’s important to”, “arguably”, “to some extent”, “in many ways”, “it depends”, “various factors”, “while … may vary”, “dive in”, “landscape”, “it’s worth mentioning” — density per 100 words.
- **Structure:** Listicles (“X ways to”, “key takeaways”), numbered/bullet runs, generic subhead stacks.
- **Generic openings/closings:** “In today’s…”, “In conclusion”, “Thank you for reading”.
- **Quality-style:** Vague claims, lack of concrete examples, pseudo-insight phrasing, wellness/thought-leadership clichés.
- **Perplexity/burstiness:** Optional server-side only (web app API); package may expose placeholder for API to merge statistical + heuristic scores.

### 2.5 Output shape

- `score`: 0–1.
- `signals`: `{ id, label, strength, snippet?, category }[]` (category: punctuation | structure | hedge | metadata | quality).
- `contentMeta`: contentType, domain, sourceTier?, authorPresent?, datePresent?, wordCount?, etc.
- Optional `details` for sidebar explanations.

---

## 2b. Chrome Extension UX Differentiation

**Existing detectors:** Score-first, highlight-centric, formal, paste-or-select (e.g. GPTZero dropdown + Docs highlights).

**Our differentiation:**

- **Slop-first framing:** “Slop score”, “looks like slop” — witty, opinionated, transparent (“we think this looks like slop because…”).
- **One-tap page analysis:** Analyze current page by default; optional “analyze selection” or “analyze clipboard”.
- **Chat-style sidebar:** Annotations as cards with short explanation + optional snippet (e.g. “Lots of em dashes — 6 per 100 words”).
- **Metadata upfront:** Content type + source (e.g. “LinkedIn post”, “blog.medium.com”) in the narrative.
- **Distinct visual identity:** Not generic purple gradient / SaaS; optional light “slop” personality.

---

## 3. Web App — Dashboard, Egregious Example, Sidebar

**Repo:** Next.js app.

**Pages**

1. **Dashboard**
   - Hero + URL input (“Analyze”).
   - Featured “egregious example”: highest slop score in recent analyses; “View breakdown” opens annotation view.
   - Recent analyses list (last N); optional.
   - Optional seeded egregious example for README screenshots.

2. **Annotation view**
   - **Left:** Rendered article (title, byline, body); optional highlights for phrases that triggered signals.
   - **Right:** Chat-style sidebar — each signal as a card (icon + label, 1–2 sentence explanation, optional snippet). Ordered by strength or category.
   - Header: back, URL, slop score, content type/source.

**API**

- `POST /api/analyze`: `{ url }` → fetch, extract, run detector, optional LLM → `{ score, signals, contentMeta, details?, llmVerdict? }`.

**Data**

- MVP: No DB. In-memory (or simple JSON) store for last 10–20 analyses; egregious = max score in that set.

**README**

- Screenshots: (1) Dashboard with URL input + featured egregious + recent. (2) Annotation view with sidebar visible.

---

## 4. Chrome Extension — Flow, Sidebar UI, API

**Repo:** Separate; depends on `ai-slop-detector` (npm).

**Flow**

1. User clicks icon or shortcut.
2. Default: analyze current page (content script or background gets URL + main text; run detector in-browser).
3. Optional: “Analyze selection”, “Analyze clipboard”.
4. Optional “Get full explanation”: call web app `POST /api/analyze`; show LLM verdict in sidebar.

**Sidebar UI**

- Side panel (or fallback to popup/injected panel).
- Slop score + short verdict line; metadata (content type + source).
- Chat-style annotation cards (label, explanation, snippet); optional “Get full explanation” button.

**Technical**

- Manifest V3; permissions: activeTab, scripting, sidePanel (and/or host). Content script extracts text; background can run detector or fetch by URL. Web app API: configurable base URL; CORS for extension origin.

---

## 5. Robustness — No Brittle Assumptions

**Principle:** Do not assume user’s Chrome version, network, page type, or API availability. Graceful degradation and clear errors.

**Extension**

- **Side panel:** Use `chrome.sidePanel` when available; fallback to popup or injected slide-over.
- **Feature detection:** Check for `chrome.sidePanel`, `chrome.scripting` at runtime; choose UI and extraction path accordingly.
- **Network:** “Get full explanation” is optional. On failure: show “Explanation service unavailable”, “Try again”. Do not block heuristics-only result.
- **Retries:** For outbound requests: timeout (e.g. 10s), 1–2 retries with delay, then user-facing error + retry action.
- **Page content:** No assumption about page structure. Generic main-text extraction (readability-style or body innerText); if too little text, show “Couldn’t extract enough text” and suggest selection or web app.
- **Prefer content-script extraction** so we don’t depend on extension fetch working for every URL (CORS, auth).
- **Invalid pages:** For chrome://, file://, empty tab — show “This page can’t be analyzed”.
- **Detector errors:** Wrap in try/catch; show “Analysis failed. Try again or try another page.” Cap input size (e.g. 50k chars) to avoid hangs; for very short text, show result with a note.

**Web app**

- **API:** Validate URL; on fetch/extraction failure return 4xx with clear message. Timeouts and retries for upstream fetch/LLM; on failure return 503/500 so extension can show “Explanation service unavailable”.
- Optional: `GET /api/health` for extension to probe.

---

## Summary

- **Two repos:** web app (Next.js + API), Chrome extension (detector in-browser, optional API).
- **Shared package:** `ai-slop-detector` — URL/content metadata, style (em dash, semicolon, rhythm), research-backed heuristics; optional perplexity/burstiness server-side.
- **Web app:** Dashboard + annotation view with chat-style sidebar; README screenshots.
- **Extension:** One-tap page analysis, slop-first copy, chat-style sidebar, optional LLM explanation; fallbacks and error handling so nothing is assumed about environment.
