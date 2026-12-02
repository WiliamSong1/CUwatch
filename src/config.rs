use anyhow::{Context, Result, bail};
use serde::{Deserialize, Serialize};
use solana_sdk::pubkey::Pubkey;

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BenchmarkConfig {
    pub program: ProgramConfig,
    pub scenarios: Vec<ScenarioConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ProgramConfig {
    pub name: String,
    pub binary: PathBuf,
    pub id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ScenarioConfig {
    pub name: String,
    pub data: Vec<u8>,
    pub compute_budget: Option<u64>,

    #[serde(default)]
    pub accounts: Vec<AccountConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AccountConfig {
    pub address: String,
    pub owner: String,
    pub lamports: u64,

    #[serde(default)]
    pub data: Vec<u8>,

    #[serde(default)]
    pub is_signer: bool,

    #[serde(default)]
    pub is_writable: bool,
}

pub fn load_config(path: &Path) -> Result<BenchmarkConfig> {
    let contents = fs::read_to_string(path)
        .with_context(|| format!("Failed to read config: {}", path.display()))?;

    let mut config: BenchmarkConfig =
        toml::from_str(&contents).context("Invalid TOML configuration")?;

    validate_config(&config)?;

    if config.program.binary.is_relative() {
        let parent = path.parent().unwrap_or_else(|| Path::new("."));

        config.program.binary = parent.join(&config.program.binary);
    }

    Ok(config)
}

pub fn validate_config(config: &BenchmarkConfig) -> Result<()> {
    if config.program.name.trim().is_empty() {
        bail!("Program name cannot be empty");
    }

    config
        .program
        .id
        .parse::<Pubkey>()
        .context("Invalid program ID")?;

    if config.scenarios.is_empty() {
        bail!("At least one scenario is required");
    }

    let mut names = HashSet::new();

    for scenario in &config.scenarios {
        if scenario.name.trim().is_empty() {
            bail!("Scenario name cannot be empty");
        }

        if !names.insert(&scenario.name) {
            bail!("Duplicate scenario: {}", scenario.name);
        }

        if scenario.compute_budget == Some(0) {
            bail!("Invalid budget for {}", scenario.name);
        }

        let mut addresses = HashSet::new();

        for account in &scenario.accounts {
            let address = account
                .address
                .parse::<Pubkey>()
                .context("Invalid account address")?;

            account
                .owner
                .parse::<Pubkey>()
                .context("Invalid account owner")?;

            if !addresses.insert(address) {
                bail!("Duplicate account in scenario {}", scenario.name);
            }
        }
    }

    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;

    const VALID_CONFIG: &str = r#"
        [program]
        name = "compute-demo"
        binary = "compute_demo.so"
        id = "11111111111111111111111111111112"

        [[scenarios]]
        name = "single_log"
        data = [0]
        compute_budget = 1000

        [[scenarios]]
        name = "multiple_logs"
        data = [1]
        compute_budget = 5000
    "#;

    fn make_config() -> BenchmarkConfig {
        toml::from_str(VALID_CONFIG).unwrap()
    }

    #[test]
    fn parses_valid_config() {
        let config = make_config();

        assert_eq!(config.program.name, "compute-demo");

        assert_eq!(config.scenarios.len(), 2);
        assert!(validate_config(&config).is_ok());
    }

    #[test]
    fn rejects_duplicate_scenarios() {
        let mut config = make_config();

        config.scenarios[1].name = config.scenarios[0].name.clone();

        assert!(validate_config(&config).is_err());
    }

    #[test]
    fn rejects_empty_scenarios() {
        let mut config = make_config();

        config.scenarios.clear();

        assert!(validate_config(&config).is_err());
    }

    #[test]
    fn rejects_invalid_program_id() {
        let mut config = make_config();

        config.program.id = "invalid-address".to_string();

        assert!(validate_config(&config).is_err());
    }

    #[test]
    fn rejects_zero_budget() {
        let mut config = make_config();

        config.scenarios[0].compute_budget = Some(0);

        assert!(validate_config(&config).is_err());
    }

    #[test]
    fn accepts_missing_optional_budget() {
        let mut config = make_config();

        config.scenarios[0].compute_budget = None;

        assert!(validate_config(&config).is_ok());
    }

    #[test]
    fn rejects_unknown_config_fields() {
        let invalid = VALID_CONFIG.replace("compute_budget = 1000", "compute_budegt = 1000");

        assert!(toml::from_str::<BenchmarkConfig>(&invalid).is_err());
    }
}
