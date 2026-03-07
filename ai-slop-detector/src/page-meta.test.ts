import { describe, it, expect } from 'vitest';
import { extractPageMeta } from './page-meta';

describe('extractPageMeta', () => {
  it('sets authorPresent true when og:author is present', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta property="og:author" content="Jane Doe" />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.authorPresent).toBe(true);
  });

  it('sets authorPresent true when meta name="author" is present', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta name="author" content="John Smith" />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.authorPresent).toBe(true);
  });

  it('sets authorPresent false when author is generic "Admin"', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta name="author" content="Admin" />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.authorPresent).toBe(false);
  });

  it('sets authorPresent false when author is generic "Staff"', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta property="og:author" content="Staff" />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.authorPresent).toBe(false);
  });

  it('sets authorPresent false when no author meta present', () => {
    const html = `<!DOCTYPE html><html><body><p>Content</p></body></html>`;
    const result = extractPageMeta(html, 'Content');
    expect(result.authorPresent).toBe(false);
  });

  it('sets datePresent true when article:published_time is present', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta property="article:published_time" content="2024-03-15T10:00:00Z" />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.datePresent).toBe(true);
  });

  it('sets datePresent true when time element with datetime is present', () => {
    const html = `
      <!DOCTYPE html>
      <html><body>
        <time datetime="2024-01-20">January 20, 2024</time>
        <p>Content</p>
      </body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.datePresent).toBe(true);
  });

  it('sets datePresent false when no date meta or time element', () => {
    const html = `<!DOCTYPE html><html><body><p>Content</p></body></html>`;
    const result = extractPageMeta(html, 'Content');
    expect(result.datePresent).toBe(false);
  });

  it('sets metaDescription when meta name="description" is present', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta name="description" content="A short page description." />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.metaDescription).toBe('A short page description.');
  });

  it('sets metaDescription from og:description when present', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta property="og:description" content="Open graph description." />
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.metaDescription).toBe('Open graph description.');
  });

  it('sets wordCount from extracted text passed in', () => {
    const html = `<!DOCTYPE html><html><body><p>One two three four five.</p></body></html>`;
    const result = extractPageMeta(html, 'One two three four five.');
    expect(result.wordCount).toBe(5);
  });

  it('wordCount is 0 when extracted text is empty', () => {
    const html = `<!DOCTYPE html><html><body></body></html>`;
    const result = extractPageMeta(html, '');
    expect(result.wordCount).toBe(0);
  });

  it('sets schemaType Article from application/ld+json', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <script type="application/ld+json">
        {"@type":"Article","headline":"Test"}
        </script>
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.schemaType).toBe('Article');
  });

  it('sets schemaType NewsArticle from application/ld+json', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <script type="application/ld+json">
        {"@type":"NewsArticle","headline":"News"}
        </script>
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.schemaType).toBe('NewsArticle');
  });

  it('sets schemaType BlogPosting from application/ld+json', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <script type="application/ld+json">
        {"@type":"BlogPosting","headline":"Post"}
        </script>
      </head><body><p>Content</p></body></html>
    `;
    const result = extractPageMeta(html, 'Content');
    expect(result.schemaType).toBe('BlogPosting');
  });

  it('returns object compatible with ContentMeta fields (authorPresent, datePresent, wordCount)', () => {
    const html = `
      <!DOCTYPE html>
      <html><head>
        <meta name="author" content="Real Author" />
        <meta property="article:published_time" content="2024-01-01T00:00:00Z" />
        <meta name="description" content="Desc" />
      </head><body><p>One two three.</p></body></html>
    `;
    const result = extractPageMeta(html, 'One two three.');
    expect(typeof result.authorPresent).toBe('boolean');
    expect(typeof result.datePresent).toBe('boolean');
    expect(typeof result.wordCount).toBe('number');
    expect(result.authorPresent).toBe(true);
    expect(result.datePresent).toBe(true);
    expect(result.wordCount).toBe(3);
    expect(result.metaDescription).toBe('Desc');
  });
});
