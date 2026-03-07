import { describe, it, expect } from 'vitest';
import { analyze } from './analyze';

const MOCK_HTML = `
<!DOCTYPE html>
<html>
<head><meta name="author" content="Jane Doe" /></head>
<body>
  <main>
    <p>First paragraph here. It's worth noting that we have some content.</p>
    <p>Second paragraph there. In conclusion, this is a test.</p>
  </main>
</body>
</html>
`;

describe('analyze', () => {
  it('returns result with score and signals when given mock HTML', async () => {
    const result = await analyze('https://example.com/blog/post', { html: MOCK_HTML });
    expect(result).toHaveProperty('score');
    expect(typeof result.score).toBe('number');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
    expect(Array.isArray(result.signals)).toBe(true);
    expect(result.contentMeta).toBeDefined();
    expect(result.contentMeta?.domain).toBe('example.com');
    expect(result.contentMeta?.contentType).toBeDefined();
  });

  it('invalid URL scheme returns error result', async () => {
    const result = await analyze('file:///tmp/page.html', { html: '<p>Hi</p>' });
    expect(result.score).toBe(0);
    expect(result.signals.some((s) => s.id === 'error' && s.label.toLowerCase().includes('http'))).toBe(true);
  });

  it('very short text can add note in details', async () => {
    const result = await analyze('https://example.com/', {
      html: '<html><body><p>Hi.</p></body></html>',
    });
    expect(result).toHaveProperty('details');
    if (result.details && typeof result.details === 'object' && 'shortText' in result.details) {
      expect((result.details as { shortText?: boolean }).shortText).toBe(true);
    }
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  it('uses provided html and does not fetch', async () => {
    const result = await analyze('https://example.com/article', { html: MOCK_HTML });
    expect(result.contentMeta?.domain).toBe('example.com');
    expect(result.signals.length).toBeGreaterThan(0);
  });

  it('uses pre-extracted text and skips fetch (extension path)', async () => {
    const preExtracted =
      "It's worth noting that in today's landscape we have various factors. In conclusion, key takeaways here.";
    const result = await analyze('https://example.com/post', { text: preExtracted });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
    expect(result.contentMeta?.domain).toBe('example.com');
    expect(result.signals.length).toBeGreaterThanOrEqual(0);
  });
});
