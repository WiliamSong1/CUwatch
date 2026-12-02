
"use client";

import { useEffect, useState } from "react";

import {
    useRouter,
    useSearchParams,
} from "next/navigation";
import Link from "next/link";

import {
    Activity,
    Search,
    ArrowLeft,
    AlertTriangle,
    Cpu,
    GitBranch,
    Layers,
    Link2,
    Check,
} from "lucide-react";

import {
    calculateCoverage,
    buildPartialFlameFrames,
} from "../lib/compute-coverage";

import {
    analyzeTransaction,
    type TransactionData,
} from "../lib/transaction-logs";

import {
    flattenInvocations,
    programLabel,
    aggregatePrograms,
} from "../lib/profiles";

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


interface TransactionRequestState {
    signature: string;
    attempt: number;
    transaction: TransactionData | null;
    error: string;
}

function useTransaction(
    signature: string,
    attempt: number
) {
    const [result, setResult] =
        useState<TransactionRequestState | null>(null);

    useEffect(() => {
        if (!signature) return;

        const controller = new AbortController();

        async function loadTransaction() {
            try {
                const response = await fetch(
                    "/api/transaction",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json",
                        },

                        body: JSON.stringify({
                            signature,
                        }),

                        signal: controller.signal,
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error ?? "Transaction request failed"
                    );
                }

                if (data.signature !== signature) {
                    throw new Error(
                        "Transaction response signature mismatch"
                    );
                }

                if (!controller.signal.aborted) {
                    setResult({
                        signature,
                        attempt,
                        transaction: data as TransactionData,
                        error: "",
                    });
                }
            } catch (error) {
                if (controller.signal.aborted) return;

                setResult({
                    signature,
                    attempt,
                    transaction: null,
                    error:
                        error instanceof Error
                            ? error.message
                            : "Unable to analyze transaction",
                });
            }
        }

        void loadTransaction();

        return () => {
            controller.abort();
        };
    }, [signature, attempt]);

    const current =
        result?.signature === signature &&
        result.attempt === attempt
            ? result
            : null;

    return {
        transaction: signature
            ? current?.transaction ?? null
            : null,

        error: signature
            ? current?.error ?? ""
            : "",

        loading: Boolean(signature && !current),
    };
}


function programColor(id: string) {
    let hash = 0;

    for (const char of id) {
        hash =
            (Math.imul(hash, 31) +
                char.charCodeAt(0)) >>> 0;
    }

    return COLORS[hash % COLORS.length];
}
const EXAMPLE_SIGNATURE =
    "CU32ikHZDJTuxTj21yzn748vMPa3h9bzMUcAvtuc8KT5TBRkGFk2jjByz8KrzLYuPWpNbZBmnhA4AbK5W8GzXFp";
