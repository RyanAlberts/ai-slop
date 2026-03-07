'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UrlForm() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Enter a URL');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'Analysis failed');
        return;
      }
      router.push(`/analysis?url=${encodeURIComponent(trimmed)}`);
    } catch {
      setError('Network error. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="url-form">
      <div className="url-form__row">
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/article"
          className="url-form__input"
          disabled={loading}
          aria-label="URL to analyze"
        />
        <button type="submit" className="url-form__button" disabled={loading}>
          {loading ? 'Analyzing…' : 'Analyze'}
        </button>
      </div>
      {error && <p className="url-form__error" role="alert">{error}</p>}
    </form>
  );
}
