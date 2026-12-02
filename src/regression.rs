use crate::benchmark::Benchmark;
use anyhow::{bail, Result};

#[derive(Debug)]
pub struct Regression {
    pub name: String,
    pub baseline_cu: u64,
    pub current_cu: u64,
    pub delta: i128,
    pub percent_change: f64,
    pub is_regression: bool,
}

pub fn compare(
    baseline: &Benchmark,
    current: &Benchmark,
    threshold: f64,
) -> Result<Regression> {
    if baseline.name != current.name {
        bail!("Cannot compare different benchmarks");
    }

    if baseline.compute_units == 0 {
        bail!("Baseline compute units cannot be zero");
    }

    if !threshold.is_finite() || threshold < 0.0 {
        bail!("Invalid regression threshold");
    }

    let delta = current.compute_units as i128
        - baseline.compute_units as i128;

    let percent_change =
        delta as f64 / baseline.compute_units as f64 * 100.0;

    Ok(Regression {
        name: baseline.name.clone(),
        baseline_cu: baseline.compute_units,
        current_cu: current.compute_units,
        delta,
        percent_change,
        is_regression: percent_change > threshold,
    })
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_regression() {
        let baseline = Benchmark::new("swap", 80_000);
        let current = Benchmark::new("swap", 100_000);

        let result = compare(&baseline, &current, 10.0).unwrap();

        assert!(result.is_regression);
        assert_eq!(result.delta, 20_000);
        assert_eq!(result.percent_change, 25.0);
    }

    #[test]
    fn detects_optimization() {
        let baseline = Benchmark::new("swap", 100_000);
        let current = Benchmark::new("swap", 80_000);

        let result = compare(&baseline, &current, 10.0).unwrap();

        assert!(!result.is_regression);
        assert_eq!(result.delta, -20_000);
        assert_eq!(result.percent_change, -20.0);
    }

    #[test]
    fn accepts_change_at_threshold() {
        let baseline = Benchmark::new("swap", 100_000);
        let current = Benchmark::new("swap", 110_000);

        let result = compare(&baseline, &current, 10.0).unwrap();

        assert!(!result.is_regression);
    }

    #[test]
    fn rejects_zero_baseline() {
        let baseline = Benchmark::new("swap", 0);
        let current = Benchmark::new("swap", 100_000);

        assert!(compare(&baseline, &current, 10.0).is_err());
    }

    #[test]
    fn rejects_mismatched_benchmarks() {
        let baseline = Benchmark::new("swap", 80_000);
        let current = Benchmark::new("deposit", 100_000);

        assert!(compare(&baseline, &current, 10.0).is_err());
    }
}