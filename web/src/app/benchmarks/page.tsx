
import type { Metadata } from "next";
import Link from "next/link";

import {
    Activity,
    ArrowLeft,
    Terminal,
    BookOpen,
} from "lucide-react";

import TokenBenchmarks from "../../components/token-benchmarks";

export const metadata: Metadata = {
    title: "Solana Benchmark Library | CUWatch",
    description:
        "Explore reproducible Solana compute measurements for SPL Token, Token-2022, and other on-chain programs.",
};

export default function BenchmarksPage() {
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
                        CUWATCH RESEARCH
                    </p>

                    <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                        Solana benchmark library.
                    </h1>

                    <p className="mt-5 max-w-2xl leading-relaxed text-zinc-400">
                        Explore measured compute consumption across
                        Solana programs. Every dataset is generated
                        using the CUWatch Rust benchmarking engine.
                    </p>
                </section>

                <section className="mb-8">
                    <div className="mb-3 flex items-center gap-2 text-violet-400">
                        <BookOpen className="h-4 w-4" />
                        <span className="font-mono text-xs">
              STUDY 001
            </span>
                    </div>

                    <h2 className="text-2xl font-semibold">
                        SPL Token vs. Token-2022
                    </h2>

                    <p className="mt-3 text-sm text-zinc-400">
                        Standard token transfers using equivalent
                        initial balances and account fixtures.
                    </p>
                </section>

                <TokenBenchmarks />

                <section className="mt-12 rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <h2 className="text-lg font-semibold">
                        Experimental methodology
                    </h2>

                    <dl className="mt-6 space-y-4 text-sm">
                        {[
                            ["Execution environment", "Mollusk SVM"],
                            ["Initial source balance", "1,000 tokens"],
                            ["Initial destination balance", "0 tokens"],
                            ["Transfer amount", "100 tokens"],
                            ["Mint decimals", "6"],
                            ["Token-2022 extensions", "None"],
                            ["Authority", "Single owner"],
                            ["Measurement unit", "Compute units"],
                        ].map(([label, value]) => (
                            <div
                                key={label}
                                className="flex flex-wrap justify-between gap-3 border-b border-zinc-800 pb-3"
                            >
                                <dt className="text-zinc-400">
                                    {label}
                                </dt>

                                <dd className="font-mono">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center gap-3">
                        <Terminal className="h-5 w-5 text-violet-400" />

                        <h2 className="text-lg font-semibold">
                            Reproduce this experiment
                        </h2>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                        Run these commands from the CUWatch repository
                        using the committed Cargo.lock dependency
                        versions.
                    </p>

                    <pre className="mt-6 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-5 font-mono text-sm leading-loose text-violet-300">
{`mkdir -p benchmarks/public

# SPL Token
cargo run --locked -- bench-token legacy \\
  --output benchmarks/public/spl-token.json

# Token-2022
cargo run --locked -- bench-token token2022 \\
  --output benchmarks/public/token-2022.json

# Verify token execution and determinism
cargo test --locked token_runner::tests`}
          </pre>

                    <p className="mt-4 text-xs text-zinc-500">
                        Benchmark fixtures are implemented in
                        src/token_runner.rs.
                    </p>
                </section>

                <section className="mt-12 border-t border-zinc-800 pt-8">
                    <h2 className="text-xl font-semibold">
                        Analyze your own programs
                    </h2>

                    <p className="mt-3 text-zinc-400">
                        Have benchmark results from your own Solana
                        program? Compare them using our browser-based
                        analysis tool.
                    </p>

                    <Link
                        href="/compare"
                        className="mt-6 inline-flex rounded-lg bg-violet-400 px-5 py-3 font-medium text-zinc-950 hover:bg-violet-300"
                    >
                        Compare benchmark files
                    </Link>
                </section>
            </div>

            <footer className="border-t border-zinc-800 px-6 py-8 text-center text-sm text-zinc-500">
                CUWatch — Open-source Solana performance intelligence.
            </footer>
        </main>
    );
}
