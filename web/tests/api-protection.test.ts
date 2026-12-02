
import test from "node:test";
import assert from "node:assert/strict";

import {
    TTLCache,
    RateLimiter,
    RequestDeduplicator,
    CapacityError,
} from "../src/lib/api-protection";

test("cache stores and retrieves entries", () => {
    const cache = new TTLCache<number>(
        10,
        1000
    );

    cache.set("transaction-a", 42);

    assert.equal(
        cache.get("transaction-a"),
        42
    );
});

test("cache returns undefined for missing keys", () => {
    const cache = new TTLCache<number>(
        10,
        1000
    );

    assert.equal(
        cache.get("missing"),
        undefined
    );
});

test("cache entries expire", () => {
    let time = 0;

    const cache = new TTLCache<number>(
        10,
        1000,
        () => time
    );

    cache.set("a", 42);

    time = 1001;

    assert.equal(
        cache.get("a"),
        undefined
    );
});

test("cache evicts least recently used entry", () => {
    const cache = new TTLCache<number>(
        2,
        10000
    );

    cache.set("a", 1);
    cache.set("b", 2);

    // Make A the most recently accessed entry.
    cache.get("a");

    cache.set("c", 3);

    assert.equal(cache.get("a"), 1);
    assert.equal(cache.get("b"), undefined);
    assert.equal(cache.get("c"), 3);
    assert.equal(cache.size, 2);
});

test("cache does not exceed capacity", () => {
    const cache = new TTLCache<number>(
        3,
        10000
    );

    for (let i = 0; i < 100; i++) {
        cache.set(String(i), i);
    }

    assert.equal(cache.size, 3);
});

test("rate limiter permits requests within allowance", () => {
    const limiter = new RateLimiter(
        3,
        60000
    );

    assert.equal(
        limiter.check("client").allowed,
        true
    );

    assert.equal(
        limiter.check("client").remaining,
        1
    );
});

test("rate limiter blocks excessive requests", () => {
    const limiter = new RateLimiter(
        2,
        60000
    );

    limiter.check("client");
    limiter.check("client");

    const result =
        limiter.check("client");

    assert.equal(result.allowed, false);
    assert.equal(result.remaining, 0);
    assert.ok(result.retryAfter > 0);
});

test("rate limiter resets after window expiration", () => {
    let time = 0;

    const limiter = new RateLimiter(
        1,
        1000,
        100,
        () => time
    );

    limiter.check("client");

    assert.equal(
        limiter.check("client").allowed,
        false
    );

    time = 1000;

    assert.equal(
        limiter.check("client").allowed,
        true
    );
});

test("rate limiter isolates client allowances", () => {
    const limiter = new RateLimiter(
        1,
        60000
    );

    assert.equal(
        limiter.check("a").allowed,
        true
    );

    assert.equal(
        limiter.check("a").allowed,
        false
    );

    assert.equal(
        limiter.check("b").allowed,
        true
    );
});

test("rate limiter bounds client tracking", () => {
    const limiter = new RateLimiter(
        10,
        60000,
        2
    );

    limiter.check("a");
    limiter.check("b");

    assert.equal(
        limiter.check("c").allowed,
        false
    );
});

test("simultaneous requests are deduplicated", async () => {
    const deduplicator =
        new RequestDeduplicator<number>();

    let executions = 0;

    async function operation() {
        executions++;
        return 42;
    }

    const results = await Promise.all([
        deduplicator.run("a", operation),
        deduplicator.run("a", operation),
        deduplicator.run("a", operation),
    ]);

    assert.deepEqual(
        results,
        [42, 42, 42]
    );

    assert.equal(executions, 1);
});

test("different keys execute independently", async () => {
    const deduplicator =
        new RequestDeduplicator<number>();

    let executions = 0;

    async function operation() {
        executions++;
        return 42;
    }

    await Promise.all([
        deduplicator.run("a", operation),
        deduplicator.run("b", operation),
    ]);

    assert.equal(executions, 2);
});

test("failed pending requests are removed", async () => {
    const deduplicator =
        new RequestDeduplicator<number>();

    await assert.rejects(
        deduplicator.run("a", async () => {
            throw new Error("RPC failed");
        })
    );

    assert.equal(deduplicator.size, 0);

    const result = await deduplicator.run(
        "a",
        async () => 42
    );

    assert.equal(result, 42);
});

test("concurrent request capacity is enforced", async () => {
    const deduplicator =
        new RequestDeduplicator<number>(1);

    let release!: (value: number) => void;

    const pending = deduplicator.run(
        "a",
        () =>
            new Promise<number>((resolve) => {
                release = resolve;
            })
    );

    await assert.rejects(
        deduplicator.run(
            "b",
            async () => 2
        ),
        CapacityError
    );

    release(1);

    assert.equal(await pending, 1);
});
