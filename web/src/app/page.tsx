
import {
  Activity,
  ArrowRight,
  Code2,
  Terminal,
  GitPullRequest,
  ShieldCheck,
  Cpu,
} from "lucide-react";
import Link from "next/link";

import BenchmarkExplorer from "../components/benchmark-explorer";

const features = [
  {
    icon: Cpu,
    title: "Real SVM execution",
    description:
        "Execute compiled Solana programs locally using Mollusk and measure actual compute consumption.",
  },
  {
    icon: GitPullRequest,
    title: "Continuous benchmarking",
    description:
        "Compare base and head commits automatically and detect performance regressions in pull requests.",
  },
  {
    icon: ShieldCheck,
    title: "Reproducible results",
    description:
        "Track program binaries, benchmark configurations, and runtime dependencies with SHA-256 fingerprints.",
  },
  {
    icon: Activity,
    title: "CPI compute profiling",
    description:
        "Reconstruct nested program execution trees and identify where Solana instructions consume compute units.",
  },
];

export default function Home() {
  return (
      <main className="min-h-screen bg-[#09090b] text-zinc-100">
        <header className="border-b border-zinc-800">
          <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
            <a href="#" className="flex items-center gap-2">
              <Activity className="h-7 w-7 text-violet-400" />
              <span className="text-xl font-semibold tracking-tight">
              CUWatch
            </span>
            </a>

            <div className="flex items-center gap-5 text-sm text-zinc-400">
              <a href="#explorer" className="hover:text-white">
                Explorer
              </a>
              <Link
                  href="/compare"
                  className="hover:text-white"
              >
                Compare
              </Link>
              <Link
                  href="/profiler"
                  className="hover:text-white"
              >
                Profiler
              </Link>
              <Link
                  href="/benchmarks"
                  className="hover:text-white"
              >
                Benchmarks
              </Link>

              <a href="#docs" className="hover:text-white">
                Docs
              </a>
              <Link
                  href="/transaction"
                  className="text-violet-400 hover:text-violet-300"
              >
                Transactions
              </Link>
              <a
                  href="https://github.com/WiliamSong1/CUwatch"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-zinc-400 transition-colors hover:text-white"
              >
                GitHub
              </a>
              <Link

                  href="/compare"
                  className="flex items-center gap-2 rounded-lg border border-violet-500/40 px-5 py-3 text-violet-400 hover:bg-violet-500/10"
              >
                Compare your results
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                  href="/transaction"
                  className="flex items-center gap-2 rounded-lg border border-violet-500/40 px-5 py-3 text-violet-400 hover:bg-violet-500/10"
              >
                Analyze a transaction
                <ArrowRight className="h-4 w-4" />
              </Link>


              <a
                  href="https://github.com/WiliamSong1/cuwatch"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="CUWatch GitHub repository"
              >
                <Code2 className="h-5 w-5 hover:text-white" />
              </a>
            </div>
          </nav>
        </header>

        <div className="mx-auto max-w-7xl px-6">
          <section className="py-20 md:py-28">
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/5 px-4 py-2 font-mono text-xs text-violet-400">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              OPEN-SOURCE SOLANA INFRASTRUCTURE
            </div>

            <h1 className="max-w-4xl text-5xl font-bold tracking-tight md:text-7xl">
              Every compute
              <br />
              <span className="text-violet-400">
    unit counts.
  </span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
              Benchmark Solana programs, visualize cross-program
              invocations, and catch compute regressions before
              they reach production.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <a
                  href="#explorer"
                  className="flex items-center gap-2 rounded-lg bg-violet-400 px-5 py-3 font-medium text-zinc-950 hover:bg-violet-300"
              >
                Explore benchmarks
                <ArrowRight className="h-4 w-4" />
              </a>

              <a
                  href="#docs"
                  className="flex items-center gap-2 rounded-lg border border-zinc-700 px-5 py-3 hover:bg-zinc-900"
              >
                <Terminal className="h-4 w-4" />
                Get started
              </a>
            </div>
          </section>

          <section className="mb-24 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                  <article
                      key={feature.title}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-6"
                  >
                    <Icon className="mb-5 h-6 w-6 text-violet-400" />

                    <h2 className="mb-2 text-lg font-semibold">
                      {feature.title}
                    </h2>

                    <p className="text-sm leading-relaxed text-zinc-400">
                      {feature.description}
                    </p>
                  </article>
              );
            })}
          </section>

          <BenchmarkExplorer />
          <section className="mt-20 rounded-xl border border-violet-500/20 bg-violet-500/5 p-8">
            <p className="font-mono text-xs text-violet-400">
              CUWATCH RESEARCH
            </p>

            <h2 className="mt-4 text-3xl font-semibold">
              Explore real Solana program benchmarks.
            </h2>

            <p className="mt-4 max-w-2xl text-zinc-400">
              Compare execution costs across Solana programs
              using real SVM measurements, documented fixtures,
              and downloadable benchmark datasets.
            </p>

            <Link
                href="/benchmarks"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-400 px-5 py-3 font-medium text-zinc-950 hover:bg-violet-300"
            >
              View benchmark library
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
          <section className="mt-20 rounded-xl border border-violet-500/20 bg-violet-500/5 p-8">
            <p className="font-mono text-xs text-violet-400">
              EXECUTION PROFILER
            </p>

            <h2 className="mt-4 text-3xl font-semibold">
              Find the cost of every program invocation.
            </h2>

            <p className="mt-4 max-w-2xl text-zinc-400">
              Explore nested Solana execution through
              interactive compute flame graphs, program-level
              aggregation, and runtime log analysis.
            </p>

            <Link
                href="/profiler"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-400 px-5 py-3 font-medium text-zinc-950 hover:bg-violet-300"
            >
              Open execution profiler
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>

          <section id="docs" className="scroll-mt-20 py-24">
            <p className="mb-3 font-mono text-sm text-violet-400">
              GET STARTED
            </p>

            <h2 className="text-3xl font-semibold">
              Built for Solana developers.
            </h2>

            <p className="mt-4 max-w-2xl text-zinc-400">
              Run CUWatch locally against your compiled Solana
              program, define benchmark scenarios, and export
              execution results for comparison.
            </p>


            <div className="mt-8 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/50 p-6 font-mono text-sm leading-loose">
              <p className="text-zinc-500">
                # Clone and build CUWatch
              </p>
              <p className="text-violet-300">
                git clone https://github.com/WiliamSong1/cuwatch.git
              </p>
              <p>cd cuwatch</p>
              <p>cargo build --release --locked</p>

              <p className="mt-4 text-zinc-500">
                # Compile the example Solana program
              </p>
              <p>
                cd programs/compute-demo
              </p>
              <p>
                cargo build-sbf --arch v0 --tools-version v1.57 -- --locked
              </p>
              <p>cd ../..</p>

              <p className="mt-4 text-zinc-500">
                # Execute benchmarks
              </p>
              <p>
                ./target/release/cuwatch run-config cuwatch.toml
              </p>
            </div>

            <a
                href="https://github.com/WiliamSong1/cuwatch"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-flex items-center gap-2 text-violet-400 hover:text-violet-300"
            >
              View source code
              <ArrowRight className="h-4 w-4" />
            </a>
          </section>
        </div>

        <footer className="border-t border-zinc-800">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-zinc-500">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-violet-400" />
              CUWatch
            </div>

            <p>OPEN-SOURCE SOLANA PERFORMANCE TOOLKIT.</p>

            <a
                href="https://github.com/WiliamSong1/cuwatch"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
            >
              <Code2 className="h-5 w-5" />
            </a>
          </div>
        </footer>
      </main>
  );
}
