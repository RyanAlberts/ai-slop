/**
 * Feature detection for Chrome extension APIs.
 * Determines which UI surface to use: side panel (Chrome 114+) or popup fallback for older Chrome.
 */

/**
 * Returns which UI to use based on available Chrome APIs.
 * @returns {'sidePanel' | 'popup'}
 */
export function getUiMode() {
  if (typeof chrome !== 'undefined' && chrome.sidePanel !== undefined) {
    return 'sidePanel';
  }
  return 'popup';
}
