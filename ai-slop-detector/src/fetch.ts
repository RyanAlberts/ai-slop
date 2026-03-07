const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Fetch HTML from a URL with timeout and one retry on failure.
 * Validates scheme is http or https. Throws on invalid URL or fetch failure.
 */
export async function fetchUrl(
  url: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<string> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid URL scheme: ${parsed.protocol}. Use http or https.`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) {
      throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
    }
    return await res.text();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error) {
      if (err.name === 'AbortError') {
        throw new Error(`Request timed out after ${timeoutMs}ms`);
      }
      throw err;
    }
    throw new Error('Fetch failed');
  }
}

/**
 * Fetch with one retry after a short delay.
 */
export async function fetchUrlWithRetry(
  url: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<string> {
  try {
    return await fetchUrl(url, timeoutMs);
  } catch (first) {
    await new Promise((r) => setTimeout(r, 1000));
    return await fetchUrl(url, timeoutMs);
  }
}
