# AI Slop — Thread summary & next steps

**Last updated:** 2025-03-06

---

## What’s in the repo

| Package | Description |
|--------|-------------|
| **ai-slop-detector** | Shared TS package: heuristics (style, hedge, Field Guide, AutoBait), confidence + F1-style score, no LLM. |
| **ai-slop** | Next.js 15.5.10 app: dashboard, `POST /api/analyze`, in-memory store, annotation view. `outputFileTracingRoot` set in `next.config.mjs`. |
| **ai-slop-extension** | Chrome MV3: side panel, one-tap analyze via `executeScript`, score/verdict/confidence/signals, “Get full explanation” (configurable API URL in Settings), “Page changed → Analyze again”, version synced from `package.json` in build. |

---

## Changes made in this thread

| Area | Change |
|------|--------|
| **Extension** | Auto-reload on tab navigate (banner + “Analyze again”); always show score + Signals (or “No strong slop signals”); optional “Deeper analysis URL” in Settings; version from `package.json` → `manifest.json` on build. |
| **Detector** | Heuristics from Field Guide (vapid openers, unearned profundity, mid-sentence questions, “It’s not X, it’s Y”, academic vocab, list emoji) and Axios/DoubleVerify AutoBait (sensational language, front-loaded sensational, clickbait phrases, slideshow structure). |
| **Scoring** | Confidence (0–1) from signals + word count + metadata; F1-style adjustment only when there are ≥1 signals (zero signals → raw score 0, no “borderline 45”). |
| **Security** | Root `.gitignore` (node_modules, dist, .next, .env*); Next.js 15.5.10 for advisories; npm audit: extension 0 vulns, detector dev-only, web app patched. |
| **Docs** | README: Security section, “Publishing to GitHub” steps, `AnalyzeResult` (score, rawScore, confidence). |

---

## Current state

- **Code:** Detector, web app, and extension are in good shape; build and behavior updated as above.
- **Repo fix (timeouts):** `ai-slop/node_modules` and `ai-slop/.next` were committed earlier; they’re now removed from tracking and history was rewritten with `git filter-branch`. No `node_modules` or `.next` are tracked anymore. Root `.gitignore` already had them; the repo is “clean” going forward.
- **GitHub:** Push from the Drive path still fails: Git’s object database lives on the synced folder, so `git gc`, `git push`, and `git bundle` hit mmap timeouts. You must run the final prune and push from a **local copy** (non–Google Drive).

---

## Actions to take (new chat or locally)

### Push to GitHub (must be from a local copy)

Run these from a **local path (not Google Drive)** so Git doesn’t mmap the object store on a synced folder.

**Option A — Keep history (recommended):** Copy the whole repo including `.git`, then run gc and push. The rewritten history allows gc to prune; the repo will be small.

```bash
# Copy entire repo to a local path (e.g. Desktop or ~/Projects)
cp -R "/path/to/AI Slop" ~/ai-slop-push && cd ~/ai-slop-push
# Prune old objects (only works off Drive)
git reflog expire --expire=now --all && git gc --prune=now --aggressive
git remote -v   # ensure origin is https://github.com/RyanAlberts/ai-slop.git
git push -u origin main
```

**Option B — Fresh single commit:** Copy only the working tree (no `.git`), init, and push one commit.

```bash
cp -R "/path/to/AI Slop" ~/ai-slop-push && cd ~/ai-slop-push
rm -rf .git
# Remove build/deps so copy is small (they’re gitignored)
rm -rf ai-slop/node_modules ai-slop/.next ai-slop-detector/node_modules ai-slop-extension/node_modules
git init && git add . && git commit -m "Initial commit: detector, web app, Chrome extension"
git branch -M main && git remote add origin https://github.com/RyanAlberts/ai-slop.git
git push -u origin main
```

Then point your Drive project at the same repo and reset to `origin/main` if you want that folder to match GitHub.

### Optional follow-ups

- Add dashboard/annotation screenshots to the web app README (Task 2.6).

---

## Handoff line for next agent

> **AI Slop:** detector + Next.js app + Chrome extension. Heuristics include Field Guide and AutoBait; scoring uses confidence and F1-style adjustment when signals exist. Security and publish steps are in the root README. Push to GitHub should be done from a local copy of the repo to avoid Drive mmap timeouts and the old 12k-object history.

In a new agent chat you can say:

*“AI Slop is in [path]. We did [this list]. Next: push to GitHub from a local copy and sync the Drive repo; see README Security and Publishing sections.”*
