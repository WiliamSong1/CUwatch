
"use client";

import { useMemo, useState } from "react";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    Legend,
} from "recharts";
import {
    Activity,
    CheckCircle2,
    AlertTriangle,
    Cpu,
    Gauge,
} from "lucide-react";

import demo from "../data/demo.json";
import { compareSuites } from "../lib/benchmarks";

export default function BenchmarkExplorer() {
    const [threshold, setThreshold] = useState(10);
    const [search, setSearch] = useState("");

    const comparisons = useMemo(
        () =>
            compareSuites(
                demo.baseline,
                demo.current,
                threshold
            ),
        [threshold]
    );

    const filtered = comparisons.filter((item) =>
        item.name.toLowerCase().includes(search.toLowerCase())
    );

    const regressions = comparisons.filter(
        (item) => item.isRegression
    ).length;

    const largestIncrease = Math.max(
        0,
        ...comparisons.map((item) => item.percentChange)
    );

    return (
        <section id="explorer" className="scroll-mt-20 space-y-6">
            <div>
                <p className="mb-2 font-mono text-sm text-violet-400">
                    BENCHMARK EXPLORER
                </p>

                <h2 className="text-3xl font-semibold tracking-tight">
                    Understand every compute unit.
                </h2>

                <p className="mt-3 text-zinc-400">
                    Real execution measurements from CUWatch&apos;s
                    GitHub Actions regression experiment.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
                    <Cpu className="mb-4 h-5 w-5 text-violet-400" />
                    <p className="text-sm text-zinc-400">Scenarios</p>
                    <p className="mt-1 font-mono text-3xl">
                        {comparisons.length}
                    </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
                    <AlertTriangle className="mb-4 h-5 w-5 text-rose-400" />
                    <p className="text-sm text-zinc-400">Regressions</p>
                    <p className="mt-1 font-mono text-3xl">
                        {regressions}
                    </p>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
                    <Gauge className="mb-4 h-5 w-5 text-violet-400" />
                    <p className="text-sm text-zinc-400">
                        Largest increase
                    </p>
                    <p className="mt-1 font-mono text-3xl text-rose-400">
                        +{largestIncrease.toFixed(2)}%
                    </p>
                </div>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <Activity className="h-4 w-4 text-violet-400" />
                            <h3 className="font-semibold">
                                Compute consumption
                            </h3>
                        </div>

                        <p className="mt-1 font-mono text-xs text-zinc-500">
                            compute-demo / Mollusk
                        </p>
                    </div>

                    <div className="rounded-md border border-zinc-700 px-3 py-1 font-mono text-xs text-zinc-400">
                        CI benchmark
                    </div>
                </div>

                <div className="h-[320px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={filtered}>
                            <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="#27272a"
                                vertical={false}
                            />

                            <XAxis
                                dataKey="name"
                                stroke="#71717a"
                                fontSize={12}
                                tickLine={false}
                            />

                            <YAxis
                                stroke="#71717a"
                                fontSize={12}
                                tickLine={false}
                            />

                            <Tooltip
                                contentStyle={{
                                    backgroundColor: "#18181b",
                                    border: "1px solid #3f3f46",
                                    borderRadius: "8px",
                                    color: "#fafafa",
                                }}
                                cursor={{ fill: "#27272a" }}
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
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h3 className="font-semibold">
                        Regression analysis
                    </h3>

                    <span className="font-mono text-sm text-violet-400">
            Threshold: {threshold}%
          </span>
                </div>

                <input
                    aria-label="Regression threshold"
                    type="range"
                    min="0"
                    max="100"
                    value={threshold}
                    onChange={(event) =>
                        setThreshold(Number(event.target.value))
                    }
                    className="mt-5 w-full accent-violet-400"
                />

                <div className="mt-2 flex justify-between font-mono text-xs text-zinc-500">
                    <span>0%</span>
                    <span>50%</span>
                    <span>100%</span>
                </div>

                <input
                    type="search"
                    placeholder="Search benchmark scenarios..."
                    aria-label="Search benchmarks"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="my-6 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-violet-400"
                />

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-zinc-800 text-zinc-500">
                        <tr>
                            <th className="pb-4 pr-4 font-medium">Scenario</th>
                            <th className="pb-4 pr-4 font-medium">Baseline</th>
                            <th className="pb-4 pr-4 font-medium">Current</th>
                            <th className="pb-4 pr-4 font-medium">Change</th>
                            <th className="pb-4 font-medium">Status</th>
                        </tr>
                        </thead>

                        <tbody className="font-mono">
                        {filtered.map((item) => (
                            <tr
                                key={item.name}
                                className="border-b border-zinc-800/70"
                            >
                                <td className="py-5 pr-4">{item.name}</td>

                                <td className="py-5 pr-4 text-zinc-400">
                                    {item.baseline.toLocaleString()}
                                </td>

                                <td className="py-5 pr-4">
                                    {item.current.toLocaleString()}
                                </td>

                                <td
                                    className={`py-5 pr-4 ${
                                        item.isRegression
                                            ? "text-rose-400"
                                            : item.percentChange < 0
                                                ? "text-emerald-400"
                                                : "text-zinc-400"
                                    }`}
                                >
                                    {item.percentChange >= 0 ? "+" : ""}
                                    {item.percentChange.toFixed(2)}%
                                </td>

                                <td className="py-5">
                                    {item.isRegression ? (
                                        <span className="flex items-center gap-2 text-rose-400">
                        <AlertTriangle className="h-4 w-4" />
                        FAIL
                      </span>
                                    ) : (
                                        <span className="flex items-center gap-2 text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" />
                        PASS
                      </span>
                                    )}
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>

                    {filtered.length === 0 && (
                        <p className="py-8 text-center text-zinc-500">
                            No matching benchmarks.
                        </p>
                    )}
                </div>

                <p className="mt-5 text-xs text-zinc-500">
                    Adjust the threshold to simulate different regression policies.
                    The original CI threshold was 10%.
                </p>
            </div>
        </section>
    );
}
