import Link from 'next/link';

export interface EgregiousEntry {
  id: string;
  url: string;
  title?: string;
  score: number;
  contentMeta?: {
    contentType?: string;
    domain?: string;
    [key: string]: unknown;
  };
}

interface EgregiousCardProps {
  entry: EgregiousEntry | null;
}

/** Score is 0–1 from API; display as 0–100. */
function scoreDisplay(score: number): string {
  const pct = Math.round(score * 100);
  return `${pct}`;
}

export default function EgregiousCard({ entry }: EgregiousCardProps) {
  if (!entry) return null;

  const label = entry.title || entry.url;
  const contentType = entry.contentMeta?.contentType ?? 'page';

  return (
    <section className="egregious-card" aria-labelledby="egregious-title">
      <h2 id="egregious-title" className="egregious-card__title">
        Worst offender
      </h2>
      <div className="egregious-card__content">
        <div className="egregious-card__meta">
          <span className="egregious-card__score" title="Slop score 0–100">
            {scoreDisplay(entry.score)}
          </span>
          <span className="egregious-card__type">{contentType}</span>
        </div>
        <p className="egregious-card__label">{label}</p>
        <Link
          href={`/analysis?url=${encodeURIComponent(entry.url)}`}
          className="egregious-card__link"
        >
          View breakdown
        </Link>
      </div>
    </section>
  );
}
