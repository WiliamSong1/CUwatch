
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

export interface SuiteComparison {
    program: string;
    comparisons: Comparison[];
    added: string[];
    removed: string[];
    regressionCount: number;
    passed: boolean;
    verifiedMetadata: boolean;
}

function isObject(
    value: unknown
): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isNonEmptyString(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        value.trim().length > 0
    );
}

function isValidHash(
    value: unknown
): value is string {
    return (
        typeof value === "string" &&
        /^[a-f0-9]{64}$/i.test(value)
    );
}

export function validateBenchmarkSuite(
    value: unknown
): BenchmarkSuite {
    if (!isObject(value)) {
        throw new Error(
            "Benchmark file must contain a JSON object"
        );
    }

    if (!isNonEmptyString(value.program)) {
        throw new Error(
            "Program name is missing or invalid"
        );
    }

    if (
        !Array.isArray(value.benchmarks) ||
        value.benchmarks.length === 0
    ) {
        throw new Error(
            "Benchmark suite cannot be empty"
        );
    }

    const names = new Set<string>();

    const benchmarks: Benchmark[] =
        value.benchmarks.map((item: unknown) => {
            if (!isObject(item)) {
                throw new Error("Invalid benchmark entry");
            }

            if (!isNonEmptyString(item.name)) {
                throw new Error("Invalid benchmark name");
            }

            if (names.has(item.name)) {
                throw new Error(
                    `Duplicate benchmark: ${item.name}`
                );
            }

            if (
                typeof item.compute_units !== "number" ||
                !Number.isSafeInteger(item.compute_units) ||
                item.compute_units <= 0
            ) {
                throw new Error(
                    `Invalid compute units for ${item.name}`
                );
            }

            names.add(item.name);

            return {
                name: item.name,
                compute_units: item.compute_units,
            };
        });

    let metadata: BenchmarkMetadata | undefined;

    if (
        value.metadata !== undefined &&
        value.metadata !== null
    ) {
        const meta = value.metadata;

        if (!isObject(meta)) {
            throw new Error("Invalid benchmark metadata");
        }

        if (meta.schema_version !== 1) {
            throw new Error(
                "Unsupported benchmark schema version"
            );
        }

        if (
            !isNonEmptyString(meta.cuwatch_version) ||
            !isNonEmptyString(meta.engine)
        ) {
            throw new Error(
                "Invalid execution engine or CUWatch version"
            );
        }

        if (
            !isValidHash(meta.runtime_lock_sha256) ||
            !isValidHash(meta.program_sha256) ||
            !isValidHash(meta.config_sha256)
        ) {
            throw new Error(
                "Invalid SHA-256 benchmark fingerprints"
            );
        }

        metadata = {
            schema_version: meta.schema_version,
            cuwatch_version: meta.cuwatch_version,
            engine: meta.engine,
            runtime_lock_sha256: meta.runtime_lock_sha256,
            program_sha256: meta.program_sha256,
            config_sha256: meta.config_sha256,
        };
    }

    return {
        program: value.program,
        benchmarks,
        metadata,
    };
}

export function parseBenchmarkFile(
    contents: string
): BenchmarkSuite {
    let parsed: unknown;

    try {
        parsed = JSON.parse(contents);
    } catch {
        throw new Error("File contains invalid JSON");
    }

    return validateBenchmarkSuite(parsed);
}

export function validateCompatibility(
    baseline: BenchmarkSuite,
    current: BenchmarkSuite
): boolean {
    if (baseline.program !== current.program) {
        throw new Error(
            "Cannot compare different Solana programs"
        );
    }

    const base = baseline.metadata;
    const head = current.metadata;

    if (!base && !head) {
        return false;
    }

    if (!base || !head) {
        throw new Error(
            "Cannot compare legacy and metadata-enabled results"
        );
    }

    if (base.schema_version !== head.schema_version) {
        throw new Error("Schema versions differ");
    }

    if (base.engine !== head.engine) {
        throw new Error("Execution engines differ");
    }

    if (base.cuwatch_version !== head.cuwatch_version) {
        throw new Error("CUWatch versions differ");
    }

    if (
        base.runtime_lock_sha256 !==
        head.runtime_lock_sha256
    ) {
        throw new Error(
            "Runtime dependency fingerprints differ"
        );
    }

    if (base.config_sha256 !== head.config_sha256) {
        throw new Error(
            "Benchmark configuration fingerprints differ"
        );
    }

    // Program binary fingerprints may differ.
    // Comparing different program versions is intentional.

    return true;
}

export function analyzeSuites(
    baselineInput: BenchmarkSuite,
    currentInput: BenchmarkSuite,
    threshold = 10
): SuiteComparison {
    if (!Number.isFinite(threshold) || threshold < 0) {
        throw new Error("Invalid regression threshold");
    }

    const baseline =
        validateBenchmarkSuite(baselineInput);

    const current =
        validateBenchmarkSuite(currentInput);

    const verifiedMetadata =
        validateCompatibility(baseline, current);

    const currentMap = new Map(
        current.benchmarks.map((benchmark) => [
            benchmark.name,
            benchmark,
        ])
    );

    const baselineNames = new Set(
        baseline.benchmarks.map(
            (benchmark) => benchmark.name
        )
    );

    const comparisons: Comparison[] = [];
    const removed: string[] = [];

    for (const benchmark of baseline.benchmarks) {
        const updated = currentMap.get(benchmark.name);

        if (!updated) {
            removed.push(benchmark.name);
            continue;
        }

        const delta =
            updated.compute_units -
            benchmark.compute_units;

        const percentChange =
            (delta / benchmark.compute_units) * 100;

        comparisons.push({
            name: benchmark.name,
            baseline: benchmark.compute_units,
            current: updated.compute_units,
            delta,
            percentChange,
            isRegression: percentChange > threshold,
        });
    }

    const added = current.benchmarks
        .filter(
            (benchmark) =>
                !baselineNames.has(benchmark.name)
        )
        .map((benchmark) => benchmark.name);

    const regressionCount = comparisons.filter(
        (item) => item.isRegression
    ).length;

    return {
        program: baseline.program,
        comparisons,
        added,
        removed,
        regressionCount,
        passed:
            regressionCount === 0 &&
            removed.length === 0,
        verifiedMetadata,
    };
}

// Preserve compatibility with our existing homepage.
export function compareSuites(
    baseline: BenchmarkSuite,
    current: BenchmarkSuite,
    threshold = 10
): Comparison[] {
    return analyzeSuites(
        baseline,
        current,
        threshold
    ).comparisons;
}
