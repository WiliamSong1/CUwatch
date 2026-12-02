
"use client";

import { useState } from "react";
import {
    Upload,
    FileJson,
    ShieldCheck,
    AlertTriangle,
    CheckCircle2,
    Download,
    Cpu,
} from "lucide-react";

import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    ResponsiveContainer,
    Legend,
} from "recharts";

import {
    parseBenchmarkFile,
    analyzeSuites,
    type BenchmarkSuite,
    type SuiteComparison,
} from "../lib/benchmarks";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function FileUpload({
                        label,
                        file,
                        onChange,
                        disabled,
                    }: {
    label: string;
    file: File | null;
    onChange: (file: File | null) => void;
    disabled: boolean;
}) {
    return (
        <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/40 p-6 text-center hover:border-violet-400 focus-within:border-violet-400">
            {file ? (
                <FileJson className="h-9 w-9 text-violet-400" />
            ) : (
                <Upload className="h-9 w-9 text-zinc-500" />
            )}

            <span className="font-semibold">{label}</span>

            <span className="max-w-full break-all font-mono text-sm text-zinc-400">
        {file ? file.name : "Choose a JSON benchmark file"}
      </span>

            <input
                type="file"
                accept=".json,application/json"
                disabled={disabled}
                className="sr-only"
                onChange={(event) =>
                    onChange(event.target.files?.[0] ?? null)
                }
            />

            <span className="rounded-md border border-zinc-700 px-4 py-2 text-sm">
        {file ? "Replace file" : "Browse files"}
      </span>

            <span className="text-xs text-zinc-500">
        Maximum 5 MB per file
      </span>
        </label>
    );
}

async function readBenchmark(
    file: File
): Promise<BenchmarkSuite> {
    if (file.size > MAX_FILE_SIZE) {
        throw new Error(
            `${file.name} exceeds the 5 MB file limit`
        );
    }

    const contents = await file.text();

    try {
        return parseBenchmarkFile(contents);
    } catch (error) {
        const message =
            error instanceof Error
                ? error.message
                : "Invalid benchmark file";

        throw new Error(`${file.name}: ${message}`);
    }
}

