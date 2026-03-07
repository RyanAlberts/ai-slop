/**
 * Content script: runs on http(s) pages. Extracts page HTML for analysis.
 * Listens for "extract" from background; replies with { url, html } (HTML capped at 500k chars).
 * Invalid pages (chrome://, file://, blank/new tab) reply with error and do not run extraction.
 */
const HTML_CAP = 500_000;
const INVALID_PAGE_ERROR = "This page can't be analyzed.";

function isInvalidPage() {
  const protocol = window.location.protocol;
  const href = window.location.href;
  if (protocol === 'chrome:' || protocol === 'file:') return true;
  if (!href || href === 'about:blank') return true;
  return false;
}

function isHttpOrHttps() {
  const p = window.location.protocol;
  return p === 'http:' || p === 'https:';
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'extract') return;
  if (isInvalidPage() || !isHttpOrHttps()) {
    sendResponse({ error: INVALID_PAGE_ERROR });
    return;
  }
  const url = window.location.href;
  let html = document.documentElement.outerHTML;
  if (html.length > HTML_CAP) {
    html = html.slice(0, HTML_CAP);
  }
  sendResponse({ url, html });
});
