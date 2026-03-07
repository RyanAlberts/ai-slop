import type { Signal } from './types';

/** Hedge phrases (research-backed); matched case-insensitively. */
const HEDGE_PHRASES = [
  "it's worth noting",
  "it's important to",
  'arguably',
  'to some extent',
  'in many ways',
  'it depends',
  'various factors',
  'dive in',
  'landscape',
  "it's worth mentioning",
];

/** Regex for "while ... may vary" (allows words in between). */
const WHILE_MAY_VARY = /\bwhile\s+\S+(\s+\S+)*\s+may\s+vary\b/i;

/** Listicle: "N ways to" (e.g. "5 ways to", "10 ways to"). */
const LISTICLE_WAYS_TO = /\d+\s+ways\s+to\b/i;
/** Listicle: "key takeaways". */
const LISTICLE_KEY_TAKEAWAYS = /\bkey\s+takeaways\b/i;

/** Vapid / generic openers (Field Guide to AI Slop). */
const VAPID_OPENERS = [
  /\bIn\s+today's\s+fast-paced\s+world\b/i,
  /\bAs\s+technology\s+continues\s+to\s+evolve\b/i,
  /\bAt\s+the\s+end\s+of\s+the\s+day\b/i,
  /\bIn\s+today's\b/i,
];

/** Unearned profundity / narrative-shift phrases (Field Guide). */
const UNEARNED_PROFUNDITY = [
  /\bSomething\s+shifted\b/i,
  /\bEverything\s+changed\b/i,
  /\bBut\s+here'?s\s+the\s+thing\b/i,
];

/** Mid-sentence question pattern: "But now?" "The solution?" (short question as its own sentence). */
const MID_SENTENCE_QUESTION = /\.[\s\n]+[A-Z][^.!?]*\?/;

/** Parallelism: "It's not X, it's Y" (Field Guide). */
const PARALLELISM_NOT_X_ITS_Y = /\bit'?s\s+not\s+[^.,;]+?,?\s+it'?s\s+/i;

/** Academic / consulting vocabulary (Field Guide — often in AI writing). */
const ACADEMIC_PHRASES = ['delve', 'unpack', 'ascertain', 'multifaceted'];

/** Generic openers (legacy; expanded above). */
const GENERIC_OPENERS = [/\bIn\s+today's\b/i];

/** Generic closers. */
const GENERIC_CLOSERS = [/\bIn\s+conclusion\b/i, /\bThank\s+you\s+for\s+reading\b/i];

/** Common list/lead emoji in professional-looking lists (Field Guide). */
const LIST_EMOJI = /[\u2705\u{1F4CA}\u{1F4A1}\u{1F3AF}\u{1F4C8}\u{1F4DD}\u2728]/u;

/** Sensational/emotional language (DoubleVerify AutoBait: "inject real emotion", "ultra-literal", front-load shocking points). */
const SENSATIONAL_WORDS = [
  'shocking', 'sensational', 'secret', 'revealed', 'exclusive', 'warning', 'alert', 'urgent',
  'devastating', 'terrifying', 'heartbreaking', 'mind-blowing', 'jaw-dropping', 'must see',
  "don't miss", 'you won\'t believe', 'what happened next', 'the truth about',
  'what they don\'t want you to know', 'stop scrolling', 'mid-scroll', 'stunning', 'outrageous',
];

/** Clickbait / ultra-literal headline-style phrases in body (AutoBait). */
const CLICKBAIT_PHRASES = [
  /\bhere'?s\s+what\s+happened\b/i,
  /\bthe\s+truth\s+is\b/i,
  /\byou\s+won'?t\s+believe\b/i,
  /\bwhat\s+happened\s+next\b/i,
  /\bthe\s+shocking\s+truth\b/i,
  /\bstop\s+(scrolling|what\s+you're\s+doing)\b/i,
  /\bwhat\s+they\s+don'?t\s+want\s+you\s+to\s+know\b/i,
];

/** Slideshow / made-for-advertising structure (AutoBait: "slideshows with attention-grabbing headlines"). */
const SLIDESHOW_PATTERNS = [
  /\b\d+\s+of\s+\d+\s*(slide|page|part)\b/i,
  /\bslide\s+\d+/i,
  /\bpage\s+\d+\s+of\s+\d+\b/i,
  /\b(next|previous)\s+slide\b/i,
  /\bclick\s+for\s+next\b/i,
];

/** Words per 100 for density normalization; e.g. 10+ per 100 → strength 1. */
const DENSITY_CAP_PER_100 = 10;
/** First N characters to check for front-loaded sensational (AutoBait). */
const FRONT_LOAD_CHARS = 400;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function countHedgeMatches(text: string): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const phrase of HEDGE_PHRASES) {
    const re = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const m = lower.match(re);
    if (m) count += m.length;
  }
  if (WHILE_MAY_VARY.test(text)) count += (text.match(WHILE_MAY_VARY) ?? []).length;
  return count;
}

