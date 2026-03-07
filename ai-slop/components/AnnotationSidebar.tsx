'use client';

import Link from 'next/link';
import type { AnalyzeResult } from 'ai-slop-detector';

interface AnnotationSidebarProps {
  result: AnalyzeResult;
  url: string;
}

function truncateUrl(url: string, maxLen: number = 48): string {
  if (url.length <= maxLen) return url;
  try {
    const u = new URL(url);
    const path = u.pathname + u.search;
    const host = u.hostname;
    if (host.length + 5 >= maxLen) return host + '…';
    if (host.length + path.length <= maxLen) return host + path;
    return host + path.slice(0, maxLen - host.length - 1) + '…';
  } catch {
    return url.slice(0, maxLen - 1) + '…';
  }
}

function scoreDisplay(score: number): string {
  return String(Math.round(score * 100));
}

function explanationForSignal(signal: { label: string; category: string; snippet?: string }): string {
  const cat = signal.category;
  if (signal.snippet) {
    return `"${signal.snippet}" contributed to this signal.`;
  }
  if (cat === 'hedge' || cat === 'quality') {
    return `This phrase or pattern is often associated with AI-generated or low-effort content.`;
  }
  if (cat === 'punctuation' || cat === 'structure') {
    return `Style or structure of the text matches common slop patterns.`;
  }
  return `This signal was detected in the content.`;
}

export default function AnnotationSidebar({ result, url }: AnnotationSidebarProps) {
  const score = result.score;
  const signals = [...(result.signals ?? [])].sort((a, b) => b.strength - a.strength);
  const contentType = result.contentMeta?.contentType ?? 'page';
  const domain = result.contentMeta?.domain ?? (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  })();

  return (
    <aside className="annotation-sidebar" aria-label="Analysis annotations">
      <header className="annotation-sidebar__header">
        <Link href="/" className="annotation-sidebar__back">
          ← Dashboard
        </Link>
        <p className="annotation-sidebar__url" title={url}>
          {truncateUrl(url)}
        </p>
        <div className="annotation-sidebar__meta">
          <span className="annotation-sidebar__score" title="F1-balanced slop score 0–100 (adjusted by confidence)">
            {scoreDisplay(score)}
          </span>
          {typeof result.confidence === 'number' && (
            <span className="annotation-sidebar__confidence" title="Score is adjusted toward 50 when low to reduce false positives and false negatives">
              Confidence: {Math.round(result.confidence * 100)}%
            </span>
          )}
          <span className="annotation-sidebar__type">
            {contentType}
            {domain ? ` · ${domain}` : ''}
          </span>
        </div>
      </header>
      <div className="annotation-sidebar__list">
        {signals.map((signal) => (
          <div key={signal.id} className="annotation-sidebar__card">
            <h3 className="annotation-sidebar__card-label">{signal.label}</h3>
            <p className="annotation-sidebar__card-explanation">
              {explanationForSignal(signal)}
            </p>
            {signal.snippet && (
              <blockquote className="annotation-sidebar__card-snippet">
                {signal.snippet}
              </blockquote>
            )}
          </div>
        ))}
      </div>
    </aside>
  );
}
