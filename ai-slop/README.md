# AI Slop

**Spot slop. Any URL.**

Analyze any URL for AI-generated “slop” signals: heuristics, style, and content metadata. This Next.js app provides a dashboard to submit URLs and an annotation view with signal cards and main content.

## Run locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the dev server**
   ```bash
   npm run dev
   ```

3. **Open the app**  
   [http://localhost:3000](http://localhost:3000)

- **Dashboard** (`/`): Enter a URL, see a featured egregious example and recent analyses.
- **Analysis** (`/analysis?url=...`): View main content and a sidebar of annotation cards for each signal.

No API keys or secrets are required for the core detector; configure any optional services via environment variables (see `.env.example` if present).

## Screenshots

### Dashboard

URL input, featured egregious example, and recent list.

![Dashboard](docs/screenshots/dashboard.png)

### Annotation view

Main content with sidebar of annotation cards (signal label, explanation, optional snippet).

![Annotation view](docs/screenshots/annotation-view.png)

**Adding screenshots:** After running the app, capture `dashboard.png` (home page with URL form, egregious card, recent list) and `annotation-view.png` (analysis page with content + sidebar) and save them in `docs/screenshots/`.
