
import bs58 from "bs58";

import type {
    TransactionData,
} from "./transaction-logs";

export class RpcError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly retryAfter?: number
    ) {
        super(message);
        this.name = "RpcError";
    }
}

export function isValidSignature(
    signature: string
): boolean {
    if (
        !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature)
    ) {
        return false;
    }

    try {
        const decoded = bs58.decode(signature);

        return decoded.length === 64;
    } catch {
        return false;
    }
}

function asObject(
    value: unknown
): Record<string, unknown> {
    if (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
    ) {
        throw new RpcError(
            "Malformed RPC response",
            502
        );
    }

    return value as Record<string, unknown>;
}

function readInteger(
    value: unknown,
    field: string
): number {
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
    ) {
        throw new RpcError(
            `Invalid RPC field: ${field}`,
            502
        );
    }

    return value;
}

function readOptionalInteger(
    value: unknown,
    field: string
): number | null {
    if (value === undefined || value === null) {
        return null;
    }

    return readInteger(value, field);
}

export function parseRpcTransaction(
    input: unknown,
    signature: string
): TransactionData {
    const response = asObject(input);

    if (
        response.jsonrpc !== "2.0" ||
        response.id !== 1
    ) {
        throw new RpcError(
            "Invalid JSON-RPC response envelope",
            502
        );
    }

    if (response.error !== undefined) {
        throw new RpcError(
            "Solana RPC returned an error",
            502
        );
    }

    if (response.result === null) {
        throw new RpcError(
            "Transaction not found or not yet finalized",
            404
        );
    }

    const transaction = asObject(response.result);

    if (transaction.meta === null) {
        throw new RpcError(
            "Transaction metadata unavailable",
            422
        );
    }

    const meta = asObject(transaction.meta);

    const payload = asObject(
        transaction.transaction
    );

    if (
        !Array.isArray(payload.signatures) ||
        payload.signatures[0] !== signature
    ) {
        throw new RpcError(
            "RPC transaction signature mismatch",
            502
        );
    }

    if (
        !("err" in meta) ||
        meta.err === undefined
    ) {
        throw new RpcError(
            "Missing transaction execution status",
            502
        );
    }

    let logs: string[] | null = null;

    if (
        meta.logMessages !== null &&
        meta.logMessages !== undefined
    ) {
        if (
            !Array.isArray(meta.logMessages) ||
            !meta.logMessages.every(
                (entry: unknown) =>
                    typeof entry === "string"
            )
        ) {
            throw new RpcError(
                "Malformed runtime logs",
                502
            );
        }

        logs = meta.logMessages as string[];

        const totalBytes = logs.reduce(
            (sum, log) =>
                sum + Buffer.byteLength(log, "utf8"),
            0
        );

        if (totalBytes > 256 * 1024) {
            throw new RpcError(
                "Runtime logs exceed processing limit",
                502
            );
        }
    }

    const version =
        transaction.version ?? "legacy";

    if (
        version !== "legacy" &&
        version !== 0 &&
        version !== 1
    ) {
        throw new RpcError(
            "Unsupported transaction version",
            502
        );
    }

    return {
        schema_version: 1,
        source: "solana-rpc",
        network: "mainnet",
        signature,
        slot: readInteger(
            transaction.slot,
            "slot"
        ),
        block_time: readOptionalInteger(
            transaction.blockTime,
            "blockTime"
        ),
        version,
        execution_success: meta.err === null,
        execution_error: meta.err,
        fee_lamports: readInteger(
            meta.fee,
            "fee"
        ),
        runtime_compute_units: readOptionalInteger(
            meta.computeUnitsConsumed,
            "computeUnitsConsumed"
        ),
        logs,
    };
}

export async function readLimitedJson(
    body: ReadableStream<Uint8Array> | null,
    maxBytes: number,
    status: number
): Promise<unknown> {
    if (!body) {
        throw new RpcError(
            "Empty request or response body",
            status
        );
    }

    const reader = body.getReader();
    const decoder = new TextDecoder();

    let totalBytes = 0;
    let contents = "";

    try {
        while (true) {
            const { done, value } =
                await reader.read();

            if (done) break;

            totalBytes += value.byteLength;

            if (totalBytes > maxBytes) {
                await reader.cancel();

                throw new RpcError(
                    "Body size limit exceeded",
                    status
                );
            }

            contents += decoder.decode(
                value,
                { stream: true }
            );
        }

        contents += decoder.decode();

        try {
            return JSON.parse(contents) as unknown;
        } catch {
            throw new RpcError(
                "Invalid JSON body",
                status === 413 ? 400 : status
            );
        }
    } finally {
        reader.releaseLock();
    }
}

export async function fetchSolanaTransaction(
    signature: string
): Promise<TransactionData> {
    if (!isValidSignature(signature)) {
        throw new RpcError(
            "Invalid Solana transaction signature",
            400
        );
    }

    const rpcUrl =
        process.env.SOLANA_RPC_URL ??
        "https://api.mainnet-beta.solana.com";

    try {
        const response = await fetch(rpcUrl, {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                jsonrpc: "2.0",
                id: 1,
                method: "getTransaction",
                params: [
                    signature,
                    {
                        encoding: "json",
                        commitment: "finalized",
                        maxSupportedTransactionVersion: 1,
                    },
                ],
            }),

            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(15000),
        });

        if (response.status === 429) {
            throw new RpcError(
                "RPC rate limit reached",
                429,
                30
            );
        }

        if (!response.ok) {
            throw new RpcError(
                "Solana RPC request failed",
                502
            );
        }

        const data = await readLimitedJson(
            response.body,
            2 * 1024 * 1024,
            502
        );

        return parseRpcTransaction(
            data,
            signature
        );
    } catch (error) {
        if (error instanceof RpcError) {
            throw error;
        }

        // Never expose upstream URLs or API credentials.
        throw new RpcError(
            "Unable to retrieve transaction from Solana RPC",
            502
        );
    }
}
