'use client';

import type { AnalyzeResult } from 'ai-slop-detector';

interface ContentDisplayProps {
  result: AnalyzeResult;
  url: string;
}

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function titleFromResult(result: AnalyzeResult, url: string): string {
  const domain = domainFromUrl(url);
  if (result.contentMeta?.domain) {
    try {
      const path = new URL(url).pathname;
      if (path && path !== '/') {
        const last = path.split('/').filter(Boolean).pop();
        if (last) return decodeURIComponent(last).replace(/-/g, ' ');
      }
    } catch {
      // ignore
    }
  }
  return domain;
}

export default function ContentDisplay({ result, url }: ContentDisplayProps) {
  const title = titleFromResult(result, url);
  const byline = domainFromUrl(url);
  const body =
    (result.details && typeof result.details === 'object' && 'mainText' in result.details &&
      typeof (result.details as { mainText?: string }).mainText === 'string')
      ? (result.details as { mainText: string }).mainText
      : null;

  return (
    <article className="content-display" aria-label="Article content">
      <h1 className="content-display__title">{title}</h1>
      <p className="content-display__byline">{byline}</p>
      <div className="content-display__body">
        {body ? (
          <p className="content-display__text">{body}</p>
        ) : (
          <p className="content-display__placeholder">
            Content from {url}
          </p>
        )}
      </div>
    </article>
  );
}
