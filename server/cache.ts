import { db, getDbCacheCounts } from './db';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
  immutable: boolean;
}

export interface CachePolicy {
  ttlMs: number;
  staleMs?: number;
  immutable?: boolean;
  persist?: boolean;
}

export interface GetOrFetchOptions<T> {
  staleMs?: number;
  allowStale?: boolean;
  immutable?: boolean;
  persist?: boolean;
  resolvePolicy?: (data: T) => Partial<CachePolicy>;
}

export interface CacheResult<T> {
  data: T;
  fromCache: boolean;
  immutable: boolean;
  staleFallback?: boolean;
}

interface SnapshotRow {
  value_json: string;
  expires_at: number;
  stale_until: number;
  immutable: number;
}

const IMMUTABLE_FAR_FUTURE_MS = 3650 * 24 * 3600 * 1000; // ~10 years

const selectSnapshotStmt = db.query<SnapshotRow, [string]>(
  `SELECT value_json, expires_at, stale_until, immutable FROM cache_snapshots WHERE key = ?`
);

const upsertSnapshotStmt = db.query(
  `INSERT INTO cache_snapshots (key, value_json, expires_at, stale_until, immutable, updated_at)
   VALUES (?, ?, ?, ?, ?, ?)
   ON CONFLICT(key) DO UPDATE SET
     value_json = excluded.value_json,
     expires_at = excluded.expires_at,
     stale_until = excluded.stale_until,
     immutable = MAX(cache_snapshots.immutable, excluded.immutable),
     updated_at = excluded.updated_at`
);

