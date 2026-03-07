import { describe, it, expect } from 'vitest';
import { getHedgeSignals } from './signals-hedge';
import type { Signal, SignalCategory } from './types';

describe('getHedgeSignals', () => {
  it('returns Signal[] with only hedge or quality categories', () => {
    const text =
      "It's worth noting that in many ways, arguably, various factors apply. In conclusion, thank you for reading.";
    const signals = getHedgeSignals(text);
    expect(Array.isArray(signals)).toBe(true);
    const allowed: SignalCategory[] = ['hedge', 'quality'];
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

  it('hedge phrase list matched with density per 100 words produces hedge signal', () => {
    // ~100 words, include several hedge phrases: "it's worth noting", "arguably", "in many ways"
    const padding = Array(90).fill('word').join(' ');
    const text = `It's worth noting that arguably in many ways things work. ${padding}`;
    const signals = getHedgeSignals(text);
    const hedgeSignal = signals.find((s) => s.category === 'hedge');
    expect(hedgeSignal).toBeDefined();
    expect(hedgeSignal!.strength).toBeGreaterThan(0);
    // Density should be reflected (e.g. in label or snippet)
    expect(hedgeSignal!.label.toLowerCase()).toMatch(/hedge|phrase|density/);
  });

  it('matches hedge phrases: it\'s important to, to some extent, it depends, various factors', () => {
    const text =
      "It's important to consider this. To some extent it depends. Various factors affect the outcome. " +
      Array(80).fill('word').join(' ');
    const signals = getHedgeSignals(text);
    const hedgeSignal = signals.find((s) => s.category === 'hedge');
    expect(hedgeSignal).toBeDefined();
    expect(hedgeSignal!.strength).toBeGreaterThan(0);
  });

  it('matches hedge phrases: dive in, landscape, it\'s worth mentioning', () => {
    const text =
      "Let's dive in. The landscape is complex. It's worth mentioning that. " +
      Array(85).fill('word').join(' ');
    const signals = getHedgeSignals(text);
    const hedgeSignal = signals.find((s) => s.category === 'hedge');
    expect(hedgeSignal).toBeDefined();
    expect(hedgeSignal!.strength).toBeGreaterThan(0);
  });

  it('listicle pattern "X ways to" produces quality signal', () => {
    const text = '5 ways to improve your workflow. ' + Array(95).fill('word').join(' ');
    const signals = getHedgeSignals(text);
    const listicleSignal = signals.find(
      (s) =>
        s.category === 'quality' &&
        (s.id.includes('listicle') ||
          s.label.toLowerCase().includes('ways to') ||
          s.label.toLowerCase().includes('listicle'))
    );
    expect(listicleSignal).toBeDefined();
    expect(listicleSignal!.strength).toBeGreaterThan(0);
  });

  it('listicle pattern "key takeaways" produces quality signal', () => {
    const text = 'Key takeaways from this article. ' + Array(95).fill('word').join(' ');
    const signals = getHedgeSignals(text);
    const listicleSignal = signals.find(
      (s) =>
        s.category === 'quality' &&
        (s.id.includes('takeaway') ||
          s.label.toLowerCase().includes('key takeaways') ||
          s.label.toLowerCase().includes('takeaway'))
    );
    expect(listicleSignal).toBeDefined();
    expect(listicleSignal!.strength).toBeGreaterThan(0);
  });

  it('generic opener "In today\'s" produces quality signal', () => {
    const text = "In today's fast-paced world we see change. " + Array(95).fill('word').join(' ');
    const signals = getHedgeSignals(text);
    const openerSignal = signals.find(
      (s) =>
        s.category === 'quality' &&
        (s.id.includes('opener') ||
          s.id.includes('opening') ||
          s.label.toLowerCase().includes("today's") ||
          s.label.toLowerCase().includes('generic'))
    );
    expect(openerSignal).toBeDefined();
    expect(openerSignal!.strength).toBeGreaterThan(0);
  });

  it('generic closer "In conclusion" produces quality signal', () => {
    const text = Array(95).fill('word').join(' ') + ' In conclusion, we must act.';
    const signals = getHedgeSignals(text);
    const closerSignal = signals.find(
      (s) =>
        s.category === 'quality' &&
        (s.id.includes('closer') ||
          s.id.includes('closing') ||
          s.label.toLowerCase().includes('conclusion') ||
          s.label.toLowerCase().includes('generic'))
    );
    expect(closerSignal).toBeDefined();
    expect(closerSignal!.strength).toBeGreaterThan(0);
  });

  it('generic closer "Thank you for reading" produces quality signal', () => {
    const text = Array(95).fill('word').join(' ') + ' Thank you for reading.';
    const signals = getHedgeSignals(text);
    const closerSignal = signals.find(
      (s) =>
        s.category === 'quality' &&
        (s.id.includes('closer') ||
          s.id.includes('closing') ||
          s.label.toLowerCase().includes('thank you') ||
          s.label.toLowerCase().includes('reading'))
    );
    expect(closerSignal).toBeDefined();
    expect(closerSignal!.strength).toBeGreaterThan(0);
  });

  it('empty or short text without phrases returns empty or safe signals without throwing', () => {
    expect(() => getHedgeSignals('')).not.toThrow();
    expect(getHedgeSignals('')).toEqual([]);
    expect(() => getHedgeSignals('Hi there.')).not.toThrow();
    const short = getHedgeSignals('Hi there.');
    expect(Array.isArray(short)).toBe(true);
    short.forEach((s: Signal) => {
      expect(s.strength).toBeGreaterThanOrEqual(0);
      expect(s.strength).toBeLessThanOrEqual(1);
      expect(['hedge', 'quality']).toContain(s.category);
    });
  });
});
