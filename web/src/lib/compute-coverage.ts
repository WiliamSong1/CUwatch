
import type {
    ExecutionProfile,
    Invocation,
    FlameFrame,
} from "./profiles";

export interface MissingMeasurement {
    id: string;
    program_id: string;
    depth: number;
    missing_inclusive: boolean;
    missing_exclusive: boolean;
}

export interface ComputeCoverage {
    measured_cu: number;
    uncovered_cu: number | null;
    coverage_percent: number | null;
    missing_measurements: MissingMeasurement[];
    inconsistent: boolean;
}

export function calculateCoverage(
    profile: ExecutionProfile,
    runtimeCompute: number | null
): ComputeCoverage {
    let measured = 0;
    let inconsistent = false;

    const missing: MissingMeasurement[] = [];

    function visit(
        node: Invocation,
        id: string,
        measuredAncestor: boolean
    ) {
        const known = node.inclusive_cu !== null;

        if (known && !measuredAncestor) {
            measured += node.inclusive_cu!;
        }

        if (
            node.inclusive_cu === null ||
            node.exclusive_cu === null
        ) {
            missing.push({
                id,
                program_id: node.program_id,
                depth: node.depth,
                missing_inclusive:
                    node.inclusive_cu === null,
                missing_exclusive:
                    node.exclusive_cu === null,
            });
        }

        node.children.forEach((child, index) => {
            visit(
                child,
                `${id}.${index}`,
                measuredAncestor || known
            );
        });
    }

    profile.roots.forEach((root, index) => {
        visit(root, String(index), false);
    });

    inconsistent =
        !Number.isSafeInteger(measured) ||
        (runtimeCompute !== null &&
            measured > runtimeCompute);

    const uncovered =
        runtimeCompute !== null && !inconsistent
            ? runtimeCompute - measured
            : null;

    const percentage =
        runtimeCompute !== null &&
        runtimeCompute > 0 &&
        !inconsistent
            ? (measured / runtimeCompute) * 100
            : null;

    return {
        measured_cu: measured,
        uncovered_cu: uncovered,
        coverage_percent: percentage,
        missing_measurements: missing,
        inconsistent,
    };
}

export function buildPartialFlameFrames(
    profile: ExecutionProfile,
    runtimeCompute: number | null
): FlameFrame[] {
    const coverage = calculateCoverage(
        profile,
        runtimeCompute
    );

    const total = runtimeCompute;

    if (
        total === null ||
        total <= 0 ||
        coverage.inconsistent
    ) {
        return [];
    }

    const frames: FlameFrame[] = [];
    let invalidLayout = false;

    function visit(
        node: Invocation,
        start: number,
        id: string
    ): number {
        // Unknown invocations receive no invented width.
        // Their measured descendants can still be shown.
        if (node.inclusive_cu === null) {
            let cursor = start;

            node.children.forEach((child, index) => {
                cursor += visit(
                    child,
                    cursor,
                    `${id}.${index}`
                );
            });

            return cursor - start;
        }

        const amount = node.inclusive_cu;

        frames.push({
            id,
            invocation: node,
            x: (start / total!) * 100,
            width: (amount / total!) * 100,
            depth: node.depth,
        });

        let cursor = start;

        node.children.forEach((child, index) => {
            cursor += visit(
                child,
                cursor,
                `${id}.${index}`
            );
        });

        if (cursor - start > amount) {
            invalidLayout = true;
        }

        return amount;
    }

    let cursor = 0;

    profile.roots.forEach((root, index) => {
        cursor += visit(root, cursor, String(index));
    });

    if (invalidLayout || cursor > total) {
        return [];
    }

    return frames;
}
