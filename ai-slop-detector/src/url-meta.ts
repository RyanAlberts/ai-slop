import type { ContentType } from './types';

export interface UrlMeta {
  domain: string;
  pathSegments: string[];
  subdomain: string | null;
}

/**
 * Parse URL and return domain, path segments, and subdomain.
 * Uses the URL API. Throws on invalid URL.
 */
export function getUrlMeta(url: string): UrlMeta {
  const parsed = new URL(url);
  const hostname = parsed.hostname;
  const pathname = parsed.pathname;

  const parts = hostname.split('.');
  let domain: string;
  let subdomain: string | null;
  if (parts.length >= 3) {
    subdomain = parts[0];
    domain = parts.slice(1).join('.');
  } else {
    subdomain = null;
    domain = hostname;
  }

  const pathSegments = pathname
    .split('/')
    .filter((s) => s.length > 0);

  return { domain, pathSegments, subdomain };
}

const NEWS_LIKE_DOMAINS = new Set([
  'nytimes.com',
  'reuters.com',
  'bbc.com',
  'cnn.com',
  'theguardian.com',
  'washingtonpost.com',
  'apnews.com',
  'npr.org',
  'aljazeera.com',
  'ft.com',
  'wsj.com',
  'bloomberg.com',
  'politico.com',
  'axios.com',
  'nbcnews.com',
  'cbsnews.com',
  'abcnews.go.com',
  'usatoday.com',
  'latimes.com',
  'chicagotribune.com',
]);

/**
 * Infer content type from URL (and optional path override) using domain and path rules:
 * - linkedin.com → linkedin
 * - path /blog/, /post/, /article(s)/ → blog or article
 * - blog.* subdomain → blog
 * - news-like domain → news
 * - else generic
 */
export function inferContentType(url: string, pathOverride?: string): ContentType {
  const meta = getUrlMeta(url);
  const path = pathOverride ?? '/' + meta.pathSegments.join('/');
  const pathLower = path.toLowerCase();

  if (meta.domain === 'linkedin.com') {
    return 'linkedin';
  }

  if (meta.subdomain?.toLowerCase().startsWith('blog')) {
    return 'blog';
  }

  if (NEWS_LIKE_DOMAINS.has(meta.domain)) {
    return 'news';
  }

  if (
    pathLower.includes('/article/') ||
    pathLower.includes('/articles/')
  ) {
    return 'article';
  }
  if (
    pathLower.includes('/blog/') ||
    pathLower.includes('/post/') ||
    pathLower.includes('/posts/')
  ) {
    return 'blog';
  }

  return 'generic';
}
