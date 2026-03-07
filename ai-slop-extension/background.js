/**
 * Service worker: open side panel when user clicks the extension icon (Chrome 114+).
 * Handles getAnalysis: get active tab → extract HTML via scripting.executeScript (main frame) → run detector → store → reply to panel.
 * Uses executeScript so we don't depend on content script injection timing or frames.
 */
import { getUiMode } from './lib/feature-detect.js';
import { analyze } from 'ai-slop-detector';

const STORAGE_KEY = 'lastAnalysis';
const INVALID_PAGE_ERROR = "This page can't be analyzed.";
const ANALYSIS_ERROR_MSG = 'Analysis failed. Try again or try another page.';

function isInvalidTabUrl(url) {
  if (!url || url === 'about:blank') return true;
  if (url.startsWith('chrome://') || url.startsWith('file://')) return true;
  return false;
}

/** Injected into the main frame to extract URL and HTML. Must be a plain function (serialized by Chrome); no outer refs. */
function extractInPage() {
  const url = window.location.href;
  const protocol = window.location.protocol;
  if (protocol !== 'http:' && protocol !== 'https:') {
    return { error: "This page can't be analyzed." };
  }
  const html = document.documentElement.outerHTML.slice(0, 500000);
  return { url, html };
}

let popupClickListenerAdded = false;

function applyUiBehavior() {
  const mode = getUiMode();
  if (mode === 'sidePanel' && chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    return;
  }
  if (mode === 'popup' && !popupClickListenerAdded) {
    popupClickListenerAdded = true;
    chrome.action.onClicked.addListener(() => {
      chrome.windows.create({
        url: chrome.runtime.getURL('popup.html'),
        type: 'popup',
        width: 400,
        height: 520,
      });
    });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'getAnalysis') return;

  (async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        await chrome.storage.local.set({ [STORAGE_KEY]: { error: 'No active tab.' } });
        sendResponse({ error: 'No active tab.' });
        return;
      }
      // Only block known-invalid schemes; if tab.url is missing (e.g. restricted), try executeScript anyway—injected code will see real URL
      if (tab.url && isInvalidTabUrl(tab.url)) {
        await chrome.storage.local.set({ [STORAGE_KEY]: { error: INVALID_PAGE_ERROR } });
        sendResponse({ error: INVALID_PAGE_ERROR });
        return;
      }
      // Extract URL + HTML from main frame via executeScript (requires host_permissions for http/https)
      let payload;
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id, frameIds: [0] },
          func: extractInPage,
        });
        if (!results || results.length === 0) {
          await chrome.storage.local.set({ [STORAGE_KEY]: { error: INVALID_PAGE_ERROR } });
          sendResponse({ error: INVALID_PAGE_ERROR });
          return;
        }
        const first = results[0];
        if (first.result && typeof first.result === 'object' && (first.result.url || first.result.error)) {
          payload = first.result;
        } else {
          await chrome.storage.local.set({ [STORAGE_KEY]: { error: INVALID_PAGE_ERROR } });
          sendResponse({ error: INVALID_PAGE_ERROR });
          return;
        }
      } catch (e) {
        const err = "This page can't be analyzed. Try an http or https page.";
        await chrome.storage.local.set({ [STORAGE_KEY]: { error: err } });
        sendResponse({ error: err });
        return;
      }
      if (payload.error) {
        await chrome.storage.local.set({ [STORAGE_KEY]: { error: payload.error } });
        sendResponse({ error: payload.error });
        return;
      }
      const { url, html } = payload;
      let result;
      try {
        result = await analyze(url, { html });
      } catch (e) {
        await chrome.storage.local.set({ [STORAGE_KEY]: { error: ANALYSIS_ERROR_MSG } });
        sendResponse({ error: ANALYSIS_ERROR_MSG });
        return;
      }
      const stored = { result, url, tabId: tab.id };
      await chrome.storage.local.set({ [STORAGE_KEY]: stored });
      sendResponse(stored);
    } catch (e) {
      await chrome.storage.local.set({ [STORAGE_KEY]: { error: ANALYSIS_ERROR_MSG } });
      sendResponse({ error: ANALYSIS_ERROR_MSG });
    }
  })();

  return true; // keep message channel open for async sendResponse
});

// When the user navigates to a new URL in the tab we last analyzed, tell the side panel to show "Page changed"
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (!changeInfo.url) return;
  chrome.storage.local.get([STORAGE_KEY], (data) => {
    const last = data[STORAGE_KEY];
    if (last && last.tabId === tabId) {
      chrome.storage.local.set({ panelRefreshSuggested: true });
    }
  });
});

chrome.runtime.onInstalled.addListener(applyUiBehavior);
chrome.runtime.onStartup.addListener(applyUiBehavior);
