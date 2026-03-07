# AI Slop Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship a shared AI slop detector package, a Next.js web app with dashboard and annotation sidebar, and a Chrome extension with one-tap page analysis and chat-style annotations—with robust error handling and no brittle assumptions about the user's environment.

**Architecture:** Shared `ai-slop-detector` npm package (heuristics + URL/content metadata + style signals); Next.js web app consumes it and adds optional LLM; Chrome extension runs detector in-browser and optionally calls web app API. Extension uses feature detection and fallbacks (side panel → popup/injected), retries and timeouts on network, and graceful degradation when extraction or API fails.

**Tech Stack:** TypeScript, Node 18+, Next.js (App Router), `ai-slop-detector` (TS, no heavy deps), Chrome Manifest V3, readability-style extraction (e.g. linkedom or jsdom for Node; content script for extension).

**Paths:** All paths below are relative to the **AI Slop** workspace root (e.g. `ai-slop-detector/`, `ai-slop/`, `ai-slop-extension/`).

---

## Phase 1: Detector package (`ai-slop-detector`)

**Package root:** `ai-slop-detector/`

### Task 1.1: Package scaffold and types

**Files:**
- Create: `ai-slop-detector/package.json`
- Create: `ai-slop-detector/tsconfig.json`
- Create: `ai-slop-detector/src/types.ts`

**Steps:**

1. Create `package.json` with name `ai-slop-detector`, main/types pointing to `dist`, scripts `build` (tsc), `test` (vitest or jest), no heavy runtime deps.
2. Create `tsconfig.json` targeting ES2020, outDir `dist`, strict.
3. In `src/types.ts`, define `ContentType`, `SourceTier`, `Signal` (id, label, strength, snippet?, category), `ContentMeta`, `AnalyzeResult` (score, signals, contentMeta?, details?).
4. Run `npm install` in `ai-slop-detector` and `npm run build`. Expected: build succeeds.
5. Commit: `chore(detector): add package scaffold and types`

### Task 1.2: URL and content-type parsing

**Files:**
- Create: `ai-slop-detector/src/url-meta.ts`
- Create: `ai-slop-detector/src/url-meta.test.ts`

**Steps:**

1. Write tests: parse URL returns domain, path segments, subdomain; content type from domain+path (linkedin → linkedin, /blog/ → blog, blog.* → blog, news-like → news); invalid URL throws or returns safe default.
2. Run tests; expect fail (no impl).
3. Implement `getUrlMeta(url: string)` and `inferContentType(url: string, path?: string)` using URL API and path/domain rules. Return typed object matching ContentMeta URL fields.
4. Run tests; expect pass.
5. Commit: `feat(detector): URL and content-type parsing`

### Task 1.3: Text extraction (readability-style)

**Files:**
- Create: `ai-slop-detector/src/extract.ts`
- Create: `ai-slop-detector/src/extract.test.ts`

**Steps:**

1. Add dependency for extraction: e.g. `linkedom` or `@mozilla/readability` (or minimal heuristic: strip script/style, pick main content by tag score). Document choice in extract.ts.
2. Write tests: extract returns main text from HTML string; returns empty or safe string for invalid/short HTML; caps length (e.g. 50k chars) to avoid hangs.
3. Run tests; expect fail.
4. Implement `extractMainText(html: string, url?: string): string` with length cap and safe fallback.
5. Run tests; expect pass.
6. Commit: `feat(detector): main text extraction from HTML`

### Task 1.4: Style and punctuation signals

**Files:**
- Create: `ai-slop-detector/src/signals-style.ts`
- Create: `ai-slop-detector/src/signals-style.test.ts`

**Steps:**

1. Write tests: em dash and en dash count per 100 words; semicolon count; sentence length variance (burstiness proxy); repetitive sentence starts (same first 2–3 words); returns Signal[] with correct categories.
2. Run tests; expect fail.
3. Implement: regex/count for — and –; semicolon count; split sentences and compute length stddev and repeated-start ratio; emit signals with strength 0–1 and category `punctuation` or `structure`.
4. Run tests; expect pass.
5. Commit: `feat(detector): style and punctuation signals`

### Task 1.5: Hedge and phrase heuristics

**Files:**
- Create: `ai-slop-detector/src/signals-hedge.ts`
- Create: `ai-slop-detector/src/signals-hedge.test.ts`

**Steps:**

