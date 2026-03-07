import { describe, it, expect } from 'vitest';
import { getStyleSignals } from './signals-style';
import type { Signal, SignalCategory } from './types';

describe('getStyleSignals', () => {
  it('returns Signal[] with only punctuation or structure categories', () => {
    const text = 'One word. Two words. Three words here.';
    const signals = getStyleSignals(text);
    expect(Array.isArray(signals)).toBe(true);
    const allowed: SignalCategory[] = ['punctuation', 'structure'];
    for (const s of signals) {
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('label');
      expect(s).toHaveProperty('strength');
      expect(s).toHaveProperty('category');
      expect(typeof s.id).toBe('string');
      expect(typeof s.label).toBe('string');
      expect(typeof s.strength).toBe('number');
      expect(s.strength).toBeGreaterThanOrEqual(0);
      expect(s.strength).toBeLessThanOrEqual(1);
      expect(allowed).toContain(s.category);
    }
  });

  it('em dash (—) count per 100 words produces punctuation signal', () => {
    // ~50 words with 5 em dashes = 10 per 100 words (high density)
    const words = Array(50).fill('word').join(' ');
    const text = words.replace(/word word word word word/, 'word — word — word — word — word —');
    const signals = getStyleSignals(text);
    const emDashSignal = signals.find(
      (s) => s.category === 'punctuation' && (s.id.includes('em-dash') || s.label.toLowerCase().includes('em dash'))
    );
    expect(emDashSignal).toBeDefined();
    expect(emDashSignal!.strength).toBeGreaterThan(0);
  });

  it('en dash (–) count per 100 words produces punctuation signal', () => {
    const words = Array(50).fill('word').join(' ');
    const text = words.replace(/word word word word word/, 'word – word – word – word – word –');
    const signals = getStyleSignals(text);
    const enDashSignal = signals.find(
      (s) => s.category === 'punctuation' && (s.id.includes('en-dash') || s.label.toLowerCase().includes('en dash'))
    );
    expect(enDashSignal).toBeDefined();
    expect(enDashSignal!.strength).toBeGreaterThan(0);
  });

  it('semicolon count produces punctuation signal', () => {
    const text = 'First clause; second clause. Another; and another; and more.';
    const signals = getStyleSignals(text);
    const semicolonSignal = signals.find(
      (s) =>
        s.category === 'punctuation' &&
        (s.id.includes('semicolon') || s.label.toLowerCase().includes('semicolon'))
    );
    expect(semicolonSignal).toBeDefined();
    expect(semicolonSignal!.strength).toBeGreaterThan(0);
  });

  it('sentence length variance (burstiness proxy) produces structure signal', () => {
    // Very uniform lengths → low variance → AI-like rhythm
    const uniform =
      'One. Two. Three. Four. Five. Six. Seven. Eight. Nine. Ten. Eleven. Twelve.';
    const signals = getStyleSignals(uniform);
    const varianceSignal = signals.find(
      (s) =>
        s.category === 'structure' &&
        (s.id.includes('variance') ||
          s.id.includes('burst') ||
          s.label.toLowerCase().includes('sentence length') ||
          s.label.toLowerCase().includes('variance'))
    );
    expect(varianceSignal).toBeDefined();
  });

  it('repetitive sentence starts (same first 2–3 words) produces structure signal', () => {
    const text =
      'The cat sat. The dog ran. The bird flew. The fish swam. The horse galloped.';
    const signals = getStyleSignals(text);
    const repetitiveSignal = signals.find(
      (s) =>
        s.category === 'structure' &&
        (s.id.includes('repetitive') ||
          s.id.includes('start') ||
          s.label.toLowerCase().includes('repetitive') ||
          s.label.toLowerCase().includes('sentence start'))
    );
    expect(repetitiveSignal).toBeDefined();
    expect(repetitiveSignal!.strength).toBeGreaterThan(0);
  });

  it('empty or short text returns empty or low-strength signals without throwing', () => {
    expect(() => getStyleSignals('')).not.toThrow();
    expect(getStyleSignals('')).toEqual([]);
    expect(() => getStyleSignals('Hi.')).not.toThrow();
    const short = getStyleSignals('Hi.');
    expect(Array.isArray(short)).toBe(true);
    short.forEach((s: Signal) => {
      expect(s.strength).toBeGreaterThanOrEqual(0);
      expect(s.strength).toBeLessThanOrEqual(1);
    });
  });
});
