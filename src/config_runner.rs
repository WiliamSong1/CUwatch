use anyhow::{Context, Result, bail};
use mollusk_svm::Mollusk;

use solana_sdk::{
    account::Account,
    instruction::{AccountMeta, Instruction},
    pubkey::Pubkey,
};

use crate::benchmark::{Benchmark, BenchmarkSuite};

use crate::config::{BenchmarkConfig, ScenarioConfig};
#[derive(Debug)]
pub struct BudgetResult {
    pub name: String,
    pub consumed: u64,
    pub budget: u64,
    pub exceeded: bool,
}

#[derive(Debug)]
pub struct ConfigRunResult {
    pub suite: BenchmarkSuite,
    pub budgets: Vec<BudgetResult>,
}

pub fn run_config(config: &BenchmarkConfig) -> Result<ConfigRunResult> {
    let program_path = &config.program.binary;

    if !program_path.is_file() {
        bail!("Program binary not found: {}", program_path.display());
    }

    if program_path.extension().and_then(|ext| ext.to_str()) != Some("so") {
        bail!("Expected a compiled .so file");
    }

    let program_id = config
        .program
        .id
        .parse::<Pubkey>()
        .context("Invalid program ID")?;

    let program_path = program_path
        .canonicalize()
        .context("Failed to resolve program path")?;

    let program_name = program_path.with_extension("");

    let program_name = program_name.to_str().context("Invalid program path")?;

    let mollusk = Mollusk::new(&program_id, program_name);

    let mut benchmarks = Vec::new();
    let mut budgets = Vec::new();

    for scenario in &config.scenarios {
        let (instruction, accounts) = build_scenario(program_id, scenario)?;

        let result = mollusk.process_instruction(&instruction, &accounts);

        if !result.program_result.is_ok() {
            bail!(
                "Scenario {} failed: {:?}",
                scenario.name,
                result.program_result
            );
        }

        let consumed = result.compute_units_consumed;

        benchmarks.push(Benchmark::new(&scenario.name, consumed));

        if let Some(budget) = scenario.compute_budget {
            budgets.push(BudgetResult {
                name: scenario.name.clone(),
                consumed,
                budget,
                exceeded: consumed > budget,
            });
        }
    }

    Ok(ConfigRunResult {
        suite: BenchmarkSuite {
            program: config.program.name.clone(),
            benchmarks,
            metadata: None,
        },
        budgets,
    })
}
pub(crate) fn build_scenario(
    program_id: Pubkey,
    scenario: &ScenarioConfig,
) -> Result<(Instruction, Vec<(Pubkey, Account)>)> {
    let mut account_metas = Vec::new();
    let mut accounts = Vec::new();

    for fixture in &scenario.accounts {
        let address = fixture.address.parse::<Pubkey>()?;

        let owner = fixture.owner.parse::<Pubkey>()?;

        account_metas.push(AccountMeta {
            pubkey: address,
            is_signer: fixture.is_signer,
            is_writable: fixture.is_writable,
        });

        accounts.push((
            address,
            Account {
                lamports: fixture.lamports,
                data: fixture.data.clone(),
                owner,
                executable: false,
                rent_epoch: 0,
            },
        ));
    }

    let instruction = Instruction::new_with_bytes(program_id, &scenario.data, account_metas);

    Ok((instruction, accounts))
}