export class TieredCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<CacheEntry<unknown>>>();
  private readonly maxL1Entries: number;

  constructor(maxL1Entries = 500) {
    this.maxL1Entries = maxL1Entries;
  }

  private getL1<T>(key: string): CacheEntry<T> | undefined {
    const hit = this.store.get(key) as CacheEntry<T> | undefined;
    if (!hit) return undefined;
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, hit);
    return hit;
  }

  private setL1<T>(key: string, entry: CacheEntry<T>): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }
    this.store.set(key, entry);
    while (this.store.size > this.maxL1Entries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  private loadFromL2<T>(key: string): CacheEntry<T> | undefined {
    try {
      const row = selectSnapshotStmt.get(key);
      if (!row) return undefined;
      const parsed = JSON.parse(row.value_json) as T;
      const entry: CacheEntry<T> = {
        value: parsed,
        expiresAt: row.expires_at,
        staleUntil: row.stale_until,
        immutable: row.immutable === 1,
      };
      this.setL1(key, entry);
      return entry;
    } catch {
      return undefined;
    }
  }

  private writeEntry<T>(
    key: string,
    value: T,
    policy: Required<Pick<CachePolicy, 'ttlMs' | 'staleMs' | 'immutable' | 'persist'>>
  ): CacheEntry<T> {
    const now = Date.now();
    const expiresAt = policy.immutable
      ? now + IMMUTABLE_FAR_FUTURE_MS
      : now + policy.ttlMs;
    const staleUntil = policy.immutable
      ? expiresAt
      : now + policy.ttlMs + policy.staleMs;

    const entry: CacheEntry<T> = {
      value,
      expiresAt,
      staleUntil,
      immutable: policy.immutable,
    };

    this.setL1(key, entry);

    if (policy.persist && value !== null && value !== undefined) {
      try {
        upsertSnapshotStmt.run(
          key,
          JSON.stringify(value),
          expiresAt,
          staleUntil,
          policy.immutable ? 1 : 0,
          now
        );
      } catch (err) {
        console.warn(`[newsflow:cache] L2 write failed for ${key}:`, err);
      }
    }

    return entry;
  }

  private normalizeOptions<T>(
    ttlMs: number,
    staleMsOrOpts?: number | GetOrFetchOptions<T>
  ): GetOrFetchOptions<T> {
    if (typeof staleMsOrOpts === 'number') {
      return { staleMs: staleMsOrOpts, persist: true };
    }
    return {
      staleMs: staleMsOrOpts?.staleMs ?? ttlMs * 3,
      allowStale: staleMsOrOpts?.allowStale ?? true,
      immutable: staleMsOrOpts?.immutable ?? false,
      persist: staleMsOrOpts?.persist ?? true,
      resolvePolicy: staleMsOrOpts?.resolvePolicy,
    };
  }

  private computeFinalPolicy<T>(
    baseTtlMs: number,
    opts: GetOrFetchOptions<T>,
    fresh: T
  ) {
    const dynamic = opts.resolvePolicy ? opts.resolvePolicy(fresh) : undefined;
    const ttlMs = dynamic?.ttlMs ?? baseTtlMs;
    const staleMs = dynamic?.staleMs ?? opts.staleMs ?? ttlMs * 3;
    const immutable = Boolean(dynamic?.immutable ?? opts.immutable);
    const persist = dynamic?.persist ?? opts.persist ?? true;
    return { ttlMs, staleMs, immutable, persist };
  }

  async getOrFetch<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>,
    staleMsOrOpts?: number | GetOrFetchOptions<T>
  ): Promise<CacheResult<T>> {
    const opts = this.normalizeOptions(ttlMs, staleMsOrOpts);
    const now = Date.now();
    const hit = this.getL1<T>(key) ?? this.loadFromL2<T>(key);

    if (hit && (hit.immutable || now < hit.expiresAt)) {
      return {
        data: hit.value,
        fromCache: true,
        immutable: hit.immutable,
      };
    }

    // Stale-while-revalidate: serve cached immediately while refreshing in background
    if (opts.allowStale !== false && hit && now < hit.staleUntil) {
      if (!this.inflight.has(key)) {
        const bg = fetcher()
          .then((fresh) => {
            const policy = this.computeFinalPolicy(ttlMs, opts, fresh);
            return this.writeEntry(key, fresh, policy);
          })
          .catch(() => hit)
          .finally(() => {
            this.inflight.delete(key);
          });
        this.inflight.set(key, bg as Promise<CacheEntry<unknown>>);
      }
      return {
        data: hit.value,
        fromCache: true,
        immutable: false,
      };
    }

    const existing = this.inflight.get(key) as Promise<CacheEntry<T>> | undefined;
    if (existing) {
      try {
        const settled = await existing;
        return {
          data: settled.value,
          fromCache: false,
          immutable: settled.immutable,
        };
      } catch (err) {
        if (hit) {
          return {
            data: hit.value,
            fromCache: true,
            immutable: hit.immutable,
            staleFallback: true,
          };
        }
        throw err;
      }
    }

    const req = fetcher()
      .then((fresh) => {
        const policy = this.computeFinalPolicy(ttlMs, opts, fresh);
        return this.writeEntry(key, fresh, policy);
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, req as Promise<CacheEntry<unknown>>);

    try {
      const entry = await req;
      return {
        data: entry.value,
        fromCache: false,
        immutable: entry.immutable,
      };
    } catch (err) {
      // Stale-if-Error: gracefully serve expired L1/L2 snapshot during upstream outage/rate-limit
      if (hit) {
        this.setL1(key, {
          ...hit,
          expiresAt: now + 15_000,
          staleUntil: now + 60_000,
        });
        return {
          data: hit.value,
          fromCache: true,
          immutable: hit.immutable,
          staleFallback: true,
        };
      }
      throw err;
    }
  }

  set<T>(
    key: string,
    value: T,
    ttlMs: number,
    staleMs = ttlMs * 3,
    immutable = false,
    persist = true
  ): void {
    this.writeEntry(key, value, { ttlMs, staleMs, immutable, persist });
  }

  stats() {
    const l2 = getDbCacheCounts();
    return {
      l1Entries: this.store.size,
      maxL1Entries: this.maxL1Entries,
      inflightCount: this.inflight.size,
      l2TotalSnapshots: l2.total,
      l2ImmutableSnapshots: l2.immutableCount,
    };
  }
}

export const apiCache = new TieredCache(500);
