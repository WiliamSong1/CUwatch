use crate::regression::Regression;

pub fn print_report(regression: &Regression) {
    println!("\nCUWatch — Compute Regression Report");
    println!("-----------------------------------");

    println!("Instruction: {}", regression.name);
    println!("Baseline:    {} CU", regression.baseline_cu);
    println!("Current:     {} CU", regression.current_cu);
    println!("Difference:  {:+} CU", regression.delta);
    println!("Change:      {:+.2}%", regression.percent_change);

    println!("-----------------------------------");

    if regression.is_regression {
        println!("FAIL: Compute regression detected");
    } else {
        println!("PASS: Within compute threshold");
    }
}
use crate::suite::SuiteReport;

pub fn print_suite_report(report: &SuiteReport) {
    println!("\nCUWatch — Benchmark Suite Report");
    println!("Program: {}", report.program);
    println!("{}", "-".repeat(72));

    println!(
        "{:<16} {:>12} {:>12} {:>10} {:>10}",
        "Instruction", "Baseline", "Current", "Change", "Status"
    );

    println!("{}", "-".repeat(72));

    for result in &report.comparisons {
        let status = if result.is_regression { "FAIL" } else { "PASS" };

        println!(
            "{:<16} {:>12} {:>12} {:>+9.2}% {:>10}",
            result.name, result.baseline_cu, result.current_cu, result.percent_change, status
        );
    }

    println!("{}", "-".repeat(72));

    let regressions = report
        .comparisons
        .iter()
        .filter(|r| r.is_regression)
        .count();

    println!("Benchmarks compared: {}", report.comparisons.len());
    println!("Regressions: {}", regressions);
    println!("Passed: {}", report.comparisons.len() - regressions);

    for name in &report.added {
        println!("ADDED: {}", name);
    }

    for name in &report.removed {
        println!("REMOVED: {}", name);
    }

    if regressions > 0 || !report.removed.is_empty() {
        println!("\nFAIL: Benchmark suite failed");
    } else {
        println!("\nPASS: All comparisons passed");
    }
}
pub fn print_benchmark_suite(suite: &crate::benchmark::BenchmarkSuite) {
    println!("\nCUWatch — Execution Benchmark");
    println!("Program: {}", suite.program);

    println!("{}", "-".repeat(48));

    println!("{:<24} {:>16}", "Scenario", "Compute Units");

    println!("{}", "-".repeat(48));

    for benchmark in &suite.benchmarks {
        println!("{:<24} {:>16}", benchmark.name, benchmark.compute_units);
    }

    println!("{}", "-".repeat(48));

    println!("Scenarios executed: {}", suite.benchmarks.len());
}
pub fn print_budget_report(budgets: &[crate::config_runner::BudgetResult]) {
    if budgets.is_empty() {
        return;
    }

    println!("\nCUWatch — Compute Budgets");
    println!("{}", "-".repeat(65));

    println!(
        "{:<20} {:>12} {:>12} {:>10}",
        "Scenario", "Consumed", "Budget", "Status"
    );

    println!("{}", "-".repeat(65));

    for budget in budgets {
        let status = if budget.exceeded { "FAIL" } else { "PASS" };

        println!(
            "{:<20} {:>12} {:>12} {:>10}",
            budget.name, budget.consumed, budget.budget, status,
        );
    }

    println!("{}", "-".repeat(65));

    let violations = budgets.iter().filter(|budget| budget.exceeded).count();

    println!("Budget violations: {}", violations);
}
pub fn print_execution_profile(profile: &crate::profiler::ExecutionProfile) {
    println!("\nCUWatch — Execution Profile");
    println!("{}", "-".repeat(65));

    match profile.total_cu {
        Some(total) => {
            println!("Total logged compute: {} CU", total);
        }
        None => {
            println!("Total logged compute: unknown");
        }
    }

    println!("Invocations: {}", profile.invocation_count);

    println!("Maximum depth: {}", profile.max_depth);

    println!("Complete attribution: {}", profile.complete_attribution);

    println!("{}", "-".repeat(65));

    for root in &profile.roots {
        print_invocation(root, 0);
    }
}

fn print_invocation(invocation: &crate::profiler::Invocation, indent: usize) {
    let padding = "  ".repeat(indent);

    let inclusive = invocation
        .inclusive_cu
        .map(|value| format!("{} CU", value))
        .unwrap_or_else(|| "unknown".to_string());

    let exclusive = invocation
        .exclusive_cu
        .map(|value| format!("{} CU", value))
        .unwrap_or_else(|| "unknown".to_string());

    let status = if invocation.success {
        "SUCCESS"
    } else {
        "FAILED"
    };

    println!("{}{} [{}]", padding, invocation.program_id, status);

    println!(
        "{}  Inclusive: {} | Exclusive: {}",
        padding, inclusive, exclusive
    );

    for child in &invocation.children {
        print_invocation(child, indent + 1);
    }
}
pub fn print_scenario_profile(result: &crate::profile_runner::ScenarioProfile) {
    println!("\nCUWatch — Live Runtime Profile");

    println!("Program: {}", result.program);
    println!("Program ID: {}", result.program_id);
    println!("Scenario: {}", result.scenario);
    println!("Engine: {}", result.engine);

    println!("Execution result: {}", result.execution_result);

    println!("Runtime compute: {} CU", result.runtime_compute_units);

    match result.accounting_matches {
        Some(true) => {
            println!("Accounting: MATCH");
        }

        Some(false) => {
            println!(
                "Accounting: MISMATCH \
                 (runtime and log totals differ)"
            );
        }

        None => {
            println!("Accounting: UNKNOWN");
        }
    }

    println!("Runtime log messages: {}", result.logs.len());

    println!("Program SHA-256: {}", result.program_sha256);

    print_execution_profile(&result.profile);
}
