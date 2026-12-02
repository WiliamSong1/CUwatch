
export interface Invocation {
    program_id: string;
    depth: number;
    inclusive_cu: number | null;
    exclusive_cu: number | null;
    success: boolean;
    children: Invocation[];
}

export interface ExecutionProfile {
    roots: Invocation[];
    total_cu: number | null;
    invocation_count: number;
    max_depth: number;
    complete_attribution: boolean;
}

export interface ScenarioProfile {
    schema_version: number;
    program: string;
    program_id: string;
    scenario: string;
    engine: string;
    program_sha256: string;
    runtime_compute_units: number;
    logged_compute_units: number | null;
    accounting_matches: boolean | null;
    execution_success: boolean;
    execution_result: string;
    profile: ExecutionProfile;
    logs: string[];
}

export interface FlameFrame {
    id: string;
    invocation: Invocation;
    x: number;
    width: number;
    depth: number;
}

export interface ProgramSummary {
    program_id: string;
    invocations: number;
    exclusive_cu: number | null;
    failed_invocations: number;
}

const MAX_DEPTH = 64;
const MAX_INVOCATIONS = 5000;

const TOKEN_PROGRAM =
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

const TOKEN_2022_PROGRAM =
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export function programLabel(
    id: string,
    profile?: ScenarioProfile
): string {
    if (id === TOKEN_PROGRAM) return "SPL Token";

    if (id === TOKEN_2022_PROGRAM) {
        return "Token-2022";
    }

    if (id === profile?.program_id) {
        return profile.program;
    }

    if (id === "11111111111111111111111111111111") {
        return "System Program";
    }
    if (
        id ===
        "ComputeBudget111111111111111111111111111111"
    ) {
        return "Compute Budget Program";
    }

    return id.length > 16
        ? `${id.slice(0, 8)}...${id.slice(-6)}`
        : id;

}


function asObject(
    value: unknown
): Record<string, unknown> {
    if (
        typeof value !== "object" ||
        value === null ||
        Array.isArray(value)
    ) {
        throw new Error("Expected a JSON object");
    }

    return value as Record<string, unknown>;
}

function readString(
    value: unknown,
    field: string
): string {
    if (
        typeof value !== "string" ||
        value.trim().length === 0
    ) {
        throw new Error(`Invalid ${field}`);
    }

    return value;
}

function readInteger(
    value: unknown,
    field: string
): number {
    if (
        typeof value !== "number" ||
        !Number.isSafeInteger(value) ||
        value < 0
    ) {
        throw new Error(`Invalid ${field}`);
    }

    return value;
}

function readCompute(
    value: unknown,
    field: string
): number | null {
    if (value === null) return null;

    return readInteger(value, field);
}

function readBoolean(
    value: unknown,
    field: string
): boolean {
    if (typeof value !== "boolean") {
        throw new Error(`Invalid ${field}`);
    }

    return value;
}

function safeAdd(a: number, b: number): number {
    const total = a + b;

    if (!Number.isSafeInteger(total)) {
        throw new Error("Compute total overflow");
    }

    return total;
}