export default function TransactionAnalyzer() {

    const router = useRouter();
    const searchParams = useSearchParams();

    const activeSignature =
        searchParams.get("signature")?.trim() ?? "";

    const [draft, setDraft] = useState<{
        activeSignature: string;
        value: string;
    } | null>(null);

    const signature =
        draft?.activeSignature === activeSignature
            ? draft.value
            : activeSignature;

    function setSignature(value: string) {
        setDraft({
            activeSignature,
            value,
        });
    }

    const [attempt, setAttempt] = useState(0);

    const {
        transaction,
        loading,
        error,
    } = useTransaction(
        activeSignature,
        attempt
    );

    const [selection, setSelection] = useState({
        signature: "",
        id: "0",
    });

    const selectedId =
        selection.signature === activeSignature
            ? selection.id
            : "0";

    function setSelectedId(id: string) {
        setSelection({
            signature: activeSignature,
            id,
        });
    }

    const [copyFeedback, setCopyFeedback] =
        useState("");

    const analysis = transaction
        ? analyzeTransaction(transaction)
        : null;

    const coverage =
        analysis && transaction
            ? calculateCoverage(
                analysis.profile,
                transaction.runtime_compute_units
            )
            : null;

    const frames =
        analysis && transaction
            ? buildPartialFlameFrames(
                analysis.profile,
                transaction.runtime_compute_units
            )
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


    function fetchTransaction() {
        const nextSignature = signature.trim();

        if (!nextSignature) return;

        setCopyFeedback("");

        if (nextSignature === activeSignature) {
            // Retry the current transaction.
            setAttempt((previous) => previous + 1);
            return;
        }

        const params = new URLSearchParams();

        params.set("signature", nextSignature);

        router.push(
            `/transaction?${params.toString()}`,
            { scroll: false }
        );

        setDraft(null);
    }

    async function copyShareLink() {
        if (!transaction) return;

        const url = new URL(
            "/transaction",
            window.location.origin
        );

        url.searchParams.set(
            "signature",
            transaction.signature
        );

        try {
            await navigator.clipboard.writeText(
                url.toString()
            );

            setCopyFeedback("Link copied!");
        } catch {
            setCopyFeedback(
                "Unable to copy. Copy the browser URL instead."
            );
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
                        fetchTransaction();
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

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
  <span className="text-zinc-500">
  Don&apos;t have a transaction signature?
</span>

                        <button
                            type="button"
                            onClick={() => {
                                setDraft(null);
                                setCopyFeedback("");

                                if (activeSignature === EXAMPLE_SIGNATURE) {
                                    setAttempt((previous) => previous + 1);
                                } else {
                                    router.push(
                                        `/transaction?signature=${encodeURIComponent(
                                            EXAMPLE_SIGNATURE
                                        )}`,
                                        { scroll: false }
                                    );
                                }
                            }}
                            className="font-medium text-violet-400 transition-colors hover:text-violet-300"
                        >
                            Try an example transaction →
                        </button>
                    </div>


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
                    {activeSignature && (
                        <button
                            type="button"
                            onClick={() => {
                                setDraft(null);
                                setCopyFeedback("");
                                router.push("/transaction");
                            }}
                            className="rounded-lg border border-zinc-700 px-4 py-3 text-sm text-zinc-400 hover:text-white"
                        >
                            Clear
                        </button>
                    )}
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

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p className="font-mono text-xs text-violet-400">
                                    TRANSACTION DETAILS
                                </p>

                                <button
                                    type="button"
                                    onClick={() => void copyShareLink()}
                                    className="flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 transition-colors hover:border-violet-400 hover:text-violet-400"
                                >
                                    {copyFeedback === "Link copied!" ? (
                                        <Check className="h-4 w-4 text-emerald-400" />
                                    ) : (
                                        <Link2 className="h-4 w-4" />
                                    )}

                                    {copyFeedback === "Link copied!"
                                        ? "Copied!"
                                        : "Copy share link"}
                                </button>
                            </div>

                            {copyFeedback && (
                                <p
                                    role="status"
                                    className="mt-3 text-xs text-zinc-400"
                                >
                                    {copyFeedback}
                                </p>
                            )}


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

                        {coverage && (
                            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                                <h2 className="font-semibold">
                                    Compute coverage
                                </h2>

                                <p className="mt-2 text-sm text-zinc-500">
                                    Non-overlapping compute measurements
                                    recovered from runtime logs.
                                </p>

                                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                                    <div className="rounded-lg border border-zinc-800 p-4">
                                        <p className="text-xs text-zinc-500">
                                            Measured compute
                                        </p>

                                        <p className="mt-2 font-mono text-xl text-violet-400">
                                            {formatCU(coverage.measured_cu)}
                                        </p>
                                    </div>

                                    <div className="rounded-lg border border-zinc-800 p-4">
                                        <p className="text-xs text-zinc-500">
                                            Uncovered difference
                                        </p>

                                        <p className="mt-2 font-mono text-xl text-amber-400">
                                            {formatCU(coverage.uncovered_cu)}
                                        </p>
                                    </div>

                                    <div className="rounded-lg border border-zinc-800 p-4">
                                        <p className="text-xs text-zinc-500">
                                            Compute coverage
                                        </p>

                                        <p className="mt-2 font-mono text-xl">
                                            {coverage.coverage_percent === null
                                                ? "Unknown"
                                                : `${coverage.coverage_percent.toFixed(2)}%`}
                                        </p>
                                    </div>
                                </div>

                                {coverage.coverage_percent !== null && (
                                    <div className="mt-6">
                                        <div className="h-4 overflow-hidden rounded-full bg-amber-500/30">
                                            <div
                                                className="h-full rounded-full bg-violet-400"
                                                style={{
                                                    width: `${coverage.coverage_percent}%`,
                                                }}
                                            />
                                        </div>

                                        <div className="mt-3 flex justify-between text-xs">
          <span className="text-violet-400">
            Measured coverage
          </span>

                                            <span className="text-amber-400">
            Uncovered
          </span>
                                        </div>
                                    </div>
                                )}

                                {coverage.inconsistent && (
                                    <p className="mt-4 text-sm text-rose-400">
                                        Recovered compute exceeds the reported
                                        transaction total. Proportional visualization
                                        is disabled.
                                    </p>
                                )}

                                <p className="mt-5 text-xs leading-relaxed text-zinc-500">
                                    Coverage measures known inclusive compute
                                    without double-counting nested invocations.
                                    High coverage does not guarantee complete
                                    exclusive attribution to individual programs.
                                </p>
                            </section>
                        )}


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
                                    No reliable proportional graph can be generated
                                    from the available measurements. Inspect the
                                    invocation tree and raw runtime logs instead.
                                </p>
                            )}

                            <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                                Frame widths are proportional to total
                                transaction compute. Unknown invocations
                                have no assigned width. Empty space may
                                represent uncovered compute or parent-side
                                consumption. Horizontal position does not
                                represent elapsed time.
                            </p>

                            {!analysis.profile.complete_attribution && (
                                <p className="mt-3 text-sm text-amber-400">
                                    Partial visualization — some invocation
                                    measurements are unavailable.
                                </p>
                            )}
                        </section>

                        {coverage &&
                            coverage.missing_measurements.length > 0 && (
                                <section className="rounded-xl border border-amber-500/20 bg-zinc-900/40 p-6">
                                    <h2 className="font-semibold text-amber-400">
                                        Missing compute measurements
                                    </h2>

                                    <p className="mt-2 text-sm text-zinc-500">
                                        These invocations do not have sufficient
                                        runtime measurements for complete attribution.
                                    </p>

                                    <div className="mt-5 max-h-[400px] space-y-3 overflow-auto">
                                        {coverage.missing_measurements.map(
                                            (item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    onClick={() => setSelectedId(item.id)}
                                                    className="w-full rounded-lg border border-zinc-800 p-4 text-left hover:bg-zinc-800/50"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {programLabel(item.program_id)}
                </span>

                                                        <span className="font-mono text-xs text-zinc-500">
                  Depth {item.depth}
                </span>
                                                    </div>

                                                    <p className="mt-2 break-all font-mono text-xs text-zinc-500">
                                                        {item.program_id}
                                                    </p>

                                                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-amber-400">
                                                        {item.missing_inclusive && (
                                                            <span className="rounded border border-amber-500/20 px-2 py-1">
                    Inclusive CU unavailable
                  </span>
                                                        )}

                                                        {item.missing_exclusive && (
                                                            <span className="rounded border border-amber-500/20 px-2 py-1">
                    Exclusive CU unavailable
                  </span>
                                                        )}
                                                    </div>
                                                </button>
                                            )
                                        )}
                                    </div>
                                </section>
                            )}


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
