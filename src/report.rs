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
