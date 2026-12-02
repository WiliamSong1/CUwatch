
import type { Metadata } from "next";
import Link from "next/link";

import {
    Activity,
    ArrowLeft,
    Terminal,
} from "lucide-react";

import ExecutionProfiler from "../../components/execution-profiler";

export const metadata: Metadata = {
    title: "Solana Execution Profiler | CUWatch",
    description:
        "Explore Solana CPI execution trees, compute consumption, and program-level resource attribution.",
};

export default function ProfilerPage() {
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

            <div className="mx-auto max-w-7xl px-6 py-16">
                <section className="mb-12">
                    <p className="mb-4 font-mono text-xs tracking-widest text-violet-400">
                        EXECUTION INTELLIGENCE
                    </p>

                    <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">
                        See where your compute goes.
                    </h1>

                    <p className="mt-5 max-w-3xl leading-relaxed text-zinc-400">
                        Inspect nested Solana program invocations,
                        explore inclusive and exclusive compute
                        consumption, and identify expensive
                        execution paths.
                    </p>

                    <p className="mt-3 text-sm text-zinc-500">
                        The default profile is a real CUWatch
                        experiment executing two SPL Token
                        transfers through a parent program.
                    </p>
                </section>

                <ExecutionProfiler />

                <section className="mt-12 rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                    <div className="flex items-center gap-3">
                        <Terminal className="h-5 w-5 text-violet-400" />

                        <h2 className="font-semibold">
                            Generate an execution profile
                        </h2>
                    </div>

                    <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                        Execute a configured Solana scenario using
                        the CUWatch Rust CLI, then upload the
                        generated profile JSON above.
                    </p>

                    <pre className="mt-5 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-950 p-5 font-mono text-sm leading-loose text-violet-300">
{`cargo run -- profile cuwatch.toml \\
  --scenario multiple_logs \\
  --output execution-profile.json

# Reproduce the CPI demonstration

cargo run -- profile-cpi \\
  programs/cpi-demo/target/deploy/cpi_demo.so \\
  --transfers 2 \\
  --output cpi-profile.json`}
          </pre>

                    <p className="mt-4 text-xs text-zinc-500">
                        Commands assume you are in the CUWatch
                        repository with the relevant SBF programs
                        already compiled.
                    </p>
                </section>

                <section className="mt-8 rounded-xl border border-zinc-800 p-6">
                    <h2 className="font-semibold">
                        Understanding compute attribution
                    </h2>

                    <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                        Inclusive compute includes nested program
                        invocations. Exclusive compute subtracts
                        the inclusive consumption of immediate
                        children, preventing double-counting.
                    </p>

                    <p className="mt-4 text-sm leading-relaxed text-zinc-400">
                        Attribution is derived from runtime logs,
                        not instruction-level VM instrumentation.
                        Parent-exclusive compute may include CPI
                        setup and other runtime overhead.
                        Uploaded profiles are checked for internal
                        consistency, not independently authenticated.
                    </p>
                </section>
            </div>

            <footer className="border-t border-zinc-800 px-6 py-8 text-center text-sm text-zinc-500">
                CUWatch — Open-source Solana performance
                intelligence.
            </footer>
        </main>
    );
}
