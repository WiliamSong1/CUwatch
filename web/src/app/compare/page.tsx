
import type { Metadata } from "next";
import Link from "next/link";

import {
    Activity,
    ArrowLeft,
    Terminal,
} from "lucide-react";

import BenchmarkComparison from "../../components/benchmark-comparison";

export const metadata: Metadata = {
    title: "Compare Benchmarks | CUWatch",
    description:
        "Compare Solana compute benchmark results and detect performance regressions directly in your browser.",
};

export default function ComparePage() {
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
                        className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to home
                    </Link>
                </nav>
            </header>

            <div className="mx-auto max-w-6xl px-6 py-16">
                <section className="mb-12">
                    <p className="mb-4 font-mono text-xs tracking-widest text-violet-400">
                        PERFORMANCE INTELLIGENCE
                    </p>

                    <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                        Compare your benchmarks.
                    </h1>

                    <p className="mt-5 max-w-2xl leading-relaxed text-zinc-400">
                        Upload baseline and current CUWatch benchmark
                        results to detect compute regressions, compare
                        execution costs, and export performance reports.
                    </p>
                </section>

                <BenchmarkComparison />

                <section className="mt-16 rounded-xl border border-zinc-800 bg-zinc-900/30 p-6">
                    <div className="flex items-center gap-3">
                        <Terminal className="h-5 w-5 text-violet-400" />

                        <h2 className="font-semibold">
                            Generate benchmark files
                        </h2>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                        Use the CUWatch CLI to export your baseline
                        measurements. Modify and recompile your Solana
                        program, then export the current measurements
                        using the same configuration.
                    </p>

                    <pre className="mt-5 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-5 text-sm leading-loose text-violet-300">
{`# Generate baseline measurements
cuwatch run-config cuwatch.toml --output baseline.json

# Modify and recompile your Solana program

# Generate current measurements
cuwatch run-config cuwatch.toml --output current.json`}
          </pre>

                    <p className="mt-4 text-xs text-zinc-500">
                        Requires the CUWatch executable on your PATH.
                        Alternatively, use cargo run -- from the
                        CUWatch repository.
                    </p>
                </section>
            </div>

            <footer className="border-t border-zinc-800 px-6 py-8 text-center text-sm text-zinc-500">
                CUWatch — Open-source performance intelligence
                for Solana.
            </footer>
        </main>
    );
}
