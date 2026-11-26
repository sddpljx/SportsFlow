interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

export class TieredCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();

  async getOrFetch<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>,
    staleMs = ttlMs * 3
  ): Promise<{ data: T; fromCache: boolean }> {
    const now = Date.now();
    const hit = this.store.get(key) as CacheEntry<T> | undefined;

    if (hit && now < hit.expiresAt) {
      return { data: hit.value, fromCache: true };
    }

    // Stale-while-revalidate: return immediately while refreshing in background
    if (hit && now < hit.staleUntil) {
      if (!this.inflight.has(key)) {
        const bg = fetcher()
          .then((fresh) => {
            this.set(key, fresh, ttlMs, staleMs);
            return fresh;
          })
          .catch(() => hit.value)
          .finally(() => this.inflight.delete(key));
        this.inflight.set(key, bg);
      }
      return { data: hit.value, fromCache: true };
    }

    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      const data = await existing;
      return { data, fromCache: false };
    }

    const req = fetcher()
      .then((fresh) => {
        this.set(key, fresh, ttlMs, staleMs);
        return fresh;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, req);
    const data = await req;
    return { data, fromCache: false };
  }

  set<T>(key: string, value: T, ttlMs: number, staleMs = ttlMs * 3) {
    const now = Date.now();
    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + staleMs,
    });
  }
}

export const apiCache = new TieredCache();