1. Write tests: hedge phrase list matched with density per 100 words; listicle patterns (“X ways to”, “key takeaways”); generic openers/closers; returns Signal[] with category `hedge` or `quality`.
2. Run tests; expect fail.
3. Implement hedge list (from design), listicle regex, opener/closer list; compute densities and emit signals.
4. Run tests; expect pass.
5. Commit: `feat(detector): hedge and phrase heuristics`

### Task 1.6: Content metadata from HTML

**Files:**
- Create: `ai-slop-detector/src/page-meta.ts`
- Create: `ai-slop-detector/src/page-meta.test.ts`

**Steps:**

1. Write tests: extract author (og:author, meta, or generic “Admin”/“Staff”); date present/vague/missing; meta description; word count from text; schema type if present.
2. Run tests; expect fail.
3. Implement by parsing HTML (linkedom or regex) for meta tags and selectors; return ContentMeta fields.
4. Run tests; expect pass.
5. Commit: `feat(detector): content metadata from HTML`

### Task 1.7: Orchestrator and fetch

**Files:**
- Create: `ai-slop-detector/src/fetch.ts`
- Create: `ai-slop-detector/src/analyze.ts`
- Create: `ai-slop-detector/src/analyze.test.ts`

**Steps:**

1. In `fetch.ts`, implement `fetchUrl(url: string, timeoutMs?: number): Promise<string>` with timeout (e.g. 10s) and 1 retry on failure; validate URL scheme (http/https); return HTML or throw with clear error.
2. In `analyze.ts`, implement `analyze(url: string, options?: { html?: string })`: if no html, call fetchUrl; extract text (extractMainText); get URL meta + page meta; run all signal modules; aggregate score from signal strengths; return AnalyzeResult. Cap text length before analysis; wrap in try/catch and return result with score 0 and error signal if throw.
3. Write tests: analyze with mock HTML returns result with score and signals; invalid URL or fetch failure returns or throws clearly; short text gets note in details.
4. Run tests; expect pass.
5. Commit: `feat(detector): fetch and analyze orchestration`

### Task 1.8: Export public API and README

**Files:**
- Create: `ai-slop-detector/src/index.ts`
- Modify: `ai-slop-detector/package.json` (exports field)
- Create: `ai-slop-detector/README.md`

**Steps:**

1. Export from `index.ts`: analyze, types (AnalyzeResult, Signal, ContentMeta, etc.). Do not export internals.
2. Add `exports` in package.json for `"."` and `"./package.json"`.
3. README: one-line description, install, `analyze(url)` example, output shape, note that LLM is not included.
4. Run build; verify from a test file that `import { analyze } from 'ai-slop-detector'` resolves.
5. Commit: `chore(detector): public API and README`

---

## Phase 2: Web app (`ai-slop`)

**App root:** `ai-slop/`. Depends on `ai-slop-detector` via `"file:../ai-slop-detector"` or workspace.

### Task 2.1: Next.js scaffold

**Files:**
- Create: `ai-slop/package.json`
- Create: `ai-slop/next.config.js` (or .mjs)
- Create: `ai-slop/tsconfig.json`
- Create: `ai-slop/app/layout.tsx`
- Create: `ai-slop/app/page.tsx` (placeholder)
- Create: `ai-slop/app/globals.css`

**Steps:**

1. Add Next.js (App Router), React, TypeScript; dependency `"ai-slop-detector": "file:../ai-slop-detector"`.
2. Add layout (root HTML, body) and minimal page (“AI Slop” title); globals.css with CSS variables for theme.
3. Run `npm run build`. Expected: success.
4. Commit: `chore(web): Next.js scaffold`

### Task 2.2: Analyze API route

**Files:**
- Create: `ai-slop/app/api/analyze/route.ts`
- Create: `ai-slop/app/api/health/route.ts` (optional)

**Steps:**

1. In `route.ts`: parse POST body for `url`; validate URL (scheme, host); call `analyze(url)` from detector with timeout; on throw return 500/503 with JSON `{ error: "Couldn't fetch URL" }` or similar. Return 200 with `{ score, signals, contentMeta, details }`. Optional: add LLM call (env API key) and include `llmVerdict`; wrap LLM in timeout and retry (1–2x); on failure still return 200 with heuristics-only result.
2. Add CORS headers so extension origin (and same-origin) are allowed.
3. Optional: `GET /api/health` returns 200 so extension can probe.
4. Test with curl: POST with valid URL returns JSON; invalid URL returns 4xx; (optional) health returns 200.
5. Commit: `feat(web): analyze API and health`

