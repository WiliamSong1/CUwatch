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
