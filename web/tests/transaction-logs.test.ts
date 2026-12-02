
import test from "node:test";
import assert from "node:assert/strict";

import {
    analyzeTransaction,
    type TransactionData,
} from "../src/lib/transaction-logs";

import {
    calculateCoverage,
    buildPartialFlameFrames,
} from "../src/lib/compute-coverage";

function transaction(
    logs: string[] | null,
    compute: number | null = 10000
): TransactionData {
    return {
        schema_version: 1,
        source: "test",
        network: "test",
        signature: "synthetic-test-signature",
        slot: 1,
        block_time: null,
        version: "legacy",
        execution_success: true,
        execution_error: null,
        fee_lamports: 5000,
        runtime_compute_units: compute,
        logs,
    };
}

test("parses a single invocation", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program A consumed 10000 of 200000 compute units",
            "Program A success",
        ])
    );

    assert.equal(result.profile.invocation_count, 1);
    assert.equal(result.profile.max_depth, 1);
    assert.equal(result.profile.total_cu, 10000);
    assert.equal(result.accounting_matches, true);
});

test("parses multiple root invocations", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program A consumed 6000 of 200000 compute units",
            "Program A success",
            "Program B invoke [1]",
            "Program B consumed 4000 of 194000 compute units",
            "Program B success",
        ])
    );

    assert.equal(result.profile.roots.length, 2);
    assert.equal(result.profile.total_cu, 10000);
    assert.equal(result.accounting_matches, true);
});

test("calculates nested exclusive compute", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program B invoke [2]",
            "Program B consumed 4000 of 200000 compute units",
            "Program B success",
            "Program A consumed 10000 of 200000 compute units",
            "Program A success",
        ])
    );

    const root = result.profile.roots[0];

    assert.equal(root.inclusive_cu, 10000);
    assert.equal(root.exclusive_cu, 6000);
    assert.equal(root.children[0].exclusive_cu, 4000);
});

test("does not double count nested compute", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program B invoke [2]",
            "Program B consumed 4000 of 200000 compute units",
            "Program B success",
            "Program A consumed 10000 of 200000 compute units",
            "Program A success",
        ])
    );

    const coverage = calculateCoverage(
        result.profile,
        10000
    );

    assert.equal(coverage.measured_cu, 10000);
    assert.equal(coverage.coverage_percent, 100);
    assert.equal(coverage.uncovered_cu, 0);
});

test("handles an unmeasured native invocation", () => {
    const result = analyzeTransaction(
        transaction([
            "Program 11111111111111111111111111111111 invoke [1]",
            "Program 11111111111111111111111111111111 success",
        ], 150)
    );

    const coverage = calculateCoverage(
        result.profile,
        150
    );

    assert.equal(result.profile.complete_attribution, false);
    assert.equal(result.profile.roots[0].inclusive_cu, null);
    assert.equal(coverage.measured_cu, 0);
    assert.equal(coverage.uncovered_cu, 150);
    assert.equal(coverage.coverage_percent, 0);
});

test("recovers measured sibling invocations", () => {
    const result = analyzeTransaction(
        transaction([
            "Program Native invoke [1]",
            "Program Native success",
            "Program Token invoke [1]",
            "Program Token consumed 9000 of 200000 compute units",
            "Program Token success",
        ])
    );

    const coverage = calculateCoverage(
        result.profile,
        10000
    );

    assert.equal(coverage.measured_cu, 9000);
    assert.equal(coverage.uncovered_cu, 1000);
    assert.equal(coverage.coverage_percent, 90);

    assert.equal(
        coverage.missing_measurements.length,
        1
    );
});

test("recovers a measured child of an unknown parent", () => {
    const result = analyzeTransaction(
        transaction([
            "Program Parent invoke [1]",
            "Program Child invoke [2]",
            "Program Child consumed 4000 of 200000 compute units",
            "Program Child success",
            "Program Parent success",
        ])
    );

    const coverage = calculateCoverage(
        result.profile,
        10000
    );

    assert.equal(coverage.measured_cu, 4000);
    assert.equal(coverage.coverage_percent, 40);
});

test("distinguishes coverage from attribution", () => {
    const result = analyzeTransaction(
        transaction([
            "Program Parent invoke [1]",
            "Program Native invoke [2]",
            "Program Native success",
            "Program Parent consumed 10000 of 200000 compute units",
            "Program Parent success",
        ])
    );

    const coverage = calculateCoverage(
        result.profile,
        10000
    );

    assert.equal(coverage.coverage_percent, 100);
    assert.equal(result.profile.complete_attribution, false);
    assert.equal(result.profile.roots[0].exclusive_cu, null);
});

test("generates a partial proportional flame graph", () => {
    const result = analyzeTransaction(
        transaction([
            "Program Native invoke [1]",
            "Program Native success",
            "Program Token invoke [1]",
            "Program Token consumed 9000 of 200000 compute units",
            "Program Token success",
        ])
    );

    const frames = buildPartialFlameFrames(
        result.profile,
        10000
    );

    assert.equal(frames.length, 1);
    assert.equal(frames[0].id, "1");
    assert.equal(frames[0].width, 90);
    assert.equal(frames[0].invocation.program_id, "Token");
});

test("handles unavailable runtime logs", () => {
    const result = analyzeTransaction(
        transaction(null)
    );

    assert.equal(result.profile.roots.length, 0);
    assert.equal(result.profile.complete_attribution, false);
    assert.ok(result.warnings.length > 0);
});

test("handles truncated invocation logs", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program B invoke [2]",
            "Log truncated",
        ])
    );

    assert.equal(result.profile.complete_attribution, false);
    assert.equal(result.profile.total_cu, null);

    assert.ok(
        result.warnings.includes(
            "Runtime logs were truncated"
        )
    );
});

test("detects inconsistent compute coverage", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program A consumed 12000 of 200000 compute units",
            "Program A success",
        ])
    );

    const coverage = calculateCoverage(
        result.profile,
        10000
    );

    assert.equal(coverage.inconsistent, true);
    assert.equal(coverage.coverage_percent, null);

    assert.equal(
        buildPartialFlameFrames(
            result.profile,
            10000
        ).length,
        0
    );
});

test("rejects mismatched invocation completion", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program B success",
        ])
    );

    assert.equal(result.profile.complete_attribution, false);

    assert.ok(
        result.warnings.includes(
            "Invocation completion mismatch"
        )
    );
});

test("records failed invocations", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program A consumed 10000 of 200000 compute units",
            "Program A failed: custom program error: 0x1",
        ])
    );

    assert.equal(result.profile.roots[0].success, false);
});

test("ignores program messages masquerading as runtime events", () => {
    const result = analyzeTransaction(
        transaction([
            "Program A invoke [1]",
            "Program log: Program B invoke [2]",
            "Program A consumed 10000 of 200000 compute units",
            "Program A success",
        ])
    );

    assert.equal(result.profile.invocation_count, 1);
    assert.equal(result.profile.max_depth, 1);
});
