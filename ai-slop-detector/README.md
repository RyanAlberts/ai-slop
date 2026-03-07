# ai-slop-detector

Detect AI-generated slop in web content using URL and text heuristics (punctuation, structure, hedge phrases, metadata). No LLM or API calls inside this package.

## Install

```bash
npm install ai-slop-detector
```

## Usage

```ts
import { analyze } from 'ai-slop-detector';

// Analyze by URL (fetches HTML, extracts text, runs heuristics)
const result = await analyze('https://example.com/blog/post');
console.log(result.score);       // 0–1
console.log(result.signals);     // [{ id, label, strength, snippet?, category }]
console.log(result.contentMeta); // { contentType, domain, authorPresent, ... }

// Or pass pre-fetched HTML (e.g. in a browser or extension)
const result2 = await analyze('https://example.com/article', { html: document.documentElement.outerHTML });
```

## Output

- **score** (0–1): Slop likelihood from combined signals.
- **signals**: Array of `{ id, label, strength, snippet?, category }` where `category` is `'punctuation' | 'structure' | 'hedge' | 'metadata' | 'quality'`.
- **contentMeta**: `{ contentType, domain, sourceTier?, authorPresent?, datePresent?, wordCount? }`.
- **details**: Optional (e.g. `shortText`, `textTruncated`).

LLM-based explanation is not included; use your own API or the companion web app for that.
