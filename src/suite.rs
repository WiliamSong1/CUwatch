use crate::benchmark::BenchmarkSuite;
use crate::regression::{Regression, compare};

use anyhow::{Context, Result, bail};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

#[derive(Debug)]
pub struct SuiteReport {
    pub program: String,
    pub comparisons: Vec<Regression>,
    pub added: Vec<String>,
    pub removed: Vec<String>,
}

pub fn load_suite(path: &Path) -> Result<BenchmarkSuite> {
    let contents =
        fs::read_to_string(path).with_context(|| format!("Failed to read {}", path.display()))?;

    let suite: BenchmarkSuite = serde_json::from_str(&contents)
        .with_context(|| format!("Invalid JSON in {}", path.display()))?;

    validate_suite(&suite)?;

    Ok(suite)
}

fn validate_suite(suite: &BenchmarkSuite) -> Result<()> {
    let mut names = HashSet::new();

    if suite.program.trim().is_empty() {
        bail!("Program name cannot be empty");
    }

    if suite.benchmarks.is_empty() {
        bail!("Benchmark suite cannot be empty");
    }

    for benchmark in &suite.benchmarks {
        if benchmark.name.trim().is_empty() {
            bail!("Benchmark name cannot be empty");
        }

        if !names.insert(benchmark.name.as_str()) {
            bail!("Duplicate benchmark: {}", benchmark.name);
        }

        if benchmark.compute_units == 0 {
            bail!("Benchmark {} has zero compute units", benchmark.name);
        }
    }

    Ok(())
}

