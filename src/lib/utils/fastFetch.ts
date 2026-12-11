"use client";

interface CacheEntry<T> {
  data: T;
  ts: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

export function getCachedData<T>(url: string): T | null {
  const entry = memoryCache.get(url);
  return entry ? (entry.data as T) : null;
}

export function setCachedData<T>(url: string, data: T): void {
  memoryCache.set(url, { data, ts: Date.now() });
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export async function fetchWithCache<T>(
  url: string,
  options?: { force?: boolean; freshWindowMs?: number }
): Promise<T> {
  const freshWindowMs = options?.freshWindowMs ?? 3000;
  const cached = memoryCache.get(url);
  if (!options?.force && cached && Date.now() - cached.ts < freshWindowMs) {
    return cached.data as T;
  }

  const inflight = inflightRequests.get(url);
  if (inflight) {
    return (await inflight) as T;
  }

  const promise = fetch(url)
    .then(async (res) => {
      const json = await res.json();
      if (res.ok) {
        memoryCache.set(url, { data: json, ts: Date.now() });
      }
      return json as T;
    })
    .finally(() => {
      inflightRequests.delete(url);
    });

  inflightRequests.set(url, promise);
  return promise;
}
