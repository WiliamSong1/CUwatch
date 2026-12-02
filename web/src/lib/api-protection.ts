
interface CacheEntry<T> {
    value: T;
    expiresAt: number;
}

export class TTLCache<T> {
    private entries =
        new Map<string, CacheEntry<T>>();

    constructor(
        private readonly maxEntries: number,
        private readonly ttlMs: number,
        private readonly now: () => number = Date.now
    ) {}

    get(key: string): T | undefined {
        const entry = this.entries.get(key);

        if (!entry) return undefined;

        if (entry.expiresAt <= this.now()) {
            this.entries.delete(key);
            return undefined;
        }

        // Move recently accessed entries to the end.
        this.entries.delete(key);
        this.entries.set(key, entry);

        return entry.value;
    }

    set(key: string, value: T): void {
        const currentTime = this.now();

        for (const [existingKey, entry] of this.entries) {
            if (entry.expiresAt <= currentTime) {
                this.entries.delete(existingKey);
            }
        }

        this.entries.delete(key);

        while (this.entries.size >= this.maxEntries) {
            const oldest = this.entries.keys().next();

            if (oldest.done) break;

            this.entries.delete(oldest.value);
        }

        this.entries.set(key, {
            value,
            expiresAt: currentTime + this.ttlMs,
        });
    }

    get size(): number {
        return this.entries.size;
    }
}

interface RateWindow {
    count: number;
    resetsAt: number;
}

export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    retryAfter: number;
}

export class RateLimiter {
    private windows =
        new Map<string, RateWindow>();

    constructor(
        private readonly limit: number,
        private readonly windowMs: number,
        private readonly maxClients = 10000,
        private readonly now: () => number = Date.now
    ) {}

    check(key: string): RateLimitResult {
        const currentTime = this.now();

        let window = this.windows.get(key);

        if (!window || window.resetsAt <= currentTime) {
            this.windows.delete(key);

            if (this.windows.size >= this.maxClients) {
                for (const [client, entry] of this.windows) {
                    if (entry.resetsAt <= currentTime) {
                        this.windows.delete(client);
                    }
                }
            }

            // Do not evict active rate-limit windows.
            if (this.windows.size >= this.maxClients) {
                return {
                    allowed: false,
                    remaining: 0,
                    retryAfter: Math.ceil(this.windowMs / 1000),
                };
            }

            window = {
                count: 0,
                resetsAt: currentTime + this.windowMs,
            };

            this.windows.set(key, window);
        }

        const retryAfter = Math.max(
            1,
            Math.ceil(
                (window.resetsAt - currentTime) / 1000
            )
        );

        if (window.count >= this.limit) {
            return {
                allowed: false,
                remaining: 0,
                retryAfter,
            };
        }

        window.count++;

        return {
            allowed: true,
            remaining: this.limit - window.count,
            retryAfter,
        };
    }
}

export class CapacityError extends Error {
    constructor() {
        super("Server is busy. Try again shortly.");
        this.name = "CapacityError";
    }
}

export class RequestDeduplicator<T> {
    private pending =
        new Map<string, Promise<T>>();

    constructor(
        private readonly maxConcurrent = 8
    ) {}

    run(
        key: string,
        operation: () => Promise<T>
    ): Promise<T> {
        const existing = this.pending.get(key);

        if (existing) {
            return existing;
        }

        if (this.pending.size >= this.maxConcurrent) {
            return Promise.reject(
                new CapacityError()
            );
        }

        const promise = Promise.resolve()
            .then(operation)
            .finally(() => {
                this.pending.delete(key);
            });

        this.pending.set(key, promise);

        return promise;
    }

    get size(): number {
        return this.pending.size;
    }
}