function escapeMarkdown(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/[\r\n]/g, " ")
        .replace(/[\\`*_{}\[\]()#+\-.!|~]/g, "\\$&");
}

function downloadReport(
    report: SuiteComparison,
    threshold: number
) {
    const lines = [
        "# CUWatch — Compute Regression Report",
        "",
        `**Program:** ${escapeMarkdown(report.program)}`,
        `**Threshold:** ${threshold}%`,
        "",
        `**Metadata:** ${
            report.verifiedMetadata
                ? "Compatible fingerprints"
                : "Legacy results — environment unverified"
        }`,
        "",
        "| Scenario | Baseline CU | Current CU | Change | Status |",
        "|---|---:|---:|---:|---|",
    ];

    for (const item of report.comparisons) {
        lines.push(
            `| ${escapeMarkdown(item.name)} | ${item.baseline} | ${item.current} | ${item.percentChange.toFixed(2)}% | ${item.isRegression ? "FAIL" : "PASS"} |`
        );
    }

    lines.push(
        "",
        `**Regressions:** ${report.regressionCount}`,
        ""
    );

    for (const name of report.added) {
        lines.push(`- Added: ${escapeMarkdown(name)}`);
    }

    for (const name of report.removed) {
        lines.push(`- Removed: ${escapeMarkdown(name)}`);
    }

    lines.push(
        "",
        report.passed
            ? "**PASS: Comparison passed.**"
            : "**FAIL: Performance check failed.**"
    );

    const blob = new Blob(
        [lines.join("\n")],
        { type: "text/markdown;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "cuwatch-report.md";

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}

export default function BenchmarkComparison() {
    const [baselineFile, setBaselineFile] =
        useState<File | null>(null);

    const [currentFile, setCurrentFile] =
        useState<File | null>(null);

    const [suites, setSuites] = useState<{
        baseline: BenchmarkSuite;
        current: BenchmarkSuite;
    } | null>(null);

    const [threshold, setThreshold] = useState(10);
    const [search, setSearch] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const report = suites
        ? analyzeSuites(
            suites.baseline,
            suites.current,
            threshold
        )
        : null;

    const filtered = report?.comparisons.filter(
        (item) =>
            item.name
                .toLowerCase()
                .includes(search.toLowerCase())
    ) ?? [];

    const largestIncrease = report
        ? report.comparisons.reduce(
            (largest, item) =>
                Math.max(largest, item.percentChange),
            0
        )
        : 0;

    function selectBaseline(file: File | null) {
        setBaselineFile(file);
        setSuites(null);
        setError("");
    }

    function selectCurrent(file: File | null) {
        setCurrentFile(file);
        setSuites(null);
        setError("");
    }

    async function compareFiles() {
        if (!baselineFile || !currentFile) return;

        setLoading(true);
        setError("");
        setSuites(null);

        try {
            const [baseline, current] = await Promise.all([
                readBenchmark(baselineFile),
                readBenchmark(currentFile),
            ]);

            // Validate before updating the displayed report.
            analyzeSuites(baseline, current, threshold);

            setSuites({ baseline, current });
            setSearch("");
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Benchmark comparison failed"
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="space-y-8">
            <div className="grid gap-4 md:grid-cols-2">
                <FileUpload
                    label="Baseline benchmark"
                    file={baselineFile}
                    onChange={selectBaseline}
                    disabled={loading}
                />

                <FileUpload
                    label="Current benchmark"
                    file={currentFile}
                    onChange={selectCurrent}
                    disabled={loading}
                />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-zinc-500">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    Files are processed locally in your browser.
                </div>

                <button
                    type="button"
                    onClick={compareFiles}
                    disabled={
                        !baselineFile ||
                        !currentFile ||
                        loading
                    }
                    className="rounded-lg bg-violet-400 px-6 py-3 font-medium text-zinc-950 hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {loading
                        ? "Analyzing..."
                        : "Compare benchmarks"}
                </button>
            </div>

            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-5 text-rose-400"
                >
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <div>
                        <p className="font-semibold">
                            Comparison failed
                        </p>
                        <p className="mt-1 text-sm">{error}</p>
                    </div>
                </div>
            )}

            {report && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="font-mono text-xs text-violet-400">
                                ANALYSIS RESULTS
                            </p>

                            <h2 className="mt-2 break-all text-2xl font-semibold">
                                {report.program}
                            </h2>
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                downloadReport(report, threshold)
                            }
                            className="flex items-center gap-2 rounded-lg border border-zinc-700 px-4 py-3 text-sm hover:bg-zinc-900"
                        >
                            <Download className="h-4 w-4" />
                            Export Markdown
                        </button>
                    </div>

                    <div className="rounded-lg border border-zinc-800 p-4">
                        {report.verifiedMetadata ? (
                            <div className="flex items-center gap-3 text-emerald-400">
                                <ShieldCheck className="h-5 w-5 shrink-0" />
                                <span className="text-sm">
                  Benchmark metadata fingerprints match.
                </span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-3 text-amber-400">
                                <AlertTriangle className="h-5 w-5 shrink-0" />
                                <span className="text-sm">
                  Legacy benchmark files: runtime and
                  configuration compatibility cannot be verified.
                </span>
                            </div>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                        {[
                            {
                                label: "Compared scenarios",
                                value: report.comparisons.length,
                            },
                            {
                                label: "Regressions",
                                value: report.regressionCount,
                            },
                            {
                                label: "Largest increase",
                                value: `+${largestIncrease.toFixed(2)}%`,
                            },
                        ].map((item) => (
                            <div
                                key={item.label}
                                className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
                            >
                                <Cpu className="mb-4 h-5 w-5 text-violet-400" />

                                <p className="text-sm text-zinc-400">
                                    {item.label}
                                </p>

                                <p className="mt-2 font-mono text-3xl">
                                    {item.value}
                                </p>
                            </div>
                        ))}
                    </div>

                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                        <div className="flex items-center justify-between">
                            <h3 className="font-semibold">
                                Regression threshold
                            </h3>

                            <span className="font-mono text-violet-400">
                {threshold}%
              </span>
                        </div>

                        <input
                            aria-label="Regression threshold"
                            type="range"
                            min="0"
                            max="100"
                            step="1"
                            value={threshold}
                            onChange={(event) =>
                                setThreshold(Number(event.target.value))
                            }
                            className="mt-5 w-full accent-violet-400"
                        />

                        <p className="mt-3 text-xs text-zinc-500">
                            Scenarios exceeding this percentage increase
                            are marked as regressions.
                        </p>
                    </div>

                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                        <h3 className="mb-6 font-semibold">
                            Compute consumption
                        </h3>

                        {filtered.length > 0 ? (
                            <div className="h-80 w-full min-w-0">
                                <ResponsiveContainer
                                    width="100%"
                                    height="100%"
                                >
                                    <BarChart data={filtered.slice(0, 20)}>
                                        <CartesianGrid
                                            stroke="#27272a"
                                            strokeDasharray="3 3"
                                            vertical={false}
                                        />

                                        <XAxis
                                            dataKey="name"
                                            stroke="#71717a"
                                            fontSize={11}
                                        />

                                        <YAxis
                                            stroke="#71717a"
                                            fontSize={12}
                                        />

                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: "#18181b",
                                                border: "1px solid #3f3f46",
                                                borderRadius: 8,
                                            }}
                                        />

                                        <Legend />

                                        <Bar
                                            dataKey="baseline"
                                            name="Baseline CU"
                                            fill="#52525b"
                                            radius={[4, 4, 0, 0]}
                                        />

                                        <Bar
                                            dataKey="current"
                                            name="Current CU"
                                            fill="#a78bfa"
                                            radius={[4, 4, 0, 0]}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <p className="py-10 text-center text-zinc-500">
                                No matching scenarios to chart.
                            </p>
                        )}

                        {filtered.length > 20 && (
                            <p className="mt-3 text-xs text-zinc-500">
                                Showing the first 20 matching scenarios.
                                The table contains all matching results.
                            </p>
                        )}
                    </div>

                    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                        <h3 className="mb-5 font-semibold">
                            Detailed comparison
                        </h3>

                        <input
                            type="search"
                            aria-label="Search scenarios"
                            placeholder="Search scenarios..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            className="mb-6 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-violet-400"
                        />

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-zinc-800 text-zinc-500">
                                <tr>
                                    {[
                                        "Scenario",
                                        "Baseline",
                                        "Current",
                                        "Delta",
                                        "Change",
                                        "Status",
                                    ].map((name) => (
                                        <th
                                            key={name}
                                            className="pb-4 pr-5 font-medium"
                                        >
                                            {name}
                                        </th>
                                    ))}
                                </tr>
                                </thead>

                                <tbody className="font-mono">
                                {filtered.map((item) => (
                                    <tr
                                        key={item.name}
                                        className="border-b border-zinc-800/70"
                                    >
                                        <td className="py-4 pr-5">
                                            {item.name}
                                        </td>

                                        <td className="py-4 pr-5 text-zinc-400">
                                            {item.baseline.toLocaleString()}
                                        </td>

                                        <td className="py-4 pr-5">
                                            {item.current.toLocaleString()}
                                        </td>

                                        <td className="py-4 pr-5">
                                            {item.delta > 0 ? "+" : ""}
                                            {item.delta.toLocaleString()}
                                        </td>

                                        <td
                                            className={`py-4 pr-5 ${
                                                item.percentChange > 0
                                                    ? "text-rose-400"
                                                    : "text-emerald-400"
                                            }`}
                                        >
                                            {item.percentChange > 0 ? "+" : ""}
                                            {item.percentChange.toFixed(2)}%
                                        </td>

                                        <td
                                            className={
                                                item.isRegression
                                                    ? "text-rose-400"
                                                    : "text-emerald-400"
                                            }
                                        >
                                            {item.isRegression ? "FAIL" : "PASS"}
                                        </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>

                            {filtered.length === 0 && (
                                <p className="py-8 text-center text-zinc-500">
                                    No matching scenarios.
                                </p>
                            )}
                        </div>
                    </div>

                    {(report.added.length > 0 ||
                        report.removed.length > 0) && (
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="rounded-xl border border-zinc-800 p-5">
                                <h3 className="font-semibold text-emerald-400">
                                    Added scenarios ({report.added.length})
                                </h3>

                                <ul className="mt-4 space-y-2 font-mono text-sm text-zinc-400">
                                    {report.added.map((name) => (
                                        <li key={name}>{name}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-xl border border-zinc-800 p-5">
                                <h3 className="font-semibold text-rose-400">
                                    Removed scenarios ({report.removed.length})
                                </h3>

                                <ul className="mt-4 space-y-2 font-mono text-sm text-zinc-400">
                                    {report.removed.map((name) => (
                                        <li key={name}>{name}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    )}

                    <div
                        className={`flex items-center gap-3 rounded-xl border p-5 ${
                            report.passed
                                ? "border-emerald-500/30 text-emerald-400"
                                : "border-rose-500/30 text-rose-400"
                        }`}
                    >
                        {report.passed ? (
                            <CheckCircle2 className="h-6 w-6 shrink-0" />
                        ) : (
                            <AlertTriangle className="h-6 w-6 shrink-0" />
                        )}

                        <div>
                            <p className="font-semibold">
                                {report.passed
                                    ? "Performance check passed"
                                    : "Performance check failed"}
                            </p>

                            <p className="mt-1 text-sm">
                                {report.regressionCount} regressions,{" "}
                                {report.removed.length} removed scenarios.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