export function validateProfile(
    input: unknown
): ScenarioProfile {
    const value = asObject(input);

    if (value.schema_version !== 1) {
        throw new Error("Unsupported profile schema");
    }

    const tree = asObject(value.profile);

    if (
        !Array.isArray(tree.roots) ||
        tree.roots.length === 0
    ) {
        throw new Error("Profile has no root invocations");
    }

    let invocationCount = 0;
    let maxDepth = 0;
    let complete = true;

    function validateInvocation(
        input: unknown,
        expectedDepth: number
    ): Invocation {
        if (expectedDepth > MAX_DEPTH) {
            throw new Error("Invocation depth limit exceeded");
        }

        invocationCount++;

        if (invocationCount > MAX_INVOCATIONS) {
            throw new Error("Invocation count limit exceeded");
        }

        const node = asObject(input);

        const programId = readString(
            node.program_id,
            "program ID"
        );

        const depth = readInteger(
            node.depth,
            "invocation depth"
        );

        if (depth !== expectedDepth) {
            throw new Error("Invalid invocation hierarchy");
        }

        maxDepth = Math.max(maxDepth, depth);

        const inclusive = readCompute(
            node.inclusive_cu,
            "inclusive compute"
        );

        const exclusive = readCompute(
            node.exclusive_cu,
            "exclusive compute"
        );

        const success = readBoolean(
            node.success,
            "invocation status"
        );

        if (!Array.isArray(node.children)) {
            throw new Error("Invalid invocation children");
        }

        const children = node.children.map((child) =>
            validateInvocation(child, depth + 1)
        );

        let childrenTotal = 0;
        let childrenKnown = true;

        for (const child of children) {
            if (child.inclusive_cu === null) {
                childrenKnown = false;
            } else {
                childrenTotal = safeAdd(
                    childrenTotal,
                    child.inclusive_cu
                );
            }
        }

        if (
            inclusive !== null &&
            childrenTotal > inclusive
        ) {
            throw new Error(
                "Child compute exceeds parent compute"
            );
        }

        if (inclusive !== null && childrenKnown) {
            const expectedExclusive =
                inclusive - childrenTotal;

            if (exclusive !== expectedExclusive) {
                throw new Error(
                    `Invalid exclusive compute for ${programId}`
                );
            }
        } else if (exclusive !== null) {
            throw new Error(
                "Exclusive compute cannot be verified"
            );
        }

        if (inclusive === null || exclusive === null) {
            complete = false;
        }

        return {
            program_id: programId,
            depth,
            inclusive_cu: inclusive,
            exclusive_cu: exclusive,
            success,
            children,
        };
    }

    const roots = tree.roots.map((root) =>
        validateInvocation(root, 1)
    );

    let total: number | null = 0;

    for (const root of roots) {
        if (total === null || root.inclusive_cu === null) {
            total = null;
        } else {
            total = safeAdd(total, root.inclusive_cu);
        }
    }

    if (tree.invocation_count !== invocationCount) {
        throw new Error("Invocation count mismatch");
    }

    if (tree.max_depth !== maxDepth) {
        throw new Error("Maximum depth mismatch");
    }

    if (tree.total_cu !== total) {
        throw new Error("Logged compute total mismatch");
    }

    if (tree.complete_attribution !== complete) {
        throw new Error("Attribution status mismatch");
    }

    const runtime = readInteger(
        value.runtime_compute_units,
        "runtime compute units"
    );

    const matches =
        total === null ? null : runtime === total;

    if (value.logged_compute_units !== total) {
        throw new Error("Reported log total mismatch");
    }

    if (value.accounting_matches !== matches) {
        throw new Error("Accounting status mismatch");
    }

    const programId = readString(
        value.program_id,
        "program ID"
    );

    const executionSuccess = readBoolean(
        value.execution_success,
        "execution status"
    );

    // ScenarioProfile represents one top-level instruction.
    if (
        roots.length !== 1 ||
        roots[0].program_id !== programId
    ) {
        throw new Error("Root program mismatch");
    }

    if (roots[0].success !== executionSuccess) {
        throw new Error("Execution result mismatch");
    }

    const hash = readString(
        value.program_sha256,
        "program fingerprint"
    );

    if (!/^[a-f0-9]{64}$/i.test(hash)) {
        throw new Error("Invalid program fingerprint");
    }

    if (
        !Array.isArray(value.logs) ||
        !value.logs.every(
            (log: unknown) => typeof log === "string"
        )
    ) {
        throw new Error("Invalid runtime logs");
    }

    return {
        schema_version: 1,
        program: readString(value.program, "program"),
        program_id: programId,
        scenario: readString(value.scenario, "scenario"),
        engine: readString(value.engine, "engine"),
        program_sha256: hash,
        runtime_compute_units: runtime,
        logged_compute_units: total,
        accounting_matches: matches,
        execution_success: executionSuccess,
        execution_result: readString(
            value.execution_result,
            "execution result"
        ),
        profile: {
            roots,
            total_cu: total,
            invocation_count: invocationCount,
            max_depth: maxDepth,
            complete_attribution: complete,
        },
        logs: value.logs as string[],
    };
}

export function buildFlameFrames(
    profile: ExecutionProfile
): FlameFrame[] {
    const total = profile.total_cu;

    // Never invent widths for unknown compute values.
    if (
        total === null ||
        total <= 0 ||
        !profile.complete_attribution
    ) {
        return [];
    }

    const frames: FlameFrame[] = [];

    function visit(
        node: Invocation,
        start: number,
        id: string
    ) {
        const width =
            ((node.inclusive_cu ?? 0) / total!) * 100;

        frames.push({
            id,
            invocation: node,
            x: (start / total!) * 100,
            width,
            depth: node.depth,
        });

        let cursor = start;

        node.children.forEach((child, index) => {
            visit(child, cursor, `${id}.${index}`);

            cursor += child.inclusive_cu ?? 0;
        });
    }

    let cursor = 0;

    profile.roots.forEach((root, index) => {
        visit(root, cursor, String(index));

        cursor += root.inclusive_cu ?? 0;
    });

    return frames;
}

export function aggregatePrograms(
    profile: ExecutionProfile
): ProgramSummary[] {
    const programs =
        new Map<string, ProgramSummary>();

    function visit(node: Invocation) {
        let summary = programs.get(node.program_id);

        if (!summary) {
            summary = {
                program_id: node.program_id,
                invocations: 0,
                exclusive_cu: 0,
                failed_invocations: 0,
            };

            programs.set(node.program_id, summary);
        }

        summary.invocations++;

        if (!node.success) {
            summary.failed_invocations++;
        }

        if (
            summary.exclusive_cu === null ||
            node.exclusive_cu === null
        ) {
            summary.exclusive_cu = null;
        } else {
            summary.exclusive_cu = safeAdd(
                summary.exclusive_cu,
                node.exclusive_cu
            );
        }

        node.children.forEach(visit);
    }

    profile.roots.forEach(visit);

    return [...programs.values()].sort(
        (a, b) =>
            (b.exclusive_cu ?? -1) -
            (a.exclusive_cu ?? -1)
    );
}

export function flattenInvocations(
    profile: ExecutionProfile
): { id: string; invocation: Invocation }[] {
    const entries: {
        id: string;
        invocation: Invocation;
    }[] = [];

    function visit(node: Invocation, id: string) {
        entries.push({
            id,
            invocation: node,
        });

        node.children.forEach((child, index) =>
            visit(child, `${id}.${index}`)
        );
    }

    profile.roots.forEach((root, index) =>
        visit(root, String(index))
    );

    return entries;
}
