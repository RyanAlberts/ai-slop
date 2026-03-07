'use client';

import { useEffect, useState } from 'react';
import UrlForm from '@/components/UrlForm';
import EgregiousCard from '@/components/EgregiousCard';
import type { EgregiousEntry } from '@/components/EgregiousCard';
import RecentList from '@/components/RecentList';
import type { RecentEntry } from '@/components/RecentList';

interface RecentApiResponse {
  recent: RecentEntry[];
  egregious: EgregiousEntry | null;
}

export default function Home() {
  const [data, setData] = useState<RecentApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/recent')
      .then((res) => res.json())
      .then((json: RecentApiResponse) => {
        setData({
          recent: Array.isArray(json.recent) ? json.recent : [],
          egregious: json.egregious ?? null,
        });
      })
      .catch(() => setData({ recent: [], egregious: null }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="dashboard">
      <header className="dashboard__hero">
        <h1 className="dashboard__headline">Spot slop. Any URL.</h1>
        <p className="dashboard__tagline">
          Paste a link. We run it through the slop detector and show you the breakdown.
        </p>
      </header>

      <div className="dashboard__form">
        <UrlForm />
      </div>

      {loading ? (
        <p className="dashboard__loading" aria-live="polite">
          Loading…
        </p>
      ) : (
        <div className="dashboard__sections">
          {data?.egregious && (
            <div className="dashboard__egregious">
              <EgregiousCard entry={data.egregious} />
            </div>
          )}
          <div className="dashboard__recent">
            <RecentList entries={data?.recent ?? []} />
          </div>
        </div>
      )}
    </main>
  );
}
