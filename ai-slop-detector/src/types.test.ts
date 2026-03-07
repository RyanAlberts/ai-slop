import { describe, it, expect } from 'vitest';
import type {
  ContentType,
  SourceTier,
  Signal,
  ContentMeta,
  AnalyzeResult,
} from './types';

describe('types', () => {
  it('allows valid ContentType values', () => {
    const types: ContentType[] = ['article', 'blog', 'linkedin', 'news', 'generic'];
    expect(types).toHaveLength(5);
    expect(types).toContain('article');
    expect(types).toContain('generic');
  });

  it('allows valid SourceTier values', () => {
    const tiers: SourceTier[] = ['unknown', 'reputable', 'suspicious'];
    expect(tiers).toHaveLength(3);
  });

  it('allows constructing a valid Signal with required and optional fields', () => {
    const signal: Signal = {
      id: 's1',
      label: 'Excessive ellipsis',
      strength: 0.8,
      category: 'punctuation',
    };
    expect(signal.id).toBe('s1');
    expect(signal.label).toBe('Excessive ellipsis');
    expect(signal.strength).toBe(0.8);
    expect(signal.category).toBe('punctuation');

    const withSnippet: Signal = {
      ...signal,
      snippet: '... and then ...',
    };
    expect(withSnippet.snippet).toBe('... and then ...');
  });

  it('allows all Signal categories', () => {
    const categories: Signal['category'][] = [
      'punctuation',
      'structure',
      'hedge',
      'metadata',
      'quality',
    ];
    expect(categories).toHaveLength(5);
  });

  it('allows constructing valid ContentMeta with optional fields', () => {
    const meta: ContentMeta = {
      contentType: 'blog',
      domain: 'example.com',
    };
    expect(meta.contentType).toBe('blog');
    expect(meta.domain).toBe('example.com');

    const full: ContentMeta = {
      contentType: 'article',
      domain: 'news.org',
      sourceTier: 'reputable',
      authorPresent: true,
      datePresent: true,
      wordCount: 1200,
    };
    expect(full.sourceTier).toBe('reputable');
    expect(full.authorPresent).toBe(true);
    expect(full.wordCount).toBe(1200);
  });

  it('allows constructing valid AnalyzeResult', () => {
    const result: AnalyzeResult = {
      score: 0.42,
      signals: [
        {
          id: 's1',
          label: 'Hedging language',
          strength: 0.6,
          category: 'hedge',
        },
      ],
    };
    expect(result.score).toBe(0.42);
    expect(result.signals).toHaveLength(1);
    expect(result.signals[0].category).toBe('hedge');

    const withMeta: AnalyzeResult = {
      ...result,
      contentMeta: {
        contentType: 'linkedin',
        domain: 'linkedin.com',
        sourceTier: 'unknown',
        authorPresent: true,
        datePresent: false,
        wordCount: 500,
      },
      details: { rawScores: {} },
    };
    expect(withMeta.contentMeta?.contentType).toBe('linkedin');
    expect(withMeta.details).toEqual({ rawScores: {} });
  });
});
