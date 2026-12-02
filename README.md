
# CUWatch

**Performance intelligence for Solana developers.**

Benchmark Solana programs, detect compute regressions,
profile cross-program invocations, and analyze mainnet
transaction execution.

[Live Platform](https://c-uwatch.vercel.app/) ·
[Transaction Analyzer](https://c-uwatch.vercel.app/transaction) ·
[Benchmark Library](https://c-uwatch.vercel.app/benchmarks) ·
[Report an Issue](https://github.com/WiliamSong1/CUwatch/issues)

![Rust](https://img.shields.io/badge/Rust-CLI-orange)
![Solana](https://img.shields.io/badge/Solana-SVM-9945FF)
![Next.js](https://img.shields.io/badge/Next.js-Web-black)
![License](https://img.shields.io/badge/license-MIT-blue)
![CI](https://github.com/WiliamSong1/CUwatch/actions/workflows/benchmark.yml/badge.svg)

## Overview

Compute efficiency is an important part of Solana
program development. Small implementation changes
can introduce performance regressions that are
difficult to identify through functional tests alone.

CUWatch provides a Rust benchmarking engine and a
web-based execution analysis platform designed to
make compute consumption measurable, reproducible,
and easier to understand.

The platform combines local SVM execution, automated
regression detection, execution profiling, and
historical mainnet transaction analysis.

## Features

| Feature | Description |
| --- | --- |
| Local SVM benchmarking | Execute compiled Solana programs using Mollusk |
| Configurable scenarios | Define instruction data, accounts, and compute budgets in TOML |
| Regression detection | Compare benchmark suites using configurable thresholds |
| CI integration | Detect compute regressions in pull requests |
| Reproducibility | Fingerprint program binaries, configuration, and runtime dependencies |
| CPI profiling | Reconstruct nested program invocation trees |
| Compute flame graphs | Visualize inclusive and exclusive compute consumption |
| Mainnet analysis | Analyze historical transactions through Solana RPC |
| Partial attribution | Recover usable measurements from incomplete logs |
| Shareable URLs | Share transaction analysis through direct links |
| Distributed caching | Redis-backed transaction caching and rate limiting |

## Try CUWatch

No wallet, SOL, or local installation is required
to use the hosted transaction analyzer.

Open the live platform:

https://c-uwatch.vercel.app/

1. Navigate to Transactions.
2. Paste a finalized Solana transaction signature.
3. Select Analyze transaction.
4. Explore compute coverage, execution trees,
   program aggregation, and raw runtime logs.

You can also explore the built-in CPI profiling
example and public token benchmark datasets.

## Architecture

```mermaid
flowchart TD
    A[Solana program binary] --> B[Rust CLI]
    C[TOML benchmark fixtures] --> B
    B --> D[Mollusk SVM]
    D --> E[Benchmark JSON]
    D --> F[Execution profile JSON]
    E --> G[Regression comparison]
    G --> H[GitHub Actions]
    E --> I[Next.js web platform]
    F --> I
    J[Mainnet transaction signature] --> I
    I --> K[Transaction API]
    K --> L[Redis cache and rate limits]
    K --> M[Solana RPC]
    M --> N[Solana mainnet]
```

### Technology stack

- Rust
- Mollusk SVM
- Solana SDK
- TypeScript
- Next.js
- React
- Tailwind CSS
- Recharts
- Helius RPC
- Upstash Redis
- Vercel
- GitHub Actions

## CLI installation

### Prerequisites

The reproducible demo and CI configuration use:

- Rust 1.100.1
- cargo-build-sbf 4.5.0
- SBF platform tools v1.57
- Git

Install Rust through rustup if it is not already
available.

```bash
rustup toolchain install 1.100.1 \
  --profile minimal \
  --component rustfmt \
  --component clippy
```

Clone the repository:

```bash
git clone https://github.com/WiliamSong1/CUwatch.git
cd CUwatch
```

Build the CLI:

```bash
cargo +1.100.1 build --release --locked
```

Verify the installation:

```bash
./target/release/cuwatch --help
```

Optionally install the binary into Cargo's bin directory:

```bash
cargo +1.100.1 install --path . --locked
```

Ensure Cargo's bin directory is on your PATH.

## Quick start

### 1. Compile the example Solana program

Install the SBF compiler if necessary:

```bash
cargo +1.100.1 install cargo-build-sbf \
  --version 4.5.0 \
  --locked
```

From the repository root:

```bash
cd programs/compute-demo

cargo build-sbf \
  --arch v0 \
  --tools-version v1.57 \
  -- --locked

cd ../..
```

### 2. Execute the benchmark suite

```bash
./target/release/cuwatch run-config \
  cuwatch.toml \
  --output benchmarks/baseline.json
```

### 3. Compare performance

After modifying and recompiling the program,
generate a new benchmark suite:

```bash
./target/release/cuwatch run-config \
  cuwatch.toml \
  --output benchmarks/current.json
```

Compare the two suites:

```bash
./target/release/cuwatch compare-files \
  benchmarks/baseline.json \
  benchmarks/current.json \
  --threshold 10 \
  --markdown benchmarks/regression-report.md
```

A compute increase above the configured threshold
causes the regression check to fail.

## Benchmark configuration

CUWatch supports TOML-based benchmark scenarios.

```toml
[program]
name = "compute-demo"
binary = "programs/compute-demo/target/deploy/compute_demo.so"
id = "11111111111111111111111111111112"

[[scenarios]]
name = "single_log"
data = [0]
compute_budget = 1000

[[scenarios]]
name = "multiple_logs"
data = [1]
compute_budget = 5000
```

Account fixtures can also be provided with:

- Account address
- Owner
- Lamports
- Account data
- Signer status
- Writable status

See the repository's `cuwatch.toml` for a complete
working configuration with an account fixture.

The current configuration runner supports
compiled-program scenarios. General-purpose
external CPI dependency configuration remains
a future development goal.

## Regression detection

CUWatch compares named benchmark scenarios
and identifies compute increases.

A controlled regression experiment increased the
number of logging operations in the example program.

| Scenario | Baseline CU | Current CU | Change |
| --- | ---: | ---: | ---: |
| single_log | 170 | 170 | 0.00% |
| multiple_logs | 2,130 | 3,160 | +48.36% |
| read_account | 736 | 736 | 0.00% |

With a 10% regression threshold, the example
pull request failed its compute regression check.

This demonstrates how compute-based checks can
complement functional tests.

These are controlled benchmark results, not
generalized measurements of all Solana programs.

## Execution profiling

CUWatch reconstructs nested program invocations
from Solana runtime logs.

### Profile a configured scenario

```bash
./target/release/cuwatch profile \
  cuwatch.toml \
  --scenario single_log \
  --output benchmarks/profiles/single-log.json \
  --logs benchmarks/profiles/single-log.log
```

### Profile cross-program invocations

Compile the CPI example:

```bash
cd programs/cpi-demo

cargo build-sbf \
  --arch v0 \
  --tools-version v1.57 \
  -- --locked

cd ../..
```

Execute the example with two SPL Token transfers:

```bash
./target/release/cuwatch profile-cpi \
  programs/cpi-demo/target/deploy/cpi_demo.so \
  --transfers 2 \
  --output benchmarks/profiles/cpi-double.json \
  --logs benchmarks/profiles/cpi-double.log
```

The reference experiment produced:

| Measurement | Compute units |
| --- | ---: |
| Total execution | 17,317 |
| Parent exclusive compute | 4,971 |
| First SPL Token invocation | 6,173 |
| Second SPL Token invocation | 6,173 |

Upload the generated profile to the web profiler:

https://c-uwatch.vercel.app/profiler

Inclusive compute includes nested invocation costs.
Exclusive compute excludes directly nested costs
when sufficient measurements are available.

## Mainnet transaction analysis

CUWatch retrieves finalized historical transactions
through Solana RPC and reconstructs their execution
trees from runtime logs.

Supported analysis includes:

- Transaction compute consumption
- Nested invocation reconstruction
- Maximum observed invocation depth
- Partial compute flame graphs
- Missing measurement diagnostics
- Program-level exclusive compute aggregation
- Raw runtime logs
- Shareable transaction URLs

### Partial attribution

Not every runtime invocation provides an individual
compute measurement. Missing measurements are
preserved as unknown rather than estimated.

Coverage is calculated using non-overlapping
inclusive measurements.

High compute coverage does not guarantee complete
exclusive attribution to individual programs.

Flame graph widths represent compute consumption,
not elapsed execution time.

## Public benchmark research

CUWatch includes reproducible token benchmarks
generated using bundled Mollusk program binaries.

| Instruction | SPL Token | Token-2022 |
| --- | ---: | ---: |
| Transfer | 4,645 CU | 1,296 CU |
| TransferChecked | 6,173 CU | 1,587 CU |

These results apply to the included program
binaries, runtime dependencies, and account
fixtures.

They should not be interpreted as universal
mainnet costs or as evidence that one token
program is always more efficient.

The datasets and methodology are available at:

https://c-uwatch.vercel.app/benchmarks

## CLI reference

| Command | Purpose |
| --- | --- |
| compare | Compare individual compute measurements |
| compare-files | Compare benchmark JSON suites |
| bench | Execute the example program |
| run-config | Run configured benchmark scenarios |
| bench-token | Benchmark standard token instructions |
| profile-logs | Reconstruct invocation trees from logs |
| profile | Execute and profile a configured scenario |
| profile-cpi | Profile the included SPL Token CPI example |

Use `cuwatch <command> --help` for detailed
arguments and options.

## Local web development

```bash
cd web
npm ci
```

Copy the example environment configuration:

```bash
cp .env.example .env.local
```

The public Solana RPC endpoint is sufficient
for initial local testing, subject to its limits.

Upstash Redis credentials are optional during
local development. Without them, CUWatch uses
process-local caching and rate limiting.

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

## Testing

### Rust

Build both example SBF programs before running
the complete execution test suite.

```bash
cargo fmt --check
cargo clippy --locked -- -D warnings
cargo test --locked -- --include-ignored
```

### TypeScript

```bash
cd web

npm test
npm run lint
npx tsc --noEmit
npm run build
```

The test suite covers benchmark validation,
regression analysis, invocation parsing,
compute accounting, partial attribution,
caching, rate limiting, and RPC validation.

## Deployment

The web application is deployed through Vercel
using `web` as the project root.

Production infrastructure uses:

- Solana RPC through Helius
- Shared Redis transaction caching
- Distributed request rate limiting
- Process-local request deduplication
- Bounded RPC response processing

Environment variables:

| Variable | Purpose |
| --- | --- |
| SOLANA_RPC_URL | Server-side Solana RPC endpoint |
| UPSTASH_REDIS_REST_URL | Redis REST endpoint |
| UPSTASH_REDIS_REST_TOKEN | Redis authentication |
| TRUST_PROXY_IP | Enable trusted proxy IP identification |

Only enable trusted proxy IP identification
when the hosting infrastructure guarantees
the forwarded client IP header.

Never expose RPC or Redis credentials in
client-side code.

## Project status

CUWatch is currently an early-stage public beta.

Known limitations include:

- Incomplete or truncated runtime logs can limit
  execution reconstruction and compute attribution.
- Historical transaction availability depends
  on the configured RPC provider.
- Local benchmark results depend on the runtime,
  program binary, and account fixtures.
- Request deduplication is process-local.
- General-purpose external CPI configuration
  is not yet supported.

## Roadmap

- [x] Local Solana compute benchmarking
- [x] Configurable benchmark scenarios
- [x] Automated compute regression checks
- [x] Reproducible benchmark fingerprints
- [x] Public benchmark library
- [x] CPI execution profiling
- [x] Interactive compute visualization
- [x] Mainnet transaction analysis
- [x] Partial compute attribution
- [x] Shareable transaction URLs
- [x] Distributed caching and rate limiting
- [x] Public web deployment
- [ ] Reusable GitHub Action
- [ ] Prebuilt CLI release binaries
- [ ] Generic CPI dependency configuration
- [ ] Expanded program identification
- [ ] Additional benchmark datasets

## Contributing

Bug reports, benchmark contributions,
documentation improvements, and pull requests
are welcome.

See [CONTRIBUTING.md](CONTRIBUTING.md)
for development guidelines.

For security-related issues, see
[SECURITY.md](SECURITY.md).

## License

CUWatch is available under the MIT License.

See [LICENSE](LICENSE) for details.
