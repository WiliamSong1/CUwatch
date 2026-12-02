
"use client";

import { useState } from "react";

import {
    Upload,
    Download,
    Activity,
    Cpu,
    Layers,
    GitBranch,
    ShieldCheck,
    AlertTriangle,
} from "lucide-react";

import demo from "../../public/profiles/cpi-double.json";

import {
    validateProfile,
    buildFlameFrames,
    aggregatePrograms,
    flattenInvocations,
    programLabel,
    type ScenarioProfile,
} from "../lib/profiles";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const FRAME_HEIGHT = 48;

const COLORS = [
    "#7c3aed",
    "#0f766e",
    "#2563eb",
    "#b45309",
    "#be185d",
    "#475569",
];

const DEFAULT_PROFILE = validateProfile(demo);

function formatCU(value: number | null): string {
    return value === null
        ? "Unknown"
        : `${value.toLocaleString()} CU`;
}

function colorForProgram(id: string): string {
    let hash = 0;

    for (let i = 0; i < id.length; i++) {
        hash = (
            Math.imul(hash, 31) + id.charCodeAt(i)
        ) >>> 0;
    }

    return COLORS[hash % COLORS.length];
}

function downloadProfile(
    profile: ScenarioProfile
) {
    const blob = new Blob(
        [JSON.stringify(profile, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "cuwatch-profile.json";

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}

export default function ExecutionProfiler() {
    const [profile, setProfile] =
        useState<ScenarioProfile>(DEFAULT_PROFILE);

    const [selectedId, setSelectedId] =
        useState("0");

    const [filename, setFilename] =
        useState("cpi-double.json");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [logSearch, setLogSearch] = useState("");

    const frames = buildFlameFrames(profile.profile);

    const invocations =
        flattenInvocations(profile.profile);

    const programs =
        aggregatePrograms(profile.profile);

    const selected =
        invocations.find(
            (item) => item.id === selectedId
        )?.invocation ?? invocations[0].invocation;

    const total = profile.profile.total_cu;

    const selectedShare =
        total !== null &&
        total > 0 &&
        selected.exclusive_cu !== null
            ? (selected.exclusive_cu / total) * 100
            : null;

    const filteredLogs = profile.logs
        .map((message, index) => ({
            message,
            line: index + 1,
        }))
        .filter((log) =>
            log.message
                .toLowerCase()
                .includes(logSearch.toLowerCase())
        );

    async function uploadProfile(file: File) {
        setLoading(true);
        setError("");

        try {
            if (file.size > MAX_FILE_SIZE) {
                throw new Error(
                    "Profile exceeds the 5 MB file limit"
                );
            }

            const contents = await file.text();

            const input: unknown = JSON.parse(contents);

            const validated = validateProfile(input);

            setProfile(validated);
            setFilename(file.name);
            setSelectedId("0");
            setLogSearch("");
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Invalid execution profile"
            );
        } finally {
            setLoading(false);
        }
    }

    function resetDemo() {
        setProfile(DEFAULT_PROFILE);
        setFilename("cpi-double.json");
        setSelectedId("0");
        setLogSearch("");
        setError("");
    }

    return (
        <div className="space-y-6">
            {/* Profile controls */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="font-mono text-xs text-zinc-500">
                            ACTIVE PROFILE
                        </p>

                        <h2 className="mt-2 break-all font-semibold">
                            {filename}
                        </h2>

                        <p className="mt-1 text-sm text-zinc-400">
                            {profile.program} / {profile.scenario}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-violet-400 px-4 py-2.5 text-sm font-medium text-zinc-950 hover:bg-violet-300 focus-within:ring-2 focus-within:ring-violet-200">
                            <Upload className="h-4 w-4" />

                            {loading
                                ? "Loading..."
                                : "Upload profile"}

                            <input
                                type="file"
                                accept=".json,application/json"
                                disabled={loading}
                                className="sr-only"
                                onChange={(event) => {
                                    const file =
                                        event.target.files?.[0];

                                    if (file) {
                                        void uploadProfile(file);
                                    }

                                    event.target.value = "";
                                }}
                            />
                        </label>

                        <button
                            type="button"
                            disabled={loading}
                            onClick={resetDemo}
                            className="rounded-lg border border-zinc-700 px-4 py-2.5 text-sm hover:bg-zinc-800 disabled:opacity-50"
                        >
                            Reset demo
                        </button>

                        <button
                            type="button"
                            onClick={() =>
                                downloadProfile(profile)
                            }
                            className="flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-2.5 text-sm hover:bg-zinc-800"
                        >
                            <Download className="h-4 w-4" />
                            Export JSON
                        </button>
                    </div>
                </div>

                <p className="mt-4 text-xs text-zinc-500">
                    CUWatch execution profiles, up to 5 MB.
                    Files are processed locally in your browser.
                </p>

                {error && (
                    <p
                        role="alert"
                        className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-sm text-rose-400"
                    >
                        {error}. Previous profile retained.
                    </p>
                )}
            </section>

            {/* Summary cards */}

            <div className="grid gap-4 sm:grid-cols-3">
                {[
                    {
                        label: "Runtime compute",
                        value:
                            profile.runtime_compute_units.toLocaleString(),
                        icon: Cpu,
                    },
                    {
                        label: "Invocations",
                        value:
                        profile.profile.invocation_count,
                        icon: GitBranch,
                    },
                    {
                        label: "Maximum depth",
                        value: profile.profile.max_depth,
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

                            <p className="mt-2 font-mono text-3xl">
                                {item.value}
                            </p>
                        </div>
                    );
                })}
            </div>

            {/* Accounting status */}

            <div className="rounded-xl border border-zinc-800 p-5">
                {profile.accounting_matches === true &&
                profile.profile.complete_attribution ? (
                    <div className="flex items-center gap-3 text-emerald-400">
                        <ShieldCheck className="h-5 w-5 shrink-0" />
                        <span>
              Runtime and logged compute match.
              Complete log-based attribution.
            </span>
                    </div>
                ) : (
                    <div className="flex items-center gap-3 text-amber-400">
                        <AlertTriangle className="h-5 w-5 shrink-0" />
                        <span>
              Compute attribution is incomplete
              or runtime accounting differs.
            </span>
                    </div>
                )}

                <p className="mt-3 font-mono text-xs text-zinc-500">
                    Logged compute:{" "}
                    {formatCU(total)}
                    {" | "}
                    Execution: {profile.execution_result}
                </p>
            </div>

            {/* Interactive flame graph */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <div className="mb-6 flex items-center gap-3">
                    <Activity className="h-5 w-5 text-violet-400" />

                    <h2 className="font-semibold">
                        Compute flame graph
                    </h2>
                </div>

                {frames.length > 0 ? (
                    <div className="overflow-x-auto">
                        <div
                            className="relative min-w-[550px]"
                            style={{
                                height:
                                    profile.profile.max_depth *
                                    FRAME_HEIGHT,
                            }}
                        >
                            {frames.map((frame) => {
                                const node = frame.invocation;

                                const label = programLabel(
                                    node.program_id,
                                    profile
                                );

                                return (
                                    <button
                                        type="button"
                                        key={frame.id}
                                        onClick={() =>
                                            setSelectedId(frame.id)
                                        }
                                        aria-label={`${label}, ${formatCU(node.inclusive_cu)}`}
                                        aria-pressed={
                                            selectedId === frame.id
                                        }
                                        title={`${node.program_id}\nInclusive: ${formatCU(node.inclusive_cu)}\nExclusive: ${formatCU(node.exclusive_cu)}`}
                                        className={`absolute overflow-hidden rounded-md border px-2 text-left text-white ${
                                            selectedId === frame.id
                                                ? "z-10 border-white ring-1 ring-white"
                                                : "border-zinc-950 hover:brightness-125"
                                        }`}
                                        style={{
                                            left: `${frame.x}%`,
                                            width: `${frame.width}%`,
                                            top:
                                                (frame.depth - 1) *
                                                FRAME_HEIGHT,
                                            height: FRAME_HEIGHT - 4,
                                            backgroundColor: node.success
                                                ? colorForProgram(
                                                    node.program_id
                                                )
                                                : "#991b1b",
                                        }}
                                    >
                    <span className="block truncate text-xs font-semibold">
                      {label}
                    </span>

                                        <span className="block truncate font-mono text-[11px]">
                      {formatCU(node.inclusive_cu)}
                    </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-lg border border-zinc-800 p-5 text-sm text-zinc-400">
                        A proportional flame graph is unavailable
                        because compute measurements are missing
                        or the total is zero. Inspect the
                        invocation tree below instead.
                    </div>
                )}

                <p className="mt-5 text-xs leading-relaxed text-zinc-500">
                    Frame widths represent inclusive compute
                    consumption, not elapsed time. Empty space
                    beneath a parent represents compute not
                    attributed to its children. Select a frame
                    to inspect its details.
                </p>
            </section>

            {/* Selected invocation */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <p className="font-mono text-xs text-violet-400">
                    SELECTED INVOCATION
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-semibold">
                        {programLabel(
                            selected.program_id,
                            profile
                        )}
                    </h2>

                    <span
                        className={`font-mono text-xs ${
                            selected.success
                                ? "text-emerald-400"
                                : "text-rose-400"
                        }`}
                    >
            {selected.success
                ? "SUCCESS"
                : "FAILED"}
          </span>
                </div>

                <p className="mt-2 break-all font-mono text-xs text-zinc-500">
                    {selected.program_id}
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                        [
                            "Inclusive compute",
                            formatCU(selected.inclusive_cu),
                        ],
                        [
                            "Exclusive compute",
                            formatCU(selected.exclusive_cu),
                        ],
                        ["Depth", selected.depth],
                        [
                            "Direct children",
                            selected.children.length,
                        ],
                    ].map(([label, value]) => (
                        <div
                            key={label}
                            className="rounded-lg border border-zinc-800 p-4"
                        >
                            <p className="text-xs text-zinc-500">
                                {label}
                            </p>

                            <p className="mt-2 font-mono text-lg">
                                {value}
                            </p>
                        </div>
                    ))}
                </div>

                {selectedShare !== null && (
                    <div className="mt-6">
                        <div className="flex justify-between text-sm">
              <span className="text-zinc-400">
                Share of total exclusive compute
              </span>

                            <span className="font-mono text-violet-400">
                {selectedShare.toFixed(2)}%
              </span>
                        </div>

                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800">
                            <div
                                className="h-full rounded-full bg-violet-400"
                                style={{
                                    width: `${selectedShare}%`,
                                }}
                            />
                        </div>
                    </div>
                )}
            </section>

            {/* Invocation tree */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <h2 className="mb-5 font-semibold">
                    Invocation tree
                </h2>

                <div className="max-h-[500px] space-y-2 overflow-auto">
                    {invocations.map((item) => {
                        const node = item.invocation;

                        return (
                            <button
                                type="button"
                                key={item.id}
                                onClick={() =>
                                    setSelectedId(item.id)
                                }
                                aria-pressed={
                                    selectedId === item.id
                                }
                                className={`flex w-full min-w-[340px] items-center justify-between gap-3 rounded-lg border py-3 pr-4 text-left text-sm ${
                                    selectedId === item.id
                                        ? "border-violet-500/50 bg-violet-500/10"
                                        : "border-zinc-800 hover:bg-zinc-800/50"
                                }`}
                                style={{
                                    paddingLeft:
                                        16 + (node.depth - 1) * 18,
                                }}
                            >
                <span className="flex items-center gap-2">
                  {node.depth > 1 && (
                      <span className="text-zinc-600">
                      └
                    </span>
                  )}

                    <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                            backgroundColor:
                                colorForProgram(
                                    node.program_id
                                ),
                        }}
                    />

                  <span>
                    {programLabel(
                        node.program_id,
                        profile
                    )}
                  </span>
                </span>

                                <span className="whitespace-nowrap font-mono text-xs text-zinc-400">
                  {formatCU(node.inclusive_cu)}
                </span>
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Aggregate compute by program */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <h2 className="font-semibold">
                    Compute by program
                </h2>

                <p className="mt-2 text-sm text-zinc-500">
                    Exclusive compute is aggregated across all
                    invocations of each program to avoid
                    double-counting nested calls.
                </p>

                <div className="mt-6 space-y-5">
                    {programs.map((program) => {
                        const share =
                            total !== null &&
                            total > 0 &&
                            program.exclusive_cu !== null
                                ? (program.exclusive_cu / total) *
                                100
                                : null;

                        return (
                            <div key={program.program_id}>
                                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                                    <div>
                                        <p className="font-medium">
                                            {programLabel(
                                                program.program_id,
                                                profile
                                            )}
                                        </p>

                                        <p className="mt-1 text-xs text-zinc-500">
                                            {program.invocations} calls
                                            {" · "}
                                            {program.failed_invocations} failed
                                        </p>
                                    </div>

                                    <div className="text-right font-mono">
                                        <p>
                                            {formatCU(
                                                program.exclusive_cu
                                            )}
                                        </p>

                                        <p className="mt-1 text-xs text-zinc-500">
                                            {share === null
                                                ? "Unknown share"
                                                : `${share.toFixed(2)}%`}
                                        </p>
                                    </div>
                                </div>

                                {share !== null && (
                                    <div className="mt-3 h-3 overflow-hidden rounded-full bg-zinc-800">
                                        <div
                                            className="h-full rounded-full"
                                            style={{
                                                width: `${Math.min(share, 100)}%`,
                                                backgroundColor:
                                                    colorForProgram(
                                                        program.program_id
                                                    ),
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* Raw runtime logs */}

            <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="font-semibold">
                        Runtime logs ({profile.logs.length})
                    </h2>

                    <input
                        type="search"
                        aria-label="Search runtime logs"
                        placeholder="Filter runtime logs..."
                        value={logSearch}
                        onChange={(event) =>
                            setLogSearch(event.target.value)
                        }
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2 text-sm outline-none focus:border-violet-400"
                    />
                </div>

                <div className="mt-6 max-h-[400px] overflow-auto rounded-lg border border-zinc-800 bg-zinc-950 p-4">
                    {filteredLogs.slice(0, 2000).map((log) => (
                        <div
                            key={log.line}
                            className="flex gap-4 py-1 font-mono text-xs leading-relaxed"
                        >
              <span className="w-8 shrink-0 text-right text-zinc-600">
                {log.line}
              </span>

                            <span
                                className={`whitespace-pre-wrap break-all ${
                                    log.message.includes(" consumed ")
                                        ? "text-violet-400"
                                        : log.message.includes(" failed:")
                                            ? "text-rose-400"
                                            : "text-zinc-400"
                                }`}
                            >
                {log.message}
              </span>
                        </div>
                    ))}

                    {filteredLogs.length === 0 && (
                        <p className="text-sm text-zinc-500">
                            No matching runtime logs.
                        </p>
                    )}

                    {filteredLogs.length > 2000 && (
                        <p className="mt-3 text-xs text-zinc-500">
                            Showing the first 2,000 matching logs.
                            Export JSON for the complete log set.
                        </p>
                    )}
                </div>
            </section>

            {/* Profile provenance */}

            <section className="rounded-xl border border-zinc-800 p-5">
                <h2 className="font-semibold">
                    Profile provenance
                </h2>

                <dl className="mt-4 space-y-4 text-sm">
                    {[
                        ["Engine", profile.engine],
                        [
                            "Schema version",
                            String(profile.schema_version),
                        ],
                        [
                            "Program SHA-256",
                            profile.program_sha256,
                        ],
                    ].map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-zinc-500">
                                {label}
                            </dt>

                            <dd className="mt-1 break-all font-mono text-xs text-zinc-300">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>
        </div>
    );
}
