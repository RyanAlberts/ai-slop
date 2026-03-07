# AI Slop

One-tap page analysis for AI slop: get a slop score and annotations in a side panel on any article or post.

## Install

1. In the extension folder, install dependencies and build:
   ```bash
   cd ai-slop-extension
   npm install
   npm run build
   ```
2. In Chrome: open **Extensions** (`chrome://extensions/`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `ai-slop-extension` folder (the one containing `manifest.json`).

## How to use

1. Open any **http** or **https** article or post in Chrome.
2. Click the **AI Slop** extension icon to open the side panel.
3. The panel analyzes the page and shows:
   - **Slop score** and verdict
   - **Content type** and source
   - **Annotation cards** with signals and snippets

### Get full explanation

The **Get full explanation** button calls the web app API for a richer analysis. This requires:

- The **AI Slop web app** to be running (e.g. at `http://localhost:3000`) or deployed.
- The API base URL is configurable in `sidepanel.js` via the `API_BASE_URL` constant at the top of the file. Change it to your deployed URL if needed.

## See also

- [AI Slop web app](https://github.com/your-org/ai-slop) — dashboard and analysis by URL.
