# AI Slop

Detect AI-generated slop on the web. Analyzes any URL for signals of low-quality, AI-produced content—em-dash overuse, hedge phrases, listicle structure, generic openings, missing authorship—and returns a scored breakdown of why a page looks like slop.

![App icon](./screenshot-chrome-ext.png)
---

## What's in this repo

| Package | Description |
|---|---|
| [`ai-slop-detector/`](./ai-slop-detector) | Shared TypeScript package. Fetches a URL, extracts main text, and runs heuristic signal detection. No LLM dependency. |
| [`ai-slop/`](./ai-slop) | Next.js web app with a URL input dashboard, annotation view, and optional LLM explanation via API. |
| [`ai-slop-extension/`](./ai-slop-extension) | Chrome extension for one-tap page analysis with a chat-style annotation sidebar. Runs detector in-browser; optionally calls web app for LLM verdict. |

---

## How it works

1. **Detector package** parses URL metadata, extracts the article's main text, and runs a suite of heuristic signal modules:
   - Style & punctuation (em dash density, semicolon absence, sentence rhythm)
   - Hedge phrases ("it's worth noting", "dive in", "various factors", etc.)
   - Structure (listicles, generic subhead stacks, numbered bullet runs)
   - Quality signals (generic openings/closings, vague claims, wellness clichés)
   - Content metadata (missing author, missing date, low word count)

2. Each signal returns a `strength` (0–1) and a human-readable `label` + optional `snippet`. The orchestrator aggregates these into a single `score` (0–1) and a typed `AnalyzeResult`.

3. The **web app** wraps the detector in a Next.js API route (`POST /api/analyze`), optionally adds an LLM verdict, and renders an annotation view showing the article alongside a sidebar of signal cards ordered by strength.

4. The **Chrome extension** runs the detector in-browser (heuristics only) and shows the same chat-style sidebar without leaving the page. An optional "Get full explanation" button calls the web app API.

---

## Output shape

```ts
interface AnalyzeResult {
  score: number;        // 0–1, F1-balanced (no pull when zero signals)
  rawScore?: number;   // unadjusted mean of signal strengths
  confidence?: number; // 0–1, from heuristics + metadata
  signals: Signal[];
  contentMeta?: ContentMeta;
  details?: unknown;
}

interface Signal {
  id: string;
  label: string;
  strength: number;     // 0–1
  snippet?: string;
  category: 'punctuation' | 'structure' | 'hedge' | 'metadata' | 'quality';
}
```

---

## Quickstart

### Detector package

```bash
cd ai-slop-detector
npm install
npm run build
```

```ts
import { analyze } from 'ai-slop-detector';

const result = await analyze('https://example.com/some-article');
console.log(result.score);    // e.g. 0.82
console.log(result.signals);  // array of detected signals
```

### Web app

```bash
cd ai-slop
npm install
npm run dev
# open http://localhost:3000
```

### Chrome extension

```bash
cd ai-slop-extension
npm install
npm run build
```

Then load the `ai-slop-extension/` folder as an unpacked extension in Chrome (`chrome://extensions` → "Load unpacked"). See [`ai-slop-extension/README.md`](./ai-slop-extension/README.md) for details.

---

## Design decisions

- **No LLM in the detector package.** The package is pure heuristics so it can run in-browser (extension) without an API key. LLM analysis lives only in the web app API route.
- **Slop-first framing.** The product is opinionated: it's "slop score" and "looks like slop", not a neutral AI-detection tool. Annotations explain *why* something looks like slop in plain language.
- **Graceful degradation.** The extension works without the web app deployed. The web app works without an LLM key. Every error surface has a clear message and a retry action.

---

## Security

- **No secrets in the repo.** The app does not require API keys for the detector or extension. Use `.env` (gitignored) for any optional keys; never commit them.
- **Validate before publish:** From the repo root, run `npm audit` in each package and fix reported issues:
  ```bash
  cd ai-slop-detector && npm audit
  cd ../ai-slop-extension && npm audit
  cd ../ai-slop && npm audit
  ```
- **Extension:** 0 vulnerabilities (as of last check). **Web app:** Upgrade Next.js to the latest patched 14.x (e.g. `14.2.35`) if audit reports critical issues; run `npm audit fix` or bump `next` in `package.json` then `npm install`. **Detector:** Any reported issues are in devDependencies (vitest/esbuild) only—not shipped to production.

---

## Publishing to GitHub

1. **Ensure a clean state:** No `.env` or secrets, no `node_modules/` or `dist/` committed (root `.gitignore` covers these).
2. **Run security checks** (see Security above).
3. **Create the repo on GitHub:** New repository → name e.g. `ai-slop` → don’t add a README (you already have one).
4. **Push:** If the repo lives on **Google Drive**, push from a **local copy** to avoid mmap timeouts and large-object history (see [`docs/THREAD_SUMMARY_AND_NEXT_STEPS.md`](./docs/THREAD_SUMMARY_AND_NEXT_STEPS.md)). Otherwise, from the AI Slop folder (repo root), init and push:
   ```bash
   cd /path/to/AI\ Slop
   git init
   git add .
   git commit -m "Initial commit: detector, web app, Chrome extension"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/ai-slop.git
   git push -u origin main
   ```
5. **Optional:** Add a `.npmrc` or use a monorepo tool if you later publish `ai-slop-detector` to npm; the extension and web app use `file:../ai-slop-detector` for local development.

---

## Docs

- [`docs/plans/2025-03-06-ai-slop-design.md`](./docs/plans/2025-03-06-ai-slop-design.md) — Architecture and design decisions
- [`docs/plans/2025-03-06-ai-slop-implementation.md`](./docs/plans/2025-03-06-ai-slop-implementation.md) — Full implementation plan
- [`docs/THREAD_SUMMARY_AND_NEXT_STEPS.md`](./docs/THREAD_SUMMARY_AND_NEXT_STEPS.md) — Thread summary, current state, and push-from-local-copy steps