pub fn compare_suites(
    baseline: &BenchmarkSuite,
    current: &BenchmarkSuite,
    threshold: f64,
) -> Result<SuiteReport> {
    validate_suite(baseline)?;
    validate_suite(current)?;
    validate_compatibility(baseline, current)?;

    if !threshold.is_finite() || threshold < 0.0 {
        bail!("Invalid regression threshold");
    }

    if baseline.program != current.program {
        bail!("Cannot compare different programs");
    }

    let current_map: HashMap<_, _> = current
        .benchmarks
        .iter()
        .map(|b| (b.name.as_str(), b))
        .collect();

    let baseline_names: HashSet<_> = baseline
        .benchmarks
        .iter()
        .map(|b| b.name.as_str())
        .collect();

    let mut comparisons = Vec::new();
    let mut added = Vec::new();
    let mut removed = Vec::new();

    for benchmark in &baseline.benchmarks {
        match current_map.get(benchmark.name.as_str()) {
            Some(current_benchmark) => {
                comparisons.push(compare(benchmark, current_benchmark, threshold)?);
            }
            None => {
                removed.push(benchmark.name.clone());
            }
        }
    }

    for benchmark in &current.benchmarks {
        if !baseline_names.contains(benchmark.name.as_str()) {
            added.push(benchmark.name.clone());
        }
    }

    Ok(SuiteReport {
        program: baseline.program.clone(),
        comparisons,
        added,
        removed,
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    use crate::benchmark::Benchmark;

    fn make_suite(benchmarks: Vec<Benchmark>) -> BenchmarkSuite {
        BenchmarkSuite {
            program: "example-amm".to_string(),
            benchmarks,
            metadata: None,
        }
    }

    #[test]
    fn compares_multiple_benchmarks() {
        let baseline = make_suite(vec![
            Benchmark::new("swap", 80_000),
            Benchmark::new("deposit", 42_000),
        ]);

        let current = make_suite(vec![
            Benchmark::new("swap", 100_000),
            Benchmark::new("deposit", 39_000),
        ]);

        let report = compare_suites(&baseline, &current, 10.0).unwrap();

        assert_eq!(report.comparisons.len(), 2);

        assert!(report.comparisons[0].is_regression);
        assert!(!report.comparisons[1].is_regression);
    }

    #[test]
    fn detects_added_benchmark() {
        let baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        let current = make_suite(vec![
            Benchmark::new("swap", 80_000),
            Benchmark::new("deposit", 42_000),
        ]);

        let report = compare_suites(&baseline, &current, 10.0).unwrap();

        assert_eq!(report.added, vec!["deposit"]);
    }

    #[test]
    fn detects_removed_benchmark() {
        let baseline = make_suite(vec![
            Benchmark::new("swap", 80_000),
            Benchmark::new("deposit", 42_000),
        ]);

        let current = make_suite(vec![Benchmark::new("swap", 80_000)]);

        let report = compare_suites(&baseline, &current, 10.0).unwrap();

        assert_eq!(report.removed, vec!["deposit"]);
    }

    #[test]
    fn rejects_duplicate_benchmarks() {
        let suite = make_suite(vec![
            Benchmark::new("swap", 80_000),
            Benchmark::new("swap", 90_000),
        ]);

        assert!(validate_suite(&suite).is_err());
    }

    #[test]
    fn rejects_different_programs() {
        let baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        let mut current = baseline.clone();
        current.program = "different-program".to_string();

        assert!(compare_suites(&baseline, &current, 10.0).is_err());
    }

    #[test]
    fn matches_benchmarks_independent_of_order() {
        let baseline = make_suite(vec![
            Benchmark::new("swap", 80_000),
            Benchmark::new("deposit", 42_000),
        ]);

        let current = make_suite(vec![
            Benchmark::new("deposit", 42_000),
            Benchmark::new("swap", 80_000),
        ]);

        let report = compare_suites(&baseline, &current, 10.0).unwrap();

        assert!(report.comparisons.iter().all(|r| r.delta == 0));
    }

    fn make_metadata() -> crate::metadata::BenchmarkMetadata {
        crate::metadata::BenchmarkMetadata {
            schema_version: 1,
            cuwatch_version: "0.1.0".to_string(),
            engine: "mollusk".to_string(),
            runtime_lock_sha256: "a".repeat(64),
            program_sha256: "b".repeat(64),
            config_sha256: "c".repeat(64),
        }
    }

    #[test]
    fn allows_program_binary_changes() {
        let mut baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        baseline.metadata = Some(make_metadata());

        let mut current = baseline.clone();

        current.metadata.as_mut().unwrap().program_sha256 = "d".repeat(64);

        assert!(validate_compatibility(&baseline, &current).is_ok());
    }

    #[test]
    fn rejects_runtime_changes() {
        let mut baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        baseline.metadata = Some(make_metadata());

        let mut current = baseline.clone();

        current.metadata.as_mut().unwrap().runtime_lock_sha256 = "d".repeat(64);

        assert!(validate_compatibility(&baseline, &current).is_err());
    }

    #[test]
    fn rejects_configuration_changes() {
        let mut baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        baseline.metadata = Some(make_metadata());

        let mut current = baseline.clone();

        current.metadata.as_mut().unwrap().config_sha256 = "d".repeat(64);

        assert!(validate_compatibility(&baseline, &current).is_err());
    }

    #[test]
    fn rejects_mixed_metadata_formats() {
        let mut baseline = make_suite(vec![Benchmark::new("swap", 80_000)]);

        let current = baseline.clone();

        baseline.metadata = Some(make_metadata());

        assert!(validate_compatibility(&baseline, &current).is_err());
    }
}
pub fn validate_compatibility(baseline: &BenchmarkSuite, current: &BenchmarkSuite) -> Result<()> {
    match (&baseline.metadata, &current.metadata) {
        (Some(base), Some(head)) => {
            if base.schema_version != head.schema_version {
                bail!("Benchmark schema versions differ");
            }

            if base.engine != head.engine {
                bail!("Execution engines differ");
            }

            if base.cuwatch_version != head.cuwatch_version {
                bail!("CUWatch versions differ");
            }

            if base.runtime_lock_sha256 != head.runtime_lock_sha256 {
                bail!("Runtime dependency fingerprints differ");
            }

            if base.config_sha256 != head.config_sha256 {
                bail!("Benchmark configurations differ");
            }
        }

        (None, None) => {}

        _ => {
            bail!(
                "Cannot compare metadata-enabled \
                 and legacy benchmark results"
            );
        }
    }

    Ok(())
}
pub fn save_suite(suite: &BenchmarkSuite, path: &Path) -> Result<()> {
    validate_suite(suite)?;

    let contents =
        serde_json::to_string_pretty(suite).context("Failed to serialize benchmark suite")?;

    fs::write(path, contents).with_context(|| format!("Failed to write {}", path.display()))?;

    Ok(())
}
