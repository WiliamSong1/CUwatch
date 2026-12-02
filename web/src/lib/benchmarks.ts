export interface Benchmark {
    name: string;
    compute_units: number;
}

export interface BenchmarkMetadata {
    schema_version: number;
    cuwatch_version: string;
    engine: string;
    runtime_lock_sha256: string;
    program_sha256: string;
    config_sha256: string;
}

export interface BenchmarkSuite {
    program: string;
    benchmarks: Benchmark[];
    metadata?: BenchmarkMetadata;
}

export interface Comparison {
    name: string;
    baseline: number;
    current: number;
    delta: number;
    percentChange: number;
    isRegression: boolean;
}

export function compareSuites(
    baseline: BenchmarkSuite,
    current: BenchmarkSuite,
    threshold: number = 10
): Comparison[] {
    if (!Number.isFinite(threshold) || threshold < 0) {
        throw new Error("Invalid regression threshold");
    }

    if (baseline.program !== current.program) {
        throw new Error("Cannot compare different programs");
    }

    const currentMap = new Map(
        current.benchmarks.map((benchmark) => [
            benchmark.name,
            benchmark,
        ])
    );

    return baseline.benchmarks.map((benchmark) => {
        const updated = currentMap.get(benchmark.name);

        if (!updated) {
            throw new Error(
                `Missing benchmark: ${benchmark.name}`
            );
        }

        if (benchmark.compute_units <= 0) {
            throw new Error("Invalid baseline compute units");
        }

        const delta =
            updated.compute_units - benchmark.compute_units;

        const percentChange =
            (delta / benchmark.compute_units) * 100;

        return {
            name: benchmark.name,
            baseline: benchmark.compute_units,
            current: updated.compute_units,
            delta,
            percentChange,
            isRegression: percentChange > threshold,
        };
    });
}