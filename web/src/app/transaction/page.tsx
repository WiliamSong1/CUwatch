
"use client";

import { useState } from "react";
import Link from "next/link";

import {
    Activity,
    Search,
    ArrowLeft,
    AlertTriangle,
    Cpu,
    GitBranch,
    Layers,
} from "lucide-react";

import {
    analyzeTransaction,
    type TransactionData,
} from "../../lib/transaction-logs";

import {
    flattenInvocations,
    programLabel,
    buildFlameFrames,
    aggregatePrograms,
} from "../../lib/profiles";

function formatCU(value: number | null) {
    return value === null
        ? "Unknown"
        : `${value.toLocaleString()} CU`;
}

const COLORS = [
    "#7c3aed",
    "#0f766e",
    "#2563eb",
    "#b45309",
    "#be185d",
];

function programColor(id: string) {
    let hash = 0;

    for (const char of id) {
        hash =
            (Math.imul(hash, 31) +
                char.charCodeAt(0)) >>> 0;
    }

    return COLORS[hash % COLORS.length];
}

export default function TransactionPage() {
    const [signature, setSignature] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [transaction, setTransaction] =
        useState<TransactionData | null>(null);

    const [selectedId, setSelectedId] =
        useState("0");

    const analysis = transaction
        ? analyzeTransaction(transaction)
        : null;

    const frames = analysis
        ? buildFlameFrames(analysis.profile)
        : [];

    const invocations = analysis
        ? flattenInvocations(analysis.profile)
        : [];

    const programs = analysis
        ? aggregatePrograms(analysis.profile)
        : [];

    const selected = invocations.find(
        (item) => item.id === selectedId
    )?.invocation;

    async function fetchTransaction() {
        if (!signature.trim() || loading) return;

        setLoading(true);
        setError("");
        setTransaction(null);

        try {
            const response = await fetch(
                "/api/transaction",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                    },

                    body: JSON.stringify({
                        signature: signature.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error ?? "Transaction request failed"
                );
            }

            setTransaction(data);
            setSelectedId("0");
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to analyze transaction"
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="min-h-screen bg-[#09090b] text-zinc-100">
            <header className="border-b border-zinc-800">
                <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
                    <Link
                        href="/"
                        className="flex items-center gap-2"
                    >
                        <Activity className="h-7 w-7 text-violet-400" />

                        <span className="text-xl font-semibold">
              CUWatch
            </span>
                    </Link>

                    <Link
                        href="/"
                        className="flex items-center gap-2 text-sm text-zinc-400"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Home
                    </Link>
                </nav>
            </header>

            <div className="mx-auto max-w-6xl px-6 py-16">
                <p className="mb-4 font-mono text-xs text-violet-400">
                    MAINNET TRANSACTION INTELLIGENCE
                </p>

                <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                    Analyze a Solana transaction.
                </h1>

                <p className="mt-5 max-w-2xl text-zinc-400">
                    Explore nested program invocations,
                    compute consumption, and historical
                    execution logs directly from Solana.
                </p>

                <form
                    className="mt-8 flex flex-wrap gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void fetchTransaction();
                    }}
                >
                    <input
                        aria-label="Transaction signature"
                        placeholder="Paste a transaction signature..."
                        value={signature}
                        onChange={(event) =>
                            setSignature(event.target.value)
                        }
                        maxLength={88}
                        className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 font-mono text-sm outline-none focus:border-violet-400"
                    />

                    <button
                        type="submit"
                        disabled={
                            loading || !signature.trim()
                        }
                        className="flex items-center gap-2 rounded-lg bg-violet-400 px-5 py-3 font-medium text-zinc-950 disabled:opacity-40"
                    >
                        <Search className="h-4 w-4" />

                        {loading
                            ? "Analyzing..."
                            : "Analyze transaction"}
                    </button>
                </form>

                {error && (
                    <div
                        role="alert"
                        className="mt-6 rounded-lg border border-rose-500/30 p-4 text-rose-400"
                    >
                        {error}
                    </div>
                )}

                {transaction && analysis && (
                    <div className="mt-10 space-y-6">
                        <section className="rounded-xl border border-zinc-800 p-5">
                            <p className="font-mono text-xs text-violet-400">
                                TRANSACTION DETAILS
                            </p>

                            <p className="mt-3 break-all font-mono text-sm">
                                {transaction.signature}
                            </p>

                            <p className="mt-3 text-sm text-zinc-400">
                                Slot: {transaction.slot.toLocaleString()}
                                {" · "}
                                {transaction.execution_success
                                    ? "Success"
                                    : "Failed"}
                            </p>

                            <a
                                href={`https://explorer.solana.com/tx/${transaction.signature}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-4 inline-block text-sm text-violet-400"
                            >
                                View on Solana Explorer
                            </a>
                        </section>

                        <div className="grid gap-4 sm:grid-cols-3">
                            {[
                                {
                                    label: "Transaction compute",
                                    value: formatCU(
                                        transaction.runtime_compute_units
                                    ),
                                    icon: Cpu,
                                },
                                {
                                    label: "Completed invocations",
                                    value:
                                    analysis.profile.invocation_count,
                                    icon: GitBranch,
                                },
                                {
                                    label: "Maximum observed depth",
                                    value: analysis.profile.max_depth,
                                    icon: Layers,
                                },
                            ].map((item) => {
                                const Icon = item.icon;

                                return (
                                    <div
                                        key={item.label}
                                        className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
                                    >
                                        <Icon className="mb-4 h-5 w-5 text-violet-400" />

                                        <p className="text-sm text-zinc-400">
                                            {item.label}
                                        </p>

                                        <p className="mt-2 font-mono text-2xl">
                                            {item.value}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>

                        {analysis.warnings.length > 0 && (
                            <section className="rounded-xl border border-amber-500/30 p-5">
                                <div className="flex items-center gap-3 text-amber-400">
                                    <AlertTriangle className="h-5 w-5" />

                                    <h2>Attribution warnings</h2>
                                </div>

                                <ul className="mt-4 space-y-2 text-sm text-zinc-400">
                                    {analysis.warnings.map(
                                        (warning, index) => (
                                            <li key={index}>
                                                {warning}
                                            </li>
                                        )
                                    )}
                                </ul>
                            </section>
                        )}

                        <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                            <h2 className="font-semibold">
                                Compute accounting
                            </h2>

                            <dl className="mt-5 space-y-3 font-mono text-sm">
                                <div className="flex justify-between">
                                    <dt className="text-zinc-400">
                                        Transaction compute
                                    </dt>

                                    <dd>
                                        {formatCU(
                                            transaction.runtime_compute_units
                                        )}
                                    </dd>
                                </div>

                                <div className="flex justify-between">
                                    <dt className="text-zinc-400">
                                        Logged root compute
                                    </dt>

                                    <dd>
                                        {formatCU(
                                            analysis.profile.total_cu
                                        )}
                                    </dd>
                                </div>

                                <div className="flex justify-between">
                                    <dt className="text-zinc-400">
                                        Accounting difference
                                    </dt>

                                    <dd>
                                        {formatCU(
                                            analysis.unaccounted_compute
                                        )}
                                    </dd>
                                </div>
                            </dl>
                        </section>

                        <section className="rounded-xl border border-zinc-800 p-6">
                            <h2 className="mb-6 font-semibold">
                                Compute flame graph
                            </h2>

                            {frames.length > 0 ? (
                                <div className="overflow-x-auto">
                                    <div
                                        className="relative min-w-[500px]"
                                        style={{
                                            height:
                                                analysis.profile.max_depth *
                                                48,
                                        }}
                                    >
                                        {frames.map((frame) => (
                                            <button
                                                type="button"
                                                key={frame.id}
                                                onClick={() =>
                                                    setSelectedId(frame.id)
                                                }
                                                aria-pressed={
                                                    selectedId === frame.id
                                                }
                                                title={frame.invocation.program_id}
                                                className="absolute overflow-hidden rounded border border-zinc-950 px-2 text-left text-xs text-white hover:brightness-125"
                                                style={{
                                                    left: `${frame.x}%`,
                                                    width: `${frame.width}%`,
                                                    top:
                                                        (frame.depth - 1) * 48,
                                                    height: 44,
                                                    backgroundColor:
                                                        programColor(
                                                            frame.invocation.program_id
                                                        ),
                                                }}
                                            >
                        <span className="block truncate">
                          {programLabel(
                              frame.invocation.program_id
                          )}
                        </span>

                                                <span className="block truncate font-mono">
                          {formatCU(
                              frame.invocation.inclusive_cu
                          )}
                        </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-zinc-400">
                                    A proportional flame graph is
                                    unavailable because compute attribution
                                    is incomplete. Inspect the invocation
                                    tree instead.
                                </p>
                            )}

                            <p className="mt-4 text-xs text-zinc-500">
                                Widths represent logged compute,
                                not elapsed time.
                            </p>
                        </section>

                        {selected && (
                            <section className="rounded-xl border border-violet-500/30 p-6">
                                <h2 className="font-semibold">
                                    {programLabel(selected.program_id)}
                                </h2>

                                <p className="mt-2 break-all font-mono text-xs text-zinc-500">
                                    {selected.program_id}
                                </p>

                                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                                    {[
                                        [
                                            "Inclusive",
                                            formatCU(selected.inclusive_cu),
                                        ],
                                        [
                                            "Exclusive",
                                            formatCU(selected.exclusive_cu),
                                        ],
                                        ["Depth", selected.depth],
                                    ].map(([label, value]) => (
                                        <div key={label}>
                                            <p className="text-sm text-zinc-500">
                                                {label}
                                            </p>

                                            <p className="mt-1 font-mono text-lg">
                                                {value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        <section className="rounded-xl border border-zinc-800 p-6">
                            <h2 className="mb-5 font-semibold">
                                Invocation tree
                            </h2>

                            <div className="max-h-[500px] space-y-2 overflow-auto">
                                {invocations.map(({ id, invocation }) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => setSelectedId(id)}
                                        className={`flex w-full items-center justify-between gap-3 rounded border py-3 pr-4 text-left text-sm ${
                                            selectedId === id
                                                ? "border-violet-400"
                                                : "border-zinc-800"
                                        }`}
                                        style={{
                                            paddingLeft:
                                                12 +
                                                (invocation.depth - 1) * 18,
                                        }}
                                    >
                    <span>
                      {invocation.depth > 1
                          ? "└ "
                          : ""}

                        {programLabel(
                            invocation.program_id
                        )}
                    </span>

                                        <span className="font-mono text-xs">
                      {formatCU(
                          invocation.inclusive_cu
                      )}
                    </span>
                                    </button>
                                ))}

                                {invocations.length === 0 && (
                                    <p className="text-sm text-zinc-500">
                                        No completed invocations available.
                                    </p>
                                )}
                            </div>
                        </section>

                        <section className="rounded-xl border border-zinc-800 p-6">
                            <h2 className="mb-5 font-semibold">
                                Compute by program
                            </h2>

                            <p className="mb-5 text-xs text-zinc-500">
                                Exclusive compute from recovered
                                invocations. Incomplete traces may
                                omit program costs.
                            </p>

                            <div className="space-y-4">
                                {programs.map((program) => (
                                    <div
                                        key={program.program_id}
                                        className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-3"
                                    >
                                        <div>
                                            <p className="text-sm">
                                                {programLabel(
                                                    program.program_id
                                                )}
                                            </p>

                                            <p className="mt-1 text-xs text-zinc-500">
                                                {program.invocations} calls
                                            </p>
                                        </div>

                                        <span className="font-mono text-sm">
                      {formatCU(
                          program.exclusive_cu
                      )}
                    </span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        <section className="rounded-xl border border-zinc-800 p-6">
                            <h2 className="mb-5 font-semibold">
                                Raw runtime logs
                            </h2>

                            <pre className="max-h-[500px] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-400">
                {transaction.logs?.join("\n") ??
                    "Runtime logs unavailable"}
              </pre>
                        </section>
                    </div>
                )}
            </div>
        </main>
    );
}
