use anyhow::{Context, Result, ensure};
use mollusk_svm::Mollusk;
use serde::{Deserialize, Serialize};
use solana_sdk::pubkey::Pubkey;

use crate::config::{BenchmarkConfig, validate_config};

use crate::config_runner::build_scenario;
use crate::fingerprint::hash_file;
use crate::profiler::{ExecutionProfile, parse_logs};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScenarioProfile {
    pub schema_version: u32,
    pub program: String,
    pub program_id: String,
    pub scenario: String,
    pub engine: String,
    pub program_sha256: String,
    pub runtime_compute_units: u64,
    pub logged_compute_units: Option<u64>,
    pub accounting_matches: Option<bool>,
    pub execution_success: bool,
    pub execution_result: String,
    pub profile: ExecutionProfile,
    pub logs: Vec<String>,
}

pub fn profile_scenario(config: &BenchmarkConfig, scenario_name: &str) -> Result<ScenarioProfile> {
    validate_config(config)?;

    let scenario = config
        .scenarios
        .iter()
        .find(|scenario| scenario.name == scenario_name)
        .with_context(|| format!("Scenario not found: {}", scenario_name))?;

    let program_id = config
        .program
        .id
        .parse::<Pubkey>()
        .context("Invalid program ID")?;

    let program_path = config
        .program
        .binary
        .canonicalize()
        .context("Failed to resolve program binary")?;

    ensure!(program_path.is_file(), "Program binary does not exist");

    ensure!(
        program_path.extension().and_then(|ext| ext.to_str()) == Some("so"),
        "Expected a compiled .so file"
    );

    let program_sha256 = hash_file(&program_path)?;

    let program_name = program_path.with_extension("");

    let program_name = program_name.to_str().context("Invalid program path")?;

    let mut mollusk = Mollusk::new(&program_id, program_name);

    // Create a fresh collector for this execution.
    // Rust infers Mollusk's expected collector type.
    mollusk.logger = Some(Default::default());

    let collector = mollusk
        .logger
        .as_ref()
        .context("Failed to initialize log collector")?
        .clone();

    {
        let mut logger = collector.borrow_mut();

        // Bound the amount of captured log data.
        logger.bytes_limit = Some(1024 * 1024);
    }

    let (instruction, accounts) = build_scenario(program_id, scenario)?;

    let result = mollusk.process_instruction(&instruction, &accounts);

    let logs = collector.borrow().get_recorded_content().to_vec();

    ensure!(!logs.is_empty(), "Mollusk returned no execution logs");

    let profile =
        parse_logs(&logs.join("\n")).context("Failed to reconstruct execution profile")?;

    let runtime_compute_units = result.compute_units_consumed;

    let logged_compute_units = profile.total_cu;

    let accounting_matches = logged_compute_units.map(|logged| logged == runtime_compute_units);

    Ok(ScenarioProfile {
        schema_version: 1,
        program: config.program.name.clone(),
        program_id: program_id.to_string(),
        scenario: scenario.name.clone(),
        engine: "mollusk".to_string(),
        program_sha256,
        runtime_compute_units,
        logged_compute_units,
        accounting_matches,
        execution_success: result.program_result.is_ok(),
        execution_result: format!("{:?}", result.program_result),
        profile,
        logs,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::load_config;
    use std::path::Path;

    fn demo_config() -> BenchmarkConfig {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("cuwatch.toml");

        load_config(&path).unwrap()
    }

    #[test]
    fn rejects_unknown_scenario() {
        let config = demo_config();

        let result = profile_scenario(&config, "nonexistent_scenario");

        assert!(result.is_err());
    }

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn captures_real_runtime_logs() {
        let config = demo_config();

        let result = profile_scenario(&config, "single_log").unwrap();

        assert!(result.execution_success);
        assert!(!result.logs.is_empty());

        assert_eq!(result.profile.invocation_count, 1);

        assert_eq!(result.profile.max_depth, 1);
    }

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn verifies_compute_accounting() {
        let config = demo_config();

        let result = profile_scenario(&config, "multiple_logs").unwrap();

        assert_eq!(result.accounting_matches, Some(true));

        assert_eq!(
            result.profile.roots[0].inclusive_cu,
            result.profile.roots[0].exclusive_cu
        );
    }

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn profiles_account_based_instruction() {
        let config = demo_config();

        let result = profile_scenario(&config, "read_account").unwrap();

        assert!(result.execution_success);

        assert!(
            result
                .logs
                .iter()
                .any(|log| { log.contains("First byte: 42") })
        );
    }

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn profiling_is_deterministic() {
        let config = demo_config();

        let first = profile_scenario(&config, "multiple_logs").unwrap();

        let second = profile_scenario(&config, "multiple_logs").unwrap();

        assert_eq!(first.runtime_compute_units, second.runtime_compute_units);

        assert_eq!(first.logged_compute_units, second.logged_compute_units);

        assert_eq!(first.logs, second.logs);
    }
}
