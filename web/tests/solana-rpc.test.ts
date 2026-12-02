
import test from "node:test";
import assert from "node:assert/strict";
import bs58 from "bs58";

import {
    isValidSignature,
    parseRpcTransaction,
    readLimitedJson,
    RpcError,
} from "../src/lib/solana-rpc";

const SIGNATURE = bs58.encode(
    new Uint8Array(64).fill(7)
);

function validResponse() {
    return {
        jsonrpc: "2.0",
        id: 1,
        result: {
            slot: 123456,
            blockTime: 1700000000,
            version: "legacy",
            transaction: {
                signatures: [SIGNATURE],
            },
            meta: {
                err: null,
                fee: 5000,
                computeUnitsConsumed: 10000,
                logMessages: [
                    "Program A invoke [1]",
                    "Program A consumed 10000 of 200000 compute units",
                    "Program A success",
                ],
            },
        },
    };
}

test("accepts a 64-byte Base58 signature", () => {
    assert.equal(
        isValidSignature(SIGNATURE),
        true
    );
});

test("rejects invalid Base58 characters", () => {
    assert.equal(
        isValidSignature("0".repeat(88)),
        false
    );
});

test("rejects incorrect decoded signature length", () => {
    const invalid = bs58.encode(
        new Uint8Array(63).fill(7)
    );

    assert.equal(
        isValidSignature(invalid),
        false
    );
});

test("rejects empty signatures", () => {
    assert.equal(
        isValidSignature(""),
        false
    );
});

test("parses valid RPC transaction metadata", () => {
    const result = parseRpcTransaction(
        validResponse(),
        SIGNATURE
    );

    assert.equal(
        result.runtime_compute_units,
        10000
    );

    assert.equal(result.fee_lamports, 5000);
    assert.equal(result.execution_success, true);
    assert.equal(result.logs?.length, 3);
});

test("rejects mismatched transaction signatures", () => {
    const response = validResponse();

    response.result.transaction.signatures =
        ["incorrect-signature"];

    assert.throws(
        () =>
            parseRpcTransaction(
                response,
                SIGNATURE
            ),
        /signature mismatch/
    );
});

test("handles missing transactions", () => {
    assert.throws(
        () =>
            parseRpcTransaction(
                {
                    jsonrpc: "2.0",
                    id: 1,
                    result: null,
                },
                SIGNATURE
            ),
        (error: unknown) =>
            error instanceof RpcError &&
            error.status === 404
    );
});

test("handles missing compute measurements", () => {
    const response = validResponse();

    const result = parseRpcTransaction(
        {
            ...response,
            result: {
                ...response.result,
                meta: {
                    ...response.result.meta,
                    computeUnitsConsumed: null,
                    logMessages: null,
                },
            },
        },
        SIGNATURE
    );

    assert.equal(
        result.runtime_compute_units,
        null
    );

    assert.equal(result.logs, null);
});

test("rejects negative compute measurements", () => {
    const response = validResponse();

    response.result.meta.computeUnitsConsumed =
        -100;

    assert.throws(
        () =>
            parseRpcTransaction(
                response,
                SIGNATURE
            ),
        /computeUnitsConsumed/
    );
});

test("rejects malformed runtime logs", () => {
    const response = validResponse();

    assert.throws(
        () =>
            parseRpcTransaction(
                {
                    ...response,
                    result: {
                        ...response.result,
                        meta: {
                            ...response.result.meta,
                            logMessages: [123, false],
                        },
                    },
                },
                SIGNATURE
            ),
        /Malformed runtime logs/
    );
});

test("rejects malformed RPC envelopes", () => {
    assert.throws(
        () =>
            parseRpcTransaction(
                { result: {} },
                SIGNATURE
            ),
        /JSON-RPC response envelope/
    );
});

test("reads bounded JSON request bodies", async () => {
    const response = new Response(
        JSON.stringify({
            signature: SIGNATURE,
        })
    );

    const result = await readLimitedJson(
        response.body,
        1024,
        413
    );

    assert.deepEqual(result, {
        signature: SIGNATURE,
    });
});

test("rejects oversized request bodies", async () => {
    const response = new Response(
        "a".repeat(2048)
    );

    await assert.rejects(
        readLimitedJson(
            response.body,
            1024,
            413
        ),
        (error: unknown) =>
            error instanceof RpcError &&
            error.status === 413
    );
});

test("rejects invalid JSON request bodies", async () => {
    const response = new Response(
        "invalid-json"
    );

    await assert.rejects(
        readLimitedJson(
            response.body,
            1024,
            413
        ),
        (error: unknown) =>
            error instanceof RpcError &&
            error.status === 400
    );
});
