use crate::suite::SuiteReport;
use std::fmt::Write;

fn escape_cell(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('\\', "\\\\")
        .replace('|', "\\|")
        .replace(['\n', '\r'], " ")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

pub fn generate_markdown(report: &SuiteReport) -> String {
    let mut output = String::new();

    writeln!(output, "## CUWatch — Compute Regression Report\n").unwrap();

    writeln!(output, "**Program:** {}\n", escape_cell(&report.program)).unwrap();

    writeln!(
        output,
        "| Scenario | Baseline CU | Current CU | Change | Status |"
    )
    .unwrap();

    writeln!(output, "|---|---:|---:|---:|---|").unwrap();

    for result in &report.comparisons {
        let status = if result.is_regression { "FAIL" } else { "PASS" };

        writeln!(
            output,
            "| {} | {} | {} | {:+.2}% | {} |",
            escape_cell(&result.name),
            result.baseline_cu,
            result.current_cu,
            result.percent_change,
            status
        )
        .unwrap();
    }

    let regressions = report
        .comparisons
        .iter()
        .filter(|r| r.is_regression)
        .count();

    writeln!(
        output,
        "\n**Benchmarks compared:** {}",
        report.comparisons.len()
    )
    .unwrap();

    writeln!(output, "\n**Regressions:** {}", regressions).unwrap();

    for name in &report.added {
        writeln!(output, "- Added: {}", escape_cell(name)).unwrap();
    }

    for name in &report.removed {
        writeln!(output, "- Removed: {}", escape_cell(name)).unwrap();
    }

    if regressions > 0 || !report.removed.is_empty() {
        writeln!(output, "\n**FAIL: Performance check failed.**").unwrap();
    } else {
        writeln!(output, "\n**PASS: All comparisons passed.**").unwrap();
    }

    output
}
