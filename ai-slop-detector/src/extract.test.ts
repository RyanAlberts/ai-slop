import { describe, it, expect } from 'vitest';
import { extractMainText } from './extract';

describe('extractMainText', () => {
  it('returns main text from a simple HTML string (body with paragraphs)', () => {
    const html = `
      <!DOCTYPE html>
      <html><body>
        <p>First paragraph here.</p>
        <p>Second paragraph there.</p>
      </body></html>
    `;
    const result = extractMainText(html);
    expect(result).toContain('First paragraph here.');
    expect(result).toContain('Second paragraph there.');
  });

  it('invalid or very short HTML returns empty or safe string (no throw)', () => {
    expect(() => extractMainText('')).not.toThrow();
    expect(extractMainText('')).toBe('');
    expect(() => extractMainText('x')).not.toThrow();
    const safe = extractMainText('x');
    expect(typeof safe).toBe('string');
    expect(() => extractMainText('<<<')).not.toThrow();
    expect(typeof extractMainText('<<<')).toBe('string');
  });

  it('long HTML is capped at 50k chars to avoid hangs', () => {
    const longContent = 'x'.repeat(60_000);
    const html = `<!DOCTYPE html><html><body><p>${longContent}</p></body></html>`;
    const result = extractMainText(html);
    expect(result.length).toBeLessThanOrEqual(50_000);
    expect(result.length).toBeGreaterThan(0);
  });
});
