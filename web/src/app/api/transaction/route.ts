
import { NextResponse } from "next/server";

import {
    TTLCache,
    RateLimiter,
    RequestDeduplicator,
    CapacityError,
} from "../../../lib/api-protection";
import {
    distributedProtectionEnabled,
    checkDistributedLimit,
    getDistributedTransaction,
    cacheDistributedTransaction,
} from "../../../lib/distributed-protection";
import {
    fetchSolanaTransaction,
    isValidSignature,
    readLimitedJson,
    RpcError,
} from "../../../lib/solana-rpc";

import type {
    TransactionData,
} from "../../../lib/transaction-logs";

const cache = new TTLCache<TransactionData>(
    256,
    10 * 60 * 1000
);

const clientLimiter = new RateLimiter(
    20,
    60 * 1000
);

const globalLimiter = new RateLimiter(
    120,
    60 * 1000,
    1
);

const deduplicator =
    new RequestDeduplicator<TransactionData>(8);

function clientKey(request: Request): string {
    // Only trust a client IP header when a controlled
    // reverse proxy guarantees that it overwrites it.
    if (
        process.env.TRUST_PROXY_IP === "true"
    ) {
        const forwarded = request.headers
            .get("x-forwarded-for")
            ?.split(",")[0]
            ?.trim();

        if (forwarded && forwarded.length <= 64) {
            return forwarded;
        }
    }

    // Safe shared fallback for local development.
    return "shared-client";
}

function rateLimitResponse(
    retryAfter: number
) {
    return NextResponse.json(
        {
            error:
                "Too many requests. Try again shortly.",
        },
        {
            status: 429,
            headers: {
                "Retry-After": String(retryAfter),
                "Cache-Control": "no-store",
            },
        }
    );
}


export async function POST(request: Request) {
    const distributed =
        distributedProtectionEnabled();

    // Do not silently fall back to process-local
    // protection in production.
    if (
        process.env.VERCEL_ENV === "production" &&
        !distributed
    ) {
        return NextResponse.json(
            {
                error:
                    "Production API protection unavailable",
            },
            { status: 503 }
        );
    }

    let rate;

    try {
        if (distributed) {
            rate = await checkDistributedLimit(
                clientKey(request)
            );
        } else {
            const global =
                globalLimiter.check("global");

            if (!global.allowed) {
                return rateLimitResponse(
                    global.retryAfter
                );
            }

            rate = clientLimiter.check(
                clientKey(request)
            );
        }
    } catch {
        return NextResponse.json(
            {
                error:
                    "API protection service unavailable",
            },
            {
                status: 503,
                headers: {
                    "Retry-After": "5",
                    "Cache-Control": "no-store",
                },
            }
        );
    }

    if (!rate.allowed) {
        return rateLimitResponse(rate.retryAfter);
    }

    const headers = {
        "X-RateLimit-Remaining":
            String(rate.remaining),

        "Cache-Control": "no-store",

        "X-CUWatch-Protection":
            distributed ? "DISTRIBUTED" : "LOCAL",
    };


    try {
        const body = await readLimitedJson(
            request.body,
            1024,
            413
        );

        const signature =
            typeof body === "object" &&
            body !== null &&
            "signature" in body &&
            typeof body.signature === "string"
                ? body.signature.trim()
                : "";

        if (!isValidSignature(signature)) {
            return NextResponse.json(
                {
                    error:
                        "Invalid Solana transaction signature",
                },
                {
                    status: 400,
                    headers,
                }
            );
        }


        const localCached = cache.get(signature);

        const cached =
            localCached ??
            (distributed
                ? await getDistributedTransaction(
                    signature
                )
                : null);

        if (cached && !localCached) {
            cache.set(signature, cached);
        }


        if (cached) {
            return NextResponse.json(cached, {
                headers: {
                    ...headers,
                    "X-CUWatch-Cache": "HIT",
                },
            });
        }

        const transaction = await deduplicator.run(
            signature,
            async () => {
                const result =
                    await fetchSolanaTransaction(
                        signature
                    );

                if (distributed) {
                    await cacheDistributedTransaction(
                        signature,
                        result
                    );
                }

                cache.set(signature, result);

                return result;
            }
        );

        return NextResponse.json(transaction, {
            headers: {
                ...headers,
                "X-CUWatch-Cache": "MISS",
            },
        });
    } catch (error) {
        if (error instanceof CapacityError) {
            return NextResponse.json(
                { error: error.message },
                {
                    status: 503,
                    headers: {
                        ...headers,
                        "Retry-After": "5",
                    },
                }
            );
        }

        if (error instanceof RpcError) {
            return NextResponse.json(
                { error: error.message },
                {
                    status: error.status,
                    headers: {
                        ...headers,
                        ...(error.retryAfter
                            ? {
                                "Retry-After":
                                    String(error.retryAfter),
                            }
                            : {}),
                    },
                }
            );
        }

        return NextResponse.json(
            {
                error: "Unexpected server error",
            },
            {
                status: 500,
                headers,
            }
        );
    }
}