### Task 2.3: In-memory store and dashboard data

**Files:**
- Create: `ai-slop/lib/store.ts`
- Modify: `ai-slop/app/api/analyze/route.ts` (save result to store)

**Steps:**

1. In `store.ts`, create in-memory array (max 20 entries) of `{ url, title?, score, contentMeta, analyzedAt, result }`. Add `addResult`, `getRecent`, `getEgregious` (max score).
2. In analyze route, after successful analyze, call addResult; return result as now.
3. Create `app/api/recent/route.ts` GET returning getRecent() and egregious (getEgregious()) for dashboard.
4. Commit: `feat(web): in-memory store and recent/egregious API`

### Task 2.4: Dashboard UI

**Files:**
- Create: `ai-slop/app/page.tsx` (full dashboard)
- Create: `ai-slop/components/UrlForm.tsx`
- Create: `ai-slop/components/EgregiousCard.tsx`
- Create: `ai-slop/components/RecentList.tsx` (optional)

**Steps:**

1. UrlForm: input + “Analyze” button; on submit POST /api/analyze, then redirect to `/analysis?id=...` or pass result to show breakdown (e.g. store in state or use query param with encoded result for demo). Alternatively redirect to `/analysis?url=...` and have that page fetch or re-run; for MVP redirect to analysis view with stored id or url.
2. EgregiousCard: show egregious result (from API or prop): URL, title, score, content type, “View breakdown” link to `/analysis?url=...` or `?id=...`.
3. RecentList: list last N with score and link to breakdown.
4. Page: hero, UrlForm, EgregiousCard (fetch from GET /api/recent or same API), RecentList. Use distinctive typography and palette (see frontend-design skill).
5. Commit: `feat(web): dashboard UI`

### Task 2.5: Annotation view and sidebar

**Files:**
- Create: `ai-slop/app/analysis/page.tsx`
- Create: `ai-slop/components/AnnotationSidebar.tsx`
- Create: `ai-slop/components/ContentDisplay.tsx`

**Steps:**

1. Analysis page: read `url` or `id` from query; fetch result (from store by id or re-call analyze for url). If missing, show “Not found” and link to dashboard.
2. ContentDisplay: left pane — render title, byline, and body (from result or re-extracted); optional highlight spans for phrases that triggered signals (if we stored snippet ranges; else skip highlights for MVP).
3. AnnotationSidebar: right pane — chat-style list of cards; each card = signal label, 1–2 sentence explanation, optional snippet; order by strength or category. Header: back link, URL, score, content type/source.
4. Layout: two-column (e.g. 60/40 or 50/50); sidebar scrollable. Responsive: stack on small screens.
5. Commit: `feat(web): annotation view and sidebar`

### Task 2.6: README and screenshots

**Files:**
- Create: `ai-slop/README.md`
- Create: `ai-slop/docs/screenshots/` (placeholder or actual images)

**Steps:**

1. README: project name, one-line description, “Analyze any URL” and link to run instructions (e.g. `npm run dev`); install and run steps.
2. Add section “Screenshots”: (1) Dashboard — URL input + featured egregious example + recent list. (2) Annotation view — main content + sidebar with annotation cards. Insert image paths (e.g. `docs/screenshots/dashboard.png`, `docs/screenshots/annotation-view.png`).
3. Capture screenshots: run app, analyze a URL (optionally seed one egregious), take dashboard and annotation view screenshots; save to docs/screenshots/ and commit.
4. Commit: `docs(web): README and dashboard/annotation screenshots`

---

## Phase 3: Chrome extension (`ai-slop-extension`)

**Extension root:** `ai-slop-extension/`. Depends on `ai-slop-detector` via `"file:../ai-slop-detector"` for dev; production can use published package.

### Task 3.1: Manifest and structure

**Files:**
- Create: `ai-slop-extension/manifest.json`
- Create: `ai-slop-extension/package.json`
- Create: `ai-slop-extension/sidepanel.html`
- Create: `ai-slop-extension/sidepanel.js` (or .ts and build step)

**Steps:**

1. Manifest V3: name, version, description; permissions: `activeTab`, `scripting`, `sidePanel`; optional `storage`. side_panel default_path to sidepanel.html. background service_worker. content_scripts for all_urls or match pattern (e.g. http, https) with js that extracts or coordinates.
2. package.json: dependency on `ai-slop-detector` (file or workspace); build script to bundle sidepanel and background (e.g. esbuild or tsc) so detector runs in extension context.
3. sidepanel.html: root div; load sidepanel.js (bundled). Minimal inline or linked CSS for distinct look.
4. Commit: `chore(extension): manifest and structure`

