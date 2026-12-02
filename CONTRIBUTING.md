
# Contributing to CUWatch

Thank you for your interest in improving CUWatch.

CUWatch welcomes contributions from Solana developers,
Rust engineers, frontend developers, and performance
researchers.

## Ways to contribute

- Report bugs and unexpected compute measurements.
- Improve benchmarking scenarios.
- Contribute reproducible benchmark datasets.
- Improve execution profiling.
- Add verified Solana program identifiers.
- Improve documentation and frontend usability.
- Expand automated test coverage.

## Development workflow

1. Fork the repository.
2. Clone your fork.
3. Create a feature branch.
4. Implement and test your changes.
5. Open a pull request describing the changes.

For example:

```bash
git checkout -b feat/improve-profiler
```

## Rust development

Build the required example SBF programs using the
toolchain documented in the README.

Before submitting Rust changes, run:

```bash
cargo fmt --check
cargo clippy --locked -- -D warnings
cargo test --locked -- --include-ignored
```

## Web development

```bash
cd web
npm ci
npm test
npm run lint
npx tsc --noEmit
npm run build
```

## Benchmark contributions

Benchmark results should include sufficient information
for another developer to reproduce the experiment.

Include:

- Program identity and binary version
- Runtime dependency versions
- Instruction data
- Account fixtures
- Benchmark configuration
- Compute measurements
- Known limitations

Do not present controlled benchmark measurements as
universal mainnet performance results.

## Profiling accuracy

CUWatch prioritizes measurement correctness.

Missing compute measurements must remain unknown
unless a reliable measurement source is available.

Avoid double-counting nested inclusive compute.

Clearly distinguish measured, uncovered, and
unavailable compute.

## Pull requests

A good pull request includes:

- A description of the problem being addressed.
- A summary of the implementation.
- Relevant automated tests.
- Benchmark results where applicable.
- Documentation updates where necessary.

Keep changes focused and avoid unrelated modifications.

## Security

Do not commit API keys, RPC credentials, Redis tokens,
wallet keypairs, or private environment files.

See SECURITY.md for vulnerability reporting.
