
"use client";

import { useState } from "react";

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
    Cpu,
    Database,
    Layers,
    Download,
    Search,
    ShieldCheck,
    Info,
} from "lucide-react";

import legacy from "../../public/benchmarks/spl-token.json";
import token2022 from "../../public/benchmarks/token-2022.json";

const token2022Map = new Map(
    token2022.benchmarks.map((item) => [
        item.name,
        item.compute_units,
    ])
);

const measurements = legacy.benchmarks.flatMap((item) => {
    const current = token2022Map.get(item.name);

    if (current === undefined) {
        return [];
    }

    return [
        {
            name: item.name,
            legacy: item.compute_units,
            token2022: current,
            difference: item.compute_units - current,
            reduction:
                ((item.compute_units - current) /
                    item.compute_units) *
                100,
        },
    ];
});

export default function TokenBenchmarks() {
    const [search, setSearch] = useState("");

    const filtered = measurements.filter((item) =>
        item.name.toLowerCase().includes(search.toLowerCase())
    );

    const totalMeasurements =
        legacy.benchmarks.length +
        token2022.benchmarks.length;

    return (
        <section className="space-y-6">
            {/* Summary cards */}

            <div className="grid gap-4 sm:grid-cols-3">
                {[
                    {
                        icon: Layers,
                        label: "Programs",
                        value: "2",
                    },
                    {
                        icon: Database,
                        label: "Measurements",
                        value: totalMeasurements.toString(),
                    },
                    {
                        icon: Cpu,
                        label: "Execution engine",
                        value: "Mollusk",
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

            {/* Benchmark chart */}

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <div className="mb-8">
                    <h2 className="text-lg font-semibold">
                        Token program compute consumption
                    </h2>

                    <p className="mt-2 text-sm text-zinc-500">
                        Lower compute consumption indicates lower
                        execution cost for the tested workload.
                    </p>
                </div>

                <div className="h-80 w-full min-w-0">
                    {filtered.length > 0 ? (
                        <ResponsiveContainer
                            width="100%"
                            height="100%"
                        >
                            <BarChart data={filtered}>
                                <CartesianGrid
                                    stroke="#27272a"
                                    strokeDasharray="3 3"
                                    vertical={false}
                                />

                                <XAxis
                                    dataKey="name"
                                    stroke="#71717a"
                                    fontSize={12}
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
                                    cursor={{ fill: "#27272a" }}
                                />

                                <Legend />

                                <Bar
                                    dataKey="legacy"
                                    name="SPL Token"
                                    fill="#a78bfa"
                                    radius={[4, 4, 0, 0]}
                                />

                                <Bar
                                    dataKey="token2022"
                                    name="Token-2022"
                                    fill="#34d399"
                                    radius={[4, 4, 0, 0]}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex h-full items-center justify-center text-zinc-500">
                            No matching benchmark scenarios.
                        </div>
                    )}
                </div>
            </div>

            {/* Measurements table */}

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h2 className="font-semibold">
                        Instruction benchmarks
                    </h2>

                    <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-2">
                        <Search className="h-4 w-4 text-zinc-500" />

                        <input
                            type="search"
                            aria-label="Search instructions"
                            placeholder="Search instructions..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                            className="bg-transparent text-sm outline-none"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-zinc-800 text-zinc-500">
                        <tr>
                            {[
                                "Instruction",
                                "SPL Token",
                                "Token-2022",
                                "CU difference",
                                "CU reduction",
                            ].map((label) => (
                                <th
                                    key={label}
                                    className="pb-4 pr-5 font-medium"
                                >
                                    {label}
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
                                <td className="py-5 pr-5">
                                    {item.name}
                                </td>

                                <td className="py-5 pr-5 text-violet-400">
                                    {item.legacy.toLocaleString()}
                                </td>

                                <td className="py-5 pr-5 text-emerald-400">
                                    {item.token2022.toLocaleString()}
                                </td>

                                <td className="py-5 pr-5">
                                    {item.difference.toLocaleString()}
                                </td>

                                <td
                                    className={`py-5 ${
                                        item.reduction >= 0
                                            ? "text-emerald-400"
                                            : "text-rose-400"
                                    }`}
                                >
                                    {item.reduction.toFixed(2)}%
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                </div>

                {filtered.length === 0 && (
                    <p className="py-8 text-center text-zinc-500">
                        No matching instructions.
                    </p>
                )}
            </div>

            {/* Methodology notes */}

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <div className="flex items-center gap-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />

                    <h2 className="font-semibold">
                        Execution validation
                    </h2>
                </div>

                <div className="mt-5 grid gap-4 text-sm text-zinc-400 md:grid-cols-2">
                    {[
                        "Successful SVM instruction execution",
                        "Deterministic account fixtures",
                        "Source balance validation",
                        "Destination balance validation",
                        "Token conservation invariant",
                        "Equivalent transfer amounts",
                    ].map((item) => (
                        <div
                            key={item}
                            className="flex items-center gap-3"
                        >
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />

                            {item}
                        </div>
                    ))}
                </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-zinc-800 p-5">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-violet-400" />

                <div>
                    <h3 className="font-medium">
                        Benchmark scope
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                        These measurements use the token program
                        binaries bundled with Mollusk. Token-2022 is
                        tested without optional extensions. Results
                        represent local instruction execution, not
                        complete mainnet transactions, and should
                        not be generalized to every program version
                        or account configuration.
                    </p>
                </div>
            </div>

            {/* Raw data downloads */}

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <h2 className="font-semibold">
                    Download benchmark datasets
                </h2>

                <p className="mt-2 text-sm text-zinc-400">
                    Raw JSON generated by the CUWatch Rust CLI.
                </p>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                    {[
                        {
                            label: "SPL Token",
                            file: "spl-token.json",
                        },
                        {
                            label: "Token-2022",
                            file: "token-2022.json",
                        },
                    ].map((item) => (
                        <a
                            key={item.file}
                            href={`/benchmarks/${item.file}`}
                            download
                            className="flex items-center justify-between rounded-lg border border-zinc-700 p-4 hover:border-violet-400"
                        >
                            <div>
                                <p className="font-medium">
                                    {item.label}
                                </p>

                                <p className="mt-1 font-mono text-xs text-zinc-500">
                                    {item.file}
                                </p>
                            </div>

                            <Download className="h-5 w-5 text-violet-400" />
                        </a>
                    ))}
                </div>
            </div>
        </section>
    );
}
