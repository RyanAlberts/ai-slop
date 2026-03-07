import { fetchUrlWithRetry } from './fetch';
import { extractMainText } from './extract';
import { getUrlMeta, inferContentType } from './url-meta';
import { extractPageMeta } from './page-meta';
import { getStyleSignals } from './signals-style';
import { getHedgeSignals } from './signals-hedge';
import type { AnalyzeResult, ContentMeta, Signal } from './types';

const MAX_TEXT_LENGTH = 50_000;

/** Minimum word count for full text-based confidence; below this we penalize. */
const MIN_WORDS_FOR_CONFIDENCE = 150;
/** Signal count at which we treat evidence as "saturated" for confidence. */
const SIGNAL_COUNT_SATURATION = 6;

export interface AnalyzeOptions {
  /** Pre-fetched HTML; if provided, fetch is skipped. */
  html?: string;
  /** Pre-extracted main text (e.g. from extension content script); if provided, fetch and extraction are skipped. */
  text?: string;
}

function mergeSignals(style: Signal[], hedge: Signal[]): Signal[] {
  return [...style, ...hedge];
}

/** Raw slop score: mean of signal strengths (0–1). No confidence adjustment. */
function aggregateScore(signals: Signal[]): number {
  if (signals.length === 0) return 0;
  const sum = signals.reduce((a, s) => a + s.strength, 0);
  return Math.min(1, Math.max(0, sum / signals.length));
}

/**
 * Confidence in the prediction (0–1) from heuristics and metadata.
 * Used to shrink score toward 0.5 when low (F1-balanced: fewer false positives/negatives).
 */
function computeConfidence(
  signals: Signal[],
  wordCount: number,
  contentMeta: ContentMeta
): number {
  // Evidence strength: more signals with higher mean strength → higher confidence
  const n = signals.length;
  const meanStrength = n > 0
    ? signals.reduce((a, s) => a + s.strength, 0) / n
    : 0;
  const evidenceWeight = Math.min(1, n / SIGNAL_COUNT_SATURATION) * Math.min(1, meanStrength * 1.2);
  // When there are no signals, we have no evidence either way — use a small base from text
  const signalFactor = n > 0 ? 0.5 + 0.5 * evidenceWeight : 0.2;

  // Text sufficiency: too little text → low confidence
  const textSufficiency = Math.min(1, wordCount / MIN_WORDS_FOR_CONFIDENCE);

  // Metadata: missing author/date often correlates with low-quality/slop; presence can reduce confidence in a high slop score
  let metaFactor = 1;
  if (contentMeta.authorPresent || contentMeta.datePresent) {
    metaFactor = 0.9; // slight discount when human-style metadata present
  }

  const confidence = Math.min(1, Math.max(0, (signalFactor * 0.55 + textSufficiency * 0.45) * metaFactor));
  return Math.round(confidence * 100) / 100;
}

/**
 * F1-balanced score: shrink raw score toward 0.5 when confidence is low to minimize
 * false positives and false negatives while maximizing true positives and true negatives.
 */
function adjustScoreForF1(rawScore: number, confidence: number): number {
  const adjusted = rawScore * confidence + 0.5 * (1 - confidence);
  return Math.round(adjusted * 1000) / 1000;
}

/**
 * Analyze a URL (or pre-provided HTML) for AI slop signals.
 * Returns AnalyzeResult with score 0–1, signals, and contentMeta.
 * On error, returns result with score 0 and an error signal.
 */
function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function analyze(
  url: string,
  options?: AnalyzeOptions
): Promise<AnalyzeResult> {
  try {
    if (!isValidHttpUrl(url)) {
      return {
        score: 0,
        confidence: 0,
        signals: [
          { id: 'error', label: 'Invalid URL: use http or https', strength: 1, category: 'metadata' },
        ],
        details: { error: 'Invalid URL scheme' },
      };
    }
    let text: string;
    let htmlForMeta: string;
    let rawLength: number;
    if (options?.text !== undefined && options.text.length > 0) {
      rawLength = options.text.length;
      text = options.text.slice(0, MAX_TEXT_LENGTH);
      htmlForMeta = options?.html ?? '';
    } else {
      const html = options?.html ?? (await fetchUrlWithRetry(url));
      htmlForMeta = html;
      const rawText = extractMainText(html, url);
      rawLength = rawText.length;
      text = rawText.slice(0, MAX_TEXT_LENGTH);
    }
    const details: Record<string, unknown> = {};
    if (rawLength > MAX_TEXT_LENGTH) {
      details.textTruncated = true;
      details.originalLength = rawLength;
    }
    if (text.length < 50) {
      details.shortText = true;
      details.wordCount = text.trim().split(/\s+/).filter(Boolean).length;
    }

    const urlMeta = getUrlMeta(url);
    const contentType = inferContentType(url);
    const pageMeta = extractPageMeta(htmlForMeta, text);

    const contentMeta: ContentMeta = {
      contentType,
      domain: urlMeta.domain,
      authorPresent: pageMeta.authorPresent,
      datePresent: pageMeta.datePresent,
      wordCount: pageMeta.wordCount || (text.trim().split(/\s+/).filter(Boolean).length),
    };

    const styleSignals = getStyleSignals(text);
    const hedgeSignals = getHedgeSignals(text);
    const signals = mergeSignals(styleSignals, hedgeSignals);
    const rawScore = aggregateScore(signals);
    const wordCount = contentMeta.wordCount ?? text.trim().split(/\s+/).filter(Boolean).length;
    const confidence = computeConfidence(signals, wordCount, contentMeta);
    // Only apply F1 pull toward 0.5 when we have at least one signal (some evidence).
    // Zero signals = no evidence of slop → show rawScore 0, not a "borderline" 45.
    const score =
      signals.length > 0
        ? adjustScoreForF1(rawScore, confidence)
        : rawScore;

    (details as Record<string, unknown>).rawScore = rawScore;

    return {
      score,
      rawScore,
      confidence,
      signals,
      contentMeta,
      details: Object.keys(details).length > 0 ? details : undefined,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Analysis failed';
    return {
      score: 0,
      confidence: 0,
      signals: [
        {
          id: 'error',
          label: message,
          strength: 1,
          category: 'metadata',
        },
      ],
      details: { error: message },
    };
  }
}