### Task 3.2: Feature detection and fallback UI surface

**Files:**
- Create: `ai-slop-extension/background.js` (or .ts)
- Create: `ai-slop-extension/lib/feature-detect.js`

**Steps:**

1. In feature-detect: check for `chrome.sidePanel`, `chrome.scripting`; export which UI to use (sidePanel | popup). If no sidePanel, extension will open popup instead (create popup.html/popup.js that mirror sidepanel content).
2. In background: on install or startup, set side panel behavior if available; optionally open side panel on action click. If sidePanel not available, use action to open popup (default_popup in manifest for older Chrome).
3. Ensure one path always works: e.g. side panel when available, else popup. Document in code comment.
4. Commit: `feat(extension): feature detection and fallback UI`

### Task 3.3: Content extraction and analysis

**Files:**
- Create: `ai-slop-extension/content.js`
- Create: `ai-slop-extension/background.js` (extend)

**Steps:**

1. Content script: extract main text from current page (readability-style or body innerText with basic cleaning); cap at 50k chars. Send message to background with `{ type: 'analyze', text, url }`. If extraction yields very few words, send `{ type: 'analyze', error: 'Couldn\'t extract enough text' }`.
2. Background: on message ‘analyze’, run detector’s analyze. For “analyze by URL” we need HTML: either content script sends HTML snippet (larger message) or background fetches URL (with timeout and retry). Prefer content script sending extracted text to avoid CORS; then background runs signal logic only (or we need to pass url + text and run heuristics in background). Detector’s `analyze(url)` does fetch internally—so in extension we use “analyze with pre-extracted text” path: add to detector an overload `analyze({ url, text, html? })` so extension can pass url + text and skip fetch. Implement that in detector (Task 1.7) if not already.
3. On detector throw: catch and send `{ type: 'result', error: 'Analysis failed. Try again or try another page.' }`.
4. Send result to sidepanel (or popup) via chrome.runtime messaging or storage.
5. Commit: `feat(extension): content extraction and analysis`

### Task 3.4: Side panel UI — score, metadata, annotations

**Files:**
- Create: `ai-slop-extension/sidepanel.js` (full UI)
- Create: `ai-slop-extension/sidepanel.css`

**Steps:**

1. On load, request analysis (message background; background triggers content script and waits for result, or background runs after content script sends text). Show loading state.
2. On result: display slop score (0–100 or 0–1) and short verdict (“Looks like slop” / “Mostly human” / “Borderline”). Show content type + source (from contentMeta).
3. Render annotation cards: for each signal, card with label, 1–2 sentence explanation, optional snippet. Order by strength. Use distinct typography and colors (slop-first, not generic).
4. On error (no text, analysis failed): show “Couldn’t extract enough text from this page” or “Analysis failed. Try again or try another page.” with “Try again” button that re-triggers.
5. Commit: `feat(extension): side panel score, metadata, annotations`

### Task 3.5: Optional “Get full explanation” with retry and timeout

**Files:**
- Modify: `AI Slop/ai-slop-extension/sidepanel.js`
- Modify: `AI Slop/ai-slop/app/api/analyze/route.ts` (CORS for extension origin)

**Steps:**

1. Add configurable API base URL (e.g. build-time env or default to production URL). In sidepanel, add button “Get full explanation”.
2. On click: POST to `{baseUrl}/api/analyze` with `{ url }` (current tab URL). Timeout 10s; 1–2 retries with 2s delay. On success, append LLM verdict (or full result) as extra card or block. On failure (timeout, 5xx, network): show “Explanation service unavailable” and “Try again” button.
3. Ensure web app API sends CORS header allowing extension origin (e.g. `chrome-extension://*` or specific id). Document in README that user can set API URL for self-hosted app.
4. Commit: `feat(extension): Get full explanation with retry and timeout`

### Task 3.6: Invalid pages and edge cases

**Files:**
- Modify: `ai-slop-extension/content.js`
- Modify: `ai-slop-extension/sidepanel.js`

**Steps:**

1. In content script: if tab url is chrome://, file://, or blank, send error “This page can’t be analyzed.” Do not run extraction.
2. In background: when opening side panel, if current tab is invalid, show same message in sidepanel without calling detector.
3. In sidepanel: handle all error types (no text, analysis failed, invalid page, network error) with clear copy and retry where appropriate.
4. Commit: `fix(extension): invalid pages and edge case messaging`