/**
 * Hedge and phrase heuristics: hedge phrase density per 100 words,
 * listicle patterns (X ways to, key takeaways), generic openers/closers.
 * Returns Signal[] with category 'hedge' or 'quality'.
 */
export function getHedgeSignals(text: string): Signal[] {
  const signals: Signal[] = [];
  const wordCount = countWords(text);
  if (wordCount === 0) return [];

  // Hedge phrase density per 100 words
  const hedgeCount = countHedgeMatches(text);
  if (hedgeCount > 0) {
    const per100 = (hedgeCount / wordCount) * 100;
    const strength = Math.min(1, per100 / DENSITY_CAP_PER_100);
    signals.push({
      id: 'hedge-density',
      label: `Hedge phrase density: ${per100.toFixed(1)} per 100 words`,
      strength,
      snippet: hedgeCount === 1 ? undefined : `${hedgeCount} hedge phrases`,
      category: 'hedge',
    });
  }

  // Listicle: "X ways to"
  if (LISTICLE_WAYS_TO.test(text)) {
    const match = text.match(LISTICLE_WAYS_TO);
    signals.push({
      id: 'listicle-ways-to',
      label: `Listicle pattern: "${match![0]}"`,
      strength: 0.7,
      snippet: match![0],
      category: 'quality',
    });
  }

  // Listicle: "key takeaways"
  if (LISTICLE_KEY_TAKEAWAYS.test(text)) {
    const match = text.match(LISTICLE_KEY_TAKEAWAYS);
    signals.push({
      id: 'listicle-key-takeaways',
      label: 'Listicle pattern: key takeaways',
      strength: 0.6,
      snippet: match![0],
      category: 'quality',
    });
  }

  // Vapid openers (Field Guide)
  for (const re of VAPID_OPENERS) {
    if (re.test(text)) {
      const match = text.match(re);
      signals.push({
        id: 'vapid-opener',
        label: `Vapid opener: "${match![0].trim()}"`,
        strength: 0.55,
        snippet: match![0].trim(),
        category: 'quality',
      });
      break;
    }
  }

  // Unearned profundity (Field Guide)
  for (const re of UNEARNED_PROFUNDITY) {
    if (re.test(text)) {
      const match = text.match(re);
      signals.push({
        id: 'unearned-profundity',
        label: `Unearned profundity: "${match![0]}"`,
        strength: 0.5,
        snippet: match![0],
        category: 'quality',
      });
      break;
    }
  }

  // Mid-sentence question (Field Guide)
  if (MID_SENTENCE_QUESTION.test(text)) {
    const match = text.match(MID_SENTENCE_QUESTION);
    signals.push({
      id: 'mid-sentence-question',
      label: 'Mid-sentence question pattern',
      strength: 0.45,
      snippet: match ? match[0].trim().slice(0, 60) : undefined,
      category: 'quality',
    });
  }

  // "It's not X, it's Y" parallelism (Field Guide)
  if (PARALLELISM_NOT_X_ITS_Y.test(text)) {
    const match = text.match(PARALLELISM_NOT_X_ITS_Y);
    signals.push({
      id: 'parallelism-not-x-its-y',
      label: 'Parallelism: "It\'s not X, it\'s Y"',
      strength: 0.5,
      snippet: match ? match[0].trim().slice(0, 50) : undefined,
      category: 'quality',
    });
  }

  // Academic vocabulary density (Field Guide)
  const lower = text.toLowerCase();
  let academicCount = 0;
  for (const word of ACADEMIC_PHRASES) {
    const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const m = text.match(re);
    if (m) academicCount += m.length;
  }
  if (academicCount > 0) {
    const per100 = (academicCount / wordCount) * 100;
    const strength = Math.min(1, per100 * 2); // 0.5 per 100 → strength 1
    signals.push({
      id: 'academic-vocabulary',
      label: `Academic / consulting vocabulary (${academicCount} in text)`,
      strength,
      snippet: academicCount === 1 ? undefined : `${academicCount} instances`,
      category: 'hedge',
    });
  }

  // Emoji in lists (Field Guide — professional context)
  if (LIST_EMOJI.test(text)) {
    signals.push({
      id: 'list-emoji',
      label: 'Emoji in body (e.g. list bullets)',
      strength: 0.4,
      category: 'quality',
    });
  }

  // Sensational/emotional density (DoubleVerify AutoBait: "inject real emotion", "ultra-literal")
  let sensationalCount = 0;
  for (const word of SENSATIONAL_WORDS) {
    const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const m = text.match(re);
    if (m) sensationalCount += m.length;
  }
  if (sensationalCount > 0) {
    const per100 = (sensationalCount / wordCount) * 100;
    const strength = Math.min(1, per100 * 3); // ~0.33 per 100 → strength 1
    signals.push({
      id: 'sensational-language',
      label: `Sensational/emotional language (${sensationalCount} in text, ${per100.toFixed(1)} per 100 words)`,
      strength,
      snippet: sensationalCount === 1 ? undefined : `${sensationalCount} instances`,
      category: 'quality',
    });
  }

  // Front-loaded sensational (AutoBait: "front-load with most sensational or shocking points")
  const frontSlice = text.slice(0, FRONT_LOAD_CHARS);
  let frontSensCount = 0;
  for (const word of SENSATIONAL_WORDS) {
    const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const m = frontSlice.match(re);
    if (m) frontSensCount += m.length;
  }
  if (frontSensCount >= 2 && (sensationalCount === 0 || frontSensCount >= sensationalCount * 0.4)) {
    signals.push({
      id: 'front-loaded-sensational',
      label: 'Sensational language front-loaded (AutoBait-style)',
      strength: 0.6,
      snippet: `First ${FRONT_LOAD_CHARS} chars contain ${frontSensCount} sensational terms`,
      category: 'quality',
    });
  }

  // Clickbait / ultra-literal headline-style phrases (AutoBait)
  for (const re of CLICKBAIT_PHRASES) {
    if (re.test(text)) {
      const match = text.match(re);
      signals.push({
        id: 'clickbait-phrase',
        label: 'Clickbait / headline-style phrase in body',
        strength: 0.55,
        snippet: match ? match[0].trim().slice(0, 50) : undefined,
        category: 'quality',
      });
      break;
    }
  }

  // Slideshow / made-for-advertising structure (AutoBait)
  for (const re of SLIDESHOW_PATTERNS) {
    if (re.test(text)) {
      const match = text.match(re);
      signals.push({
        id: 'slideshow-structure',
        label: 'Slideshow / paginated list structure (made-for-advertising)',
        strength: 0.5,
        snippet: match ? match[0].trim().slice(0, 40) : undefined,
        category: 'quality',
      });
      break;
    }
  }

  // Generic opener "In today's" (legacy; may overlap with vapid)
  for (const re of GENERIC_OPENERS) {
    if (re.test(text)) {
      const match = text.match(re);
      const already = signals.some((s) => s.id === 'vapid-opener');
      if (!already) {
        signals.push({
          id: 'generic-opener',
          label: `Generic opener: "${match![0]}"`,
          strength: 0.5,
          snippet: match![0],
          category: 'quality',
        });
      }
      break;
    }
  }

  // Generic closers
  for (const re of GENERIC_CLOSERS) {
    if (re.test(text)) {
      const match = text.match(re);
      const label = re.source.includes('conclusion')
        ? 'Generic closer: "In conclusion"'
        : 'Generic closer: "Thank you for reading"';
      signals.push({
        id: 'generic-closer',
        label,
        strength: 0.5,
        snippet: match![0],
        category: 'quality',
      });
      break;
    }
  }

  return signals;
}
