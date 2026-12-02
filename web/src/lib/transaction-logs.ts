
import type {
    Invocation,
    ExecutionProfile,
} from "./profiles";

export interface TransactionData {
    schema_version: number;
    source: string;
    network: string;
    signature: string;
    slot: number;
    block_time: number | null;
    version: number | "legacy";
    execution_success: boolean;
    execution_error: unknown;
    fee_lamports: number;
    runtime_compute_units: number | null;
    logs: string[] | null;
}

export interface TransactionAnalysis {
    profile: ExecutionProfile;
    warnings: string[];
    accounting_matches: boolean | null;
    unaccounted_compute: number | null;
}

interface ActiveInvocation {
    program_id: string;
    depth: number;
    inclusive_cu: number | null;
    children: Invocation[];
}

const INVOKE =
    /^Program (\S+) invoke \[(\d+)\]$/;

const CONSUMED =
    /^Program (\S+) consumed (\d+) of (\d+) compute units$/;

const COMPLETED =
    /^Program (\S+) (success|failed:.*)$/;

const MAX_DEPTH = 64;
const MAX_INVOCATIONS = 5000;

export function analyzeTransaction(
    transaction: TransactionData
): TransactionAnalysis {
    const roots: Invocation[] = [];
    const stack: ActiveInvocation[] = [];
    const warnings: string[] = [];

    let invocationCount = 0;
    let complete = true;

    if (!transaction.logs?.length) {
        warnings.push(
            "Runtime logs are unavailable for this transaction"
        );

        complete = false;
    }

    function warn(message: string) {
        warnings.push(message);
        complete = false;
    }

    for (const raw of transaction.logs ?? []) {
        const line = raw.trim();

        if (line === "Log truncated") {
            warn("Runtime logs were truncated");
            break;
        }

        const invoke = line.match(INVOKE);

        if (invoke) {
            const programId = invoke[1];
            const depth = Number(invoke[2]);

            if (
                depth !== stack.length + 1 ||
                depth > MAX_DEPTH
            ) {
                warn("Unexpected invocation depth");
                break;
            }

            if (invocationCount >= MAX_INVOCATIONS) {
                warn("Invocation count limit exceeded");
                break;
            }

            stack.push({
                program_id: programId,
                depth,
                inclusive_cu: null,
                children: [],
            });

            invocationCount++;

            continue;
        }

        const consumed = line.match(CONSUMED);

        if (consumed) {
            const frame = stack.at(-1);
            const amount = Number(consumed[2]);
            const available = Number(consumed[3]);

            if (
                !frame ||
                frame.program_id !== consumed[1]
            ) {
                warn("Compute log program mismatch");
                break;
            }

            if (
                !Number.isSafeInteger(amount) ||
                !Number.isSafeInteger(available) ||
                amount < 0 ||
                amount > available
            ) {
                warn("Invalid compute measurement");
                break;
            }

            if (frame.inclusive_cu !== null) {
                warn("Duplicate compute measurement");
                break;
            }

            frame.inclusive_cu = amount;

            continue;
        }

        const completed = line.match(COMPLETED);

        if (completed) {
            const frame = stack.at(-1);

            if (
                !frame ||
                frame.program_id !== completed[1]
            ) {
                warn("Invocation completion mismatch");
                break;
            }

            stack.pop();

            let exclusive: number | null = null;

            const childrenKnown = frame.children.every(
                (child) => child.inclusive_cu !== null
            );

            if (
                frame.inclusive_cu !== null &&
                childrenKnown
            ) {
                const childrenTotal =
                    frame.children.reduce(
                        (sum, child) =>
                            sum + (child.inclusive_cu ?? 0),
                        0
                    );

                if (
                    Number.isSafeInteger(childrenTotal) &&
                    childrenTotal <= frame.inclusive_cu
                ) {
                    exclusive =
                        frame.inclusive_cu - childrenTotal;
                } else {
                    warn(
                        "Child compute exceeds parent compute"
                    );
                }
            }

            if (
                frame.inclusive_cu === null ||
                exclusive === null
            ) {
                complete = false;
            }

            const node: Invocation = {
                program_id: frame.program_id,
                depth: frame.depth,
                inclusive_cu: frame.inclusive_cu,
                exclusive_cu: exclusive,
                success: completed[2] === "success",
                children: frame.children,
            };

            const parent = stack.at(-1);

            if (parent) {
                parent.children.push(node);
            } else {
                roots.push(node);
            }
        }
    }

    if (stack.length > 0) {
        warn("Incomplete invocation stack");
    }

    // Only finalized invocation trees are returned.
    // Never treat unfinished calls as failed or successful.

    let finalizedCount = 0;
    let finalizedDepth = 0;

    function count(node: Invocation) {
        finalizedCount++;

        finalizedDepth = Math.max(
            finalizedDepth,
            node.depth
        );

        node.children.forEach(count);
    }

    roots.forEach(count);

    if (finalizedCount !== invocationCount) {
        complete = false;
    }

    if (roots.length === 0) {
        warn("No completed root invocations found");
    }

    let knownRootTotal = 0;

    for (const root of roots) {
        if (root.inclusive_cu !== null) {
            knownRootTotal += root.inclusive_cu;
        }
    }

    if (!Number.isSafeInteger(knownRootTotal)) {
        warn("Compute total exceeds safe integer range");
    }

    const total =
        roots.length > 0 &&
        stack.length === 0 &&
        warnings.length === 0 &&
        roots.every(
            (root) => root.inclusive_cu !== null
        )
            ? knownRootTotal
            : null;

    const runtime =
        transaction.runtime_compute_units;

    const matches =
        runtime !== null && total !== null
            ? runtime === total
            : null;

    const unaccounted =
        runtime !== null && total !== null
            ? runtime - total
            : null;

    if (!complete && warnings.length === 0) {
        warnings.push(
            "One or more invocations have missing compute measurements"
        );
    }

    if (matches === false) {
        warnings.push(
            "Logged compute differs from transaction compute"
        );
    }

    return {
        profile: {
            roots,
            total_cu: total,
            invocation_count: finalizedCount,
            max_depth: finalizedDepth,
            complete_attribution:
                complete && roots.length > 0,
        },
        warnings,
        accounting_matches: matches,
        unaccounted_compute: unaccounted,
    };
}
