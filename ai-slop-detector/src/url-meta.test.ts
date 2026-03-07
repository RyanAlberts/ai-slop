import { describe, it, expect } from 'vitest';
import { getUrlMeta, inferContentType } from './url-meta';
import type { ContentType } from './types';

describe('getUrlMeta', () => {
  it('parses URL and returns domain, path segments, and subdomain', () => {
    const meta = getUrlMeta('https://www.example.com/foo/bar/baz');
    expect(meta.domain).toBe('example.com');
    expect(meta.pathSegments).toEqual(['foo', 'bar', 'baz']);
    expect(meta.subdomain).toBe('www');
  });

  it('returns empty path segments for root URL', () => {
    const meta = getUrlMeta('https://example.com/');
    expect(meta.domain).toBe('example.com');
    expect(meta.pathSegments).toEqual([]);
    expect(meta.subdomain).toBeNull();
  });

  it('returns subdomain when present (e.g. blog.site.com)', () => {
    const meta = getUrlMeta('https://blog.medium.com/some-post');
    expect(meta.domain).toBe('medium.com');
    expect(meta.pathSegments).toEqual(['some-post']);
    expect(meta.subdomain).toBe('blog');
  });

  it('returns null subdomain when no subdomain', () => {
    const meta = getUrlMeta('https://linkedin.com/in/john');
    expect(meta.domain).toBe('linkedin.com');
    expect(meta.subdomain).toBeNull();
  });

  it('invalid URL throws or returns safe default', () => {
    expect(() => getUrlMeta('not-a-valid-url')).toThrow();
    expect(() => getUrlMeta('')).toThrow();
  });
});

describe('inferContentType', () => {
  it('linkedin.com → linkedin', () => {
    expect(inferContentType('https://www.linkedin.com/feed/')).toBe('linkedin');
    expect(inferContentType('https://linkedin.com/pulse/article')).toBe('linkedin');
  });

  it('path /blog/ or /post/ or /article/ → blog or article', () => {
    expect(inferContentType('https://example.com/blog/my-post')).toBe('blog');
    expect(inferContentType('https://example.com/post/123')).toBe('blog');
    expect(inferContentType('https://example.com/articles/how-to')).toBe('article');
    expect(inferContentType('https://example.com/section/article/xyz')).toBe('article');
  });

  it('blog.* subdomain → blog', () => {
    expect(inferContentType('https://blog.medium.com/some-story')).toBe('blog');
    expect(inferContentType('https://blog.example.com/anything')).toBe('blog');
  });

  it('news-like domain → news', () => {
    expect(inferContentType('https://www.nytimes.com/2024/01/01/world.html')).toBe('news');
    expect(inferContentType('https://www.reuters.com/article')).toBe('news');
    expect(inferContentType('https://www.bbc.com/news')).toBe('news');
    expect(inferContentType('https://edition.cnn.com/2024/politics')).toBe('news');
  });

  it('returns generic for other URLs', () => {
    expect(inferContentType('https://example.com/page')).toBe('generic');
    expect(inferContentType('https://shop.example.com/product')).toBe('generic');
  });

  it('inferContentType returns valid ContentType', () => {
    const types: ContentType[] = ['article', 'blog', 'linkedin', 'news', 'generic'];
    const result = inferContentType('https://example.com/');
    expect(types).toContain(result);
  });

  it('invalid URL throws', () => {
    expect(() => inferContentType('not-a-url')).toThrow();
  });

  it('accepts optional path for content type inference', () => {
    expect(inferContentType('https://example.com', '/blog/my-post')).toBe('blog');
    expect(inferContentType('https://example.com', '/article/xyz')).toBe('article');
  });
});
