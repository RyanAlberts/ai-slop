'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ContentDisplay from '@/components/ContentDisplay';
import AnnotationSidebar from '@/components/AnnotationSidebar';
import type { AnalyzeResult } from 'ai-slop-detector';

interface StoreEntry {
  id: string;
  url: string;
  title?: string;
  score: number;
  contentMeta?: object;
  analyzedAt: string;
  result: AnalyzeResult;
}

interface RecentApiResponse {
  recent: StoreEntry[];
  egregious: StoreEntry | null;
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    u.hash = '';
    return u.toString();
  } catch {
    return url;
  }
}

function AnalysisContent() {
  const searchParams = useSearchParams();
  const urlParam = searchParams.get('url');
  const idParam = searchParams.get('id');

  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!urlParam && !idParam) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      const recentRes = await fetch('/api/recent');
      const recentJson: RecentApiResponse = await recentRes.json();
      const recent: StoreEntry[] = Array.isArray(recentJson.recent) ? recentJson.recent : [];

      let entry: StoreEntry | undefined;

      if (idParam) {
        entry = recent.find((e) => e.id === idParam);
      } else if (urlParam) {
        const decoded = decodeURIComponent(urlParam);
        const normalized = normalizeUrl(decoded);
        entry = recent.find((e) => normalizeUrl(e.url) === normalized || e.url === decoded);
      }

      if (cancelled) return;

      if (entry?.result) {
        setResult(entry.result);
        setDisplayUrl(entry.url);
        setLoading(false);
        return;
      }

      if (urlParam) {
        const decoded = decodeURIComponent(urlParam);
        const analyzeRes = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: decoded }),
        });
        if (cancelled) return;
        if (analyzeRes.ok) {
          const data = await analyzeRes.json();
          setResult({
            score: data.score,
            rawScore: data.rawScore,
            confidence: data.confidence,
            signals: data.signals ?? [],
            contentMeta: data.contentMeta ?? undefined,
            details: data.details ?? undefined,
          });
          setDisplayUrl(decoded);
        } else {
          setNotFound(true);
        }
      } else {
        setNotFound(true);
      }

      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [urlParam, idParam]);

  if (loading) {
    return (
      <main className="analysis-page">
        <p className="analysis-page__loading" aria-live="polite">
          Loading…
        </p>
      </main>
    );
  }

  if (notFound || !result || !displayUrl) {
    return (
      <main className="analysis-page">
        <div className="analysis-page__not-found">
          <h1 className="analysis-page__not-found-title">Not found</h1>
          <p className="analysis-page__not-found-text">
            We couldn’t find an analysis for that URL or ID. Run an analysis from the dashboard first, or open a link from the recent list.
          </p>
          <Link href="/" className="analysis-page__not-found-link">
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="analysis-page">
      <div className="analysis-page__layout">
        <div className="analysis-page__content">
          <ContentDisplay result={result} url={displayUrl} />
        </div>
        <div className="analysis-page__sidebar">
          <AnnotationSidebar result={result} url={displayUrl} />
        </div>
      </div>
    </main>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense
      fallback={
        <main className="analysis-page">
          <p className="analysis-page__loading" aria-live="polite">
            Loading…
          </p>
        </main>
      }
    >
      <AnalysisContent />
    </Suspense>
  );
}
