import type { Signal } from './types';

const EM_DASH = '\u2014'; // —
const EN_DASH = '\u2013'; // –

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function per100ToStrength(per100: number, scale: number): number {
  return Math.min(1, Math.max(0, per100 / scale));
}

/**
 * Split text into sentence fragments (on . ! ?), trimmed and non-empty.
 */
function getSentences(text: string): string[] {
  return text
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function stddev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, x) => acc + (x - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Style and punctuation signals: em/en dash density, semicolons,
 * sentence length variance (burstiness proxy), repetitive sentence starts.
 */
export function getStyleSignals(text: string): Signal[] {
  const signals: Signal[] = [];
  const wordCount = countWords(text);
  if (wordCount === 0) return [];

  // Em dash (—) per 100 words → punctuation
  const emDashCount = (text.match(new RegExp(EM_DASH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  const emDashPer100 = wordCount > 0 ? (emDashCount / wordCount) * 100 : 0;
  const emDashStrength = per100ToStrength(emDashPer100, 10);
  if (emDashStrength > 0) {
    signals.push({
      id: 'style-em-dash',
      label: `High em dash use (${emDashPer100.toFixed(1)} per 100 words)`,
      strength: emDashStrength,
      category: 'punctuation',
    });
  }

  // En dash (–) per 100 words → punctuation
  const enDashCount = (text.match(new RegExp(EN_DASH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  const enDashPer100 = wordCount > 0 ? (enDashCount / wordCount) * 100 : 0;
  const enDashStrength = per100ToStrength(enDashPer100, 10);
  if (enDashStrength > 0) {
    signals.push({
      id: 'style-en-dash',
      label: `High en dash use (${enDashPer100.toFixed(1)} per 100 words)`,
      strength: enDashStrength,
      category: 'punctuation',
    });
  }

  // Semicolon count → punctuation (strength by count per 100 words)
  const semicolonCount = (text.match(/;/g) || []).length;
  const semicolonPer100 = wordCount > 0 ? (semicolonCount / wordCount) * 100 : 0;
  const semicolonStrength = per100ToStrength(semicolonPer100, 5);
  if (semicolonStrength > 0) {
    signals.push({
      id: 'style-semicolon',
      label: `Semicolon use (${semicolonCount} total, ${semicolonPer100.toFixed(1)} per 100 words)`,
      strength: semicolonStrength,
      category: 'punctuation',
    });
  }

  // Sentence length variance (burstiness proxy) → structure
  const sentences = getSentences(text);
  if (sentences.length >= 3) {
    const lengths = sentences.map((s) => s.split(/\s+/).filter(Boolean).length);
    const sd = stddev(lengths);
    // Low variance = uniform "AI" rhythm → high strength. Scale so stddev 0 → 1, stddev >= 5 → 0
    const varianceStrength = Math.max(0, 1 - Math.min(1, sd / 5));
    signals.push({
      id: 'style-sentence-length-variance',
      label: `Sentence length variance (burstiness proxy): ${sd.toFixed(1)} stddev`,
      strength: varianceStrength,
      category: 'structure',
    });
  }

  // Repetitive sentence starts (same first 1, 2, or 3 words) → structure
  if (sentences.length >= 2) {
    const countByStart: Record<string, number> = {};
    const sentenceStarts: { one: string; two: string; three: string }[] = [];
    for (const sent of sentences) {
      const words = sent.split(/\s+/).filter(Boolean).map((w) => w.toLowerCase());
      const one = words.slice(0, 1).join(' ');
      const two = words.slice(0, 2).join(' ');
      const three = words.slice(0, 3).join(' ');
      sentenceStarts.push({ one, two, three });
      for (const key of [one, two, three].filter(Boolean)) {
        countByStart[key] = (countByStart[key] || 0) + 1;
      }
    }
    let repetitiveCount = 0;
    for (const { one, two, three } of sentenceStarts) {
      if ((one && countByStart[one] >= 2) || (two && countByStart[two] >= 2) || (three && countByStart[three] >= 2)) {
        repetitiveCount += 1;
      }
    }
    const repetitiveRatio = repetitiveCount / sentences.length;
    const repetitiveStrength = Math.min(1, Math.max(0, repetitiveRatio));
    if (repetitiveStrength > 0) {
      signals.push({
        id: 'style-repetitive-sentence-starts',
        label: 'Repetitive sentence starts (same first 2–3 words)',
        strength: repetitiveStrength,
        category: 'structure',
      });
    }
  }

  return signals;
}
