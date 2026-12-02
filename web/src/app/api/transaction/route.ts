
import { NextResponse } from "next/server";


interface RpcTransaction {
    slot: number;
    blockTime?: number | null;
    version?: number | "legacy";
    meta: {
        err: unknown;
        fee: number;
        computeUnitsConsumed?: number | null;
        logMessages?: string[] | null;
    } | null;
}

interface RpcResponse {
    result?: RpcTransaction | null;
    error?: {
        code: number;
        message: string;
    };
}

export async function POST(request: Request) {
    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Invalid JSON request" },
            { status: 400 }
        );
    }

    const signature =
        typeof body === "object" &&
        body !== null &&
        "signature" in body &&
        typeof body.signature === "string"
            ? body.signature.trim()
            : "";

    // Preliminary Base58 syntax validation.
    const validSignature =
        /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(signature);

    if (!validSignature) {
        return NextResponse.json(
            { error: "Invalid Solana transaction signature" },
            { status: 400 }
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
                        commitment: "confirmed",
                        maxSupportedTransactionVersion: 1,
                    },
                ],
            }),

            cache: "no-store",
            signal: AbortSignal.timeout(15000),
        });

        if (response.status === 429) {
            return NextResponse.json(
                {
                    error:
                        "RPC rate limit reached. Try again shortly.",
                },
                { status: 429 }
            );
        }

        if (!response.ok) {
            return NextResponse.json(
                { error: "Solana RPC request failed" },
                { status: 502 }
            );
        }

        const data: RpcResponse = await response.json();

        if (data.error) {
            return NextResponse.json(
                {
                    error: `Solana RPC error (${data.error.code})`,
                },
                { status: 502 }
            );
        }

        if (!data.result) {
            return NextResponse.json(
                {
                    error:
                        "Transaction not found or unavailable from this RPC provider",
                },
                { status: 404 }
            );
        }

        const transaction = data.result;
        const meta = transaction.meta;

        if (!meta) {
            return NextResponse.json(
                { error: "Transaction metadata is unavailable" },
                { status: 422 }
            );
        }

        return NextResponse.json({
            schema_version: 1,
            source: "solana-rpc",
            network: "mainnet",
            signature,
            slot: transaction.slot,
            block_time: transaction.blockTime ?? null,
            version: transaction.version ?? "legacy",
            execution_success: meta.err === null,
            execution_error: meta.err,
            fee_lamports: meta.fee,
            runtime_compute_units:
                meta.computeUnitsConsumed ?? null,
            logs: meta.logMessages ?? null,
        });
    } catch {
        return NextResponse.json(
            {
                error:
                    "Unable to retrieve transaction from Solana RPC",
            },
            { status: 502 }
        );
    }
}
