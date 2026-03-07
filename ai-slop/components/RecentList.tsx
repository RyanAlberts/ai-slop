import Link from 'next/link';

export interface RecentEntry {
  id: string;
  url: string;
  title?: string;
  score: number;
  contentMeta?: { contentType?: string; [key: string]: unknown };
}

interface RecentListProps {
  entries: RecentEntry[];
}

function scoreDisplay(score: number): string {
  return String(Math.round(score * 100));
}

export default function RecentList({ entries }: RecentListProps) {
  if (entries.length === 0) {
    return (
      <section className="recent-list" aria-label="Recent analyses">
        <h2 className="recent-list__title">Recent</h2>
        <p className="recent-list__empty">No analyses yet. Enter a URL above.</p>
      </section>
    );
  }

  return (
    <section className="recent-list" aria-label="Recent analyses">
      <h2 className="recent-list__title">Recent</h2>
      <ul className="recent-list__list">
        {entries.map((entry) => (
          <li key={entry.id} className="recent-list__item">
            <Link
              href={`/analysis?url=${encodeURIComponent(entry.url)}`}
              className="recent-list__link"
            >
              <span className="recent-list__label">
                {entry.title || entry.url}
              </span>
              <span className="recent-list__score" title="Slop score 0–100">
                {scoreDisplay(entry.score)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
