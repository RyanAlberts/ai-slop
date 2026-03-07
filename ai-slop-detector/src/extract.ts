/**
 * Main-text extraction from HTML (readability-style).
 *
 * We use linkedom to parse HTML in Node, then strip script/style and take text
 * from main/article or body so we avoid nav/footer and keep the package light
 * without @mozilla/readability.
 */

import { parseHTML } from 'linkedom';

const MAX_EXTRACT_LENGTH = 50_000;

function getTextFromRoot(root: Document | Element): string {
  const clone = root.cloneNode(true) as Document | Element;
  for (const tag of Array.from(clone.querySelectorAll('script, style, noscript'))) {
    tag.remove();
  }
  const doc = 'body' in clone ? (clone as Document) : null;
  const body = doc?.body ?? (clone as Element);
  return body?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

export function extractMainText(html: string, _url?: string): string {
  if (typeof html !== 'string' || html.length === 0) {
    return '';
  }
  try {
    const { document } = parseHTML(html);
    const main =
      document.querySelector('main') ??
      document.querySelector('article') ??
      document.body;
    if (!main) return '';
    let text = getTextFromRoot(main);
    if (text.length > MAX_EXTRACT_LENGTH) {
      text = text.slice(0, MAX_EXTRACT_LENGTH);
    }
    return text;
  } catch {
    return '';
  }
}
