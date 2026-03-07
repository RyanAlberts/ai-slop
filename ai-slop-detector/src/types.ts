export type ContentType = 'article' | 'blog' | 'linkedin' | 'news' | 'generic';

export type SourceTier = 'unknown' | 'reputable' | 'suspicious';

export type SignalCategory = 'punctuation' | 'structure' | 'hedge' | 'metadata' | 'quality';

export interface Signal {
  id: string;
  label: string;
  strength: number;
  snippet?: string;
  category: SignalCategory;
}

export interface ContentMeta {
  contentType: ContentType;
  domain: string;
  sourceTier?: SourceTier;
  authorPresent?: boolean;
  datePresent?: boolean;
  wordCount?: number;
}

/** Partial metadata from HTML only (contentType/domain come from URL elsewhere). */
export type SchemaType = 'Article' | 'NewsArticle' | 'BlogPosting';

export interface PageMetaResult {
  authorPresent: boolean;
  datePresent: boolean;
  wordCount: number;
  metaDescription?: string;
  schemaType?: SchemaType;
}

/**
 * Statistical confidence in the score (0–1). Higher = more evidence; low confidence
 * shrinks the score toward 0.5 to reduce false positives and false negatives (F1-balanced).
 */
export interface AnalyzeResult {
  /** F1-balanced score 0–1 (shrunk toward 0.5 when confidence is low). */
  score: number;
  /** Unadjusted mean of signal strengths; present when confidence is computed. */
  rawScore?: number;
  /** Confidence in the prediction (0–1) from heuristics and metadata. */
  confidence?: number;
  signals: Signal[];
  contentMeta?: ContentMeta;
  details?: unknown;
}
