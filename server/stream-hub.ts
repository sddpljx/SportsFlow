export type SubscriberCallback = (
  eventName: string,
  payloadJson: string,
  seq: number
) => void;

export type ErrorCallback = (message: string) => void;

interface TopicSubscription {
  send: SubscriberCallback;
  onError?: ErrorCallback;
  deliveredSeq: number;
}

export interface TopicConfig<T> {
  key: string;
  eventName: string;
  fetcher: () => Promise<T>;
  /**
   * Return milliseconds until next refresh, or null if data is immutable / needs no further polling.
   */
  resolveIntervalMs: (data: T) => number | null;
}

const VOLATILE_FIELDS_RE = /"(fetchedAt|fromCache)":("[^"]*"|true|false)/g;

function computePayloadHash(json: string): string {
  const normalized = json.replace(VOLATILE_FIELDS_RE, '');
  return String(Bun.hash(normalized));
}

class TopicChannel<T = unknown> {
  readonly key: string;
  readonly eventName: string;
  private readonly fetcher: () => Promise<T>;
  private readonly resolveIntervalMs: (data: T) => number | null;
  private subscribers = new Set<TopicSubscription>();

  private lastJson: string | null = null;
  private lastHash: string | null = null;
  private lastUpdatedAt = 0;
  private lastIntervalMs: number | null = 12_000;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ticking = false;
  private onEmpty: () => void;

  constructor(config: TopicConfig<T>, onEmpty: () => void) {
    this.key = config.key;
    this.eventName = config.eventName;
    this.fetcher = config.fetcher;
    this.resolveIntervalMs = config.resolveIntervalMs;
    this.onEmpty = onEmpty;
  }

  get subscriberCount(): number {
    return this.subscribers.size;
  }

  subscribe(send: SubscriberCallback, onError?: ErrorCallback): () => void {
    const sub: TopicSubscription = {
      send,
      onError,
      deliveredSeq: 0,
    };
    this.subscribers.add(sub);

    const now = Date.now();
    const freshThreshold =
      this.lastIntervalMs === null ? Infinity : Math.max(2000, this.lastIntervalMs);

    // Immediately push warm snapshot to newly connected client without extra upstream fetch
    if (this.lastJson && now - this.lastUpdatedAt < freshThreshold) {
      sub.deliveredSeq = this.seq;
      queueMicrotask(() => {
        if (this.subscribers.has(sub) && this.lastJson) {
          sub.send(this.eventName, this.lastJson, this.seq);
        }
      });
      if (!this.timer && !this.ticking && this.lastIntervalMs !== null) {
        this.scheduleNext(Math.max(500, freshThreshold - (now - this.lastUpdatedAt)));
      }
    } else {
      // Trigger an immediate shared tick if not already running
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (!this.ticking) {
        void this.tick();
      }
    }

    return () => {
      this.subscribers.delete(sub);
      if (this.subscribers.size === 0) {
        this.stop();
        this.onEmpty();
      }
    };
  }

  private scheduleNext(delayMs: number): void {
    if (this.subscribers.size === 0) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.tick();
    }, delayMs);
  }

  private async tick(): Promise<void> {
    if (this.ticking || this.subscribers.size === 0) return;
    this.ticking = true;

    try {
      const data = await this.fetcher();
      if (this.subscribers.size === 0) return;

      const json = JSON.stringify(data);
      const hash = computePayloadHash(json);
      const changed = hash !== this.lastHash;

      this.lastJson = json;
      this.lastUpdatedAt = Date.now();
      this.lastIntervalMs = this.resolveIntervalMs(data);

      if (changed) {
        this.lastHash = hash;
        this.seq += 1;
        for (const sub of this.subscribers) {
          sub.deliveredSeq = this.seq;
          sub.send(this.eventName, json, this.seq);
        }
      } else {
        // Still deliver initial snapshot to any subscriber waiting for their first frame
        if (this.seq === 0) this.seq = 1;
        for (const sub of this.subscribers) {
          if (sub.deliveredSeq === 0) {
            sub.deliveredSeq = this.seq;
            sub.send(this.eventName, json, this.seq);
          }
        }
      }

      if (this.lastIntervalMs !== null && this.subscribers.size > 0) {
        this.scheduleNext(this.lastIntervalMs);
      }
    } catch (err: any) {
      const message = err?.message || 'Upstream error';
      for (const sub of this.subscribers) {
        sub.onError?.(message);
      }
      if (this.subscribers.size > 0) {
        this.scheduleNext(15_000);
      }
    } finally {
      this.ticking = false;
    }
  }

  stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

export class StreamHub {
  private channels = new Map<string, TopicChannel<any>>();

  subscribe<T>(
    config: TopicConfig<T>,
    send: SubscriberCallback,
    onError?: ErrorCallback
  ): () => void {
    let channel = this.channels.get(config.key) as TopicChannel<T> | undefined;
    if (!channel) {
      channel = new TopicChannel<T>(config, () => {
        this.channels.delete(config.key);
      });
      this.channels.set(config.key, channel);
    }
    return channel.subscribe(send, onError);
  }

  stats() {
    let subscribers = 0;
    for (const ch of this.channels.values()) {
      subscribers += ch.subscriberCount;
    }
    return {
      activeTopics: this.channels.size,
      totalTopicSubscriptions: subscribers,
    };
  }
}

export const streamHub = new StreamHub();