### Task 3.7: Extension README

**Files:**
- Create: `ai-slop-extension/README.md`

**Steps:**

1. README: name, description, install (load unpacked, or link to Chrome Web Store if published); how to use (click icon on any article); note that “Get full explanation” requires web app to be deployed and CORS configured; link to web app repo.
2. Commit: `docs(extension): README`

---

## Phase 4: GitHub repos and finalization

### Task 4.0: Security and commit to GitHub (before any push)

**Goal:** Ensure the repo is clean and secure before showcasing on GitHub—no API keys or secrets exposed, no known vulnerabilities.

**Files to check or create (in each project that uses secrets or has dependencies):**
- `ai-slop-detector/.gitignore` (already has node_modules, dist)
- `ai-slop/.gitignore` (must include .env, .env.local, .env.*.local)
- `ai-slop-extension/.gitignore`
- Optional: `ai-slop/.env.example` (document env vars without values)

**Steps:**

1. **.gitignore in every project**  
   Ensure each project’s `.gitignore` includes: `.env`, `.env.local`, `.env.*.local`, `node_modules/`, `dist/`, `.DS_Store`, `*.log`, and any build/output dirs. No exceptions for env files.

2. **No secrets in code**  
   - Grep the codebase for common patterns: `api[_-]?key`, `secret`, `password`, `token`, `authorization` (case-insensitive).  
   - Any LLM or external API key must be read from `process.env` (e.g. `process.env.OPENAI_API_KEY`) only—never hardcoded or committed.  
   - If the web app uses an optional LLM key, document it in `.env.example` with a placeholder (e.g. `OPENAI_API_KEY=`) and add `.env.example` to the repo; keep `.env` ignored.

3. **Dependency audit**  
   In each package (ai-slop-detector, ai-slop, ai-slop-extension) run `npm audit`. Fix or document critical/high issues; at least run audit so known vulnerabilities are visible before push.

4. **Commit and push (user action)**  
   - From the workspace root (or each repo root): `git add .`, then `git status` to confirm no `.env` or secrets are staged.  
   - Commit with a clear message (e.g. `chore: security pass and ready for GitHub`).  
   - Push to GitHub: **the user must run `git push`** (requires their GitHub auth). Document in README or plan: “To showcase: push to your GitHub repo (you run `git push origin main`).”

**Checklist before push:** [ ] .gitignore excludes .env everywhere [ ] No API keys in code [ ] npm audit run [ ] git status shows no sensitive files staged [ ] User pushes with their credentials

---

### Task 4.1: GitHub repo for web app

**Steps:**

1. Create new GitHub repo (e.g. `ai-slop` or `ai-slop-app`). Either (a) push only `ai-slop/` as root, with detector as subfolder `packages/ai-slop-detector` and app in `app/` or root, or (b) push monorepo with detector + app. For simplicity: push `ai-slop` folder contents as repo root; add detector as `packages/ai-slop-detector` inside that repo so clone and install works without publishing detector to npm. Adjust package.json in app to use `file:./packages/ai-slop-detector`.
2. Copy or move detector into `ai-slop/packages/ai-slop-detector` for the web repo; ensure `npm install` and `npm run build` work in repo root (or in app dir).
3. Push to GitHub; add README badge or link to extension repo if desired.
4. Commit (in web app repo): `chore: add detector package for standalone repo`

### Task 4.2: GitHub repo for extension

**Steps:**

1. Create new GitHub repo (e.g. `ai-slop-extension`). Push `ai-slop-extension/` contents as repo root.
2. For extension’s dependency on detector: either (a) publish `ai-slop-detector` to npm and set dependency to package name, or (b) add detector as subfolder `packages/ai-slop-detector` in extension repo and use `file:./packages/ai-slop-detector`. Choose (b) if we don’t publish to npm yet.
3. Update extension README with install steps and link to web app repo.
4. Push to GitHub.

---

## Execution checklist

- [ ] Phase 1: Detector package (Tasks 1.1–1.8)
- [ ] Phase 2: Web app (Tasks 2.1–2.6)
- [ ] Phase 3: Chrome extension (Tasks 3.1–3.7)
- [ ] Phase 4: Task 4.0 (security and commit), then Tasks 4.1–4.2 (GitHub repos); user runs `git push` to showcase.

After completing the plan, capture dashboard and annotation-view screenshots and add to web app README if not already done.
