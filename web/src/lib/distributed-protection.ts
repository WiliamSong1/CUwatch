
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

import type {
    TransactionData,
} from "./transaction-logs";

const CACHE_TTL_SECONDS = 600;

const CACHE_PREFIX =
    "cuwatch:mainnet:transaction:v1";

function createServices() {
    const redis = Redis.fromEnv();

    const clientLimiter = new Ratelimit({
        redis,

        limiter: Ratelimit.slidingWindow(
            20,
            "1 m"
        ),

        prefix: "cuwatch:ratelimit:client:v1",

        analytics: false,

        timeout: 3000,
    });

    const globalLimiter = new Ratelimit({
        redis,

        limiter: Ratelimit.slidingWindow(
            120,
            "1 m"
        ),

        prefix: "cuwatch:ratelimit:global:v1",

        analytics: false,

        timeout: 3000,
    });

    return {
        redis,
        clientLimiter,
        globalLimiter,
    };
}

let services:
    | ReturnType<typeof createServices>
    | undefined;

function getServices() {
    if (!services) {
        services = createServices();
    }

    return services;
}

export function distributedProtectionEnabled() {
    return Boolean(
        process.env.UPSTASH_REDIS_REST_URL &&
        process.env.UPSTASH_REDIS_REST_TOKEN
    );
}

export interface DistributedRateResult {
    allowed: boolean;
    remaining: number;
    retryAfter: number;
}

export async function checkDistributedLimit(
    client: string
): Promise<DistributedRateResult> {
    const {
        globalLimiter,
        clientLimiter,
    } = getServices();

    const global = await globalLimiter.limit(
        "global"
    );

    // Upstash may allow requests when a rate-limit
    // operation times out. Treat that as unavailable
    // instead of silently bypassing protection.
    if (global.reason === "timeout") {
        throw new Error(
            "Distributed rate limiter unavailable"
        );
    }

    if (!global.success) {
        return {
            allowed: false,
            remaining: 0,
            retryAfter: Math.max(
                1,
                Math.ceil(
                    (global.reset - Date.now()) / 1000
                )
            ),
        };
    }

    const result =
        await clientLimiter.limit(client);

    if (result.reason === "timeout") {
        throw new Error(
            "Distributed rate limiter unavailable"
        );
    }

    return {
        allowed: result.success,
        remaining: result.remaining,
        retryAfter: Math.max(
            1,
            Math.ceil(
                (result.reset - Date.now()) / 1000
            )
        ),
    };
}

export async function getDistributedTransaction(
    signature: string
): Promise<TransactionData | null> {
    const { redis } = getServices();

    return redis.get<TransactionData>(
        `${CACHE_PREFIX}:${signature}`
    );
}

export async function cacheDistributedTransaction(
    signature: string,
    transaction: TransactionData
): Promise<void> {
    const { redis } = getServices();

    await redis.set(
        `${CACHE_PREFIX}:${signature}`,
        transaction,
        {
            ex: CACHE_TTL_SECONDS,
        }
    );
}
