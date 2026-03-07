import type { AnalyzeResult } from 'ai-slop-detector';

const MAX_ENTRIES = 20;

export interface StoreEntry {
  id: string;
  url: string;
  title?: string;
  score: number;
  contentMeta?: object;
  analyzedAt: string;
  result: AnalyzeResult;
}

const store: StoreEntry[] = [];

export function addResult(entry: StoreEntry): void {
  store.unshift(entry);
  if (store.length > MAX_ENTRIES) {
    store.length = MAX_ENTRIES;
  }
}

export function getRecent(n: number = MAX_ENTRIES): StoreEntry[] {
  return store.slice(0, n);
}

export function getEgregious(): StoreEntry | null {
  if (store.length === 0) return null;
  let best = store[0];
  for (let i = 1; i < store.length; i++) {
    if (store[i].score > best.score) best = store[i];
  }
  return best.score > 0 ? best : null;
}
