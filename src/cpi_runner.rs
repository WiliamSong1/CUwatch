use anyhow::{Context, Result, ensure};
use mollusk_svm::Mollusk;
use mollusk_svm_programs_token::token;

use solana_sdk::{
    account::Account,
    instruction::{AccountMeta, Instruction},
    program_pack::Pack,
    pubkey::Pubkey,
};

use spl_token_interface::state::{Account as TokenAccount, Mint};

use std::path::Path;

use crate::fingerprint::hash_file;
use crate::profile_runner::ScenarioProfile;
use crate::profiler::parse_logs;
use crate::token_runner::{create_account, create_token_data};

const INITIAL_BALANCE: u64 = 1_000_000_000;
const TRANSFER_AMOUNT: u64 = 100_000_000;
const DECIMALS: u8 = 6;

pub fn run_cpi_profile(program_path: &Path, transfers: u8) -> Result<ScenarioProfile> {
    ensure!(
        transfers == 1 || transfers == 2,
        "Expected one or two transfers"
    );

    let program_path = program_path
        .canonicalize()
        .context("Failed to resolve CPI program binary")?;

    ensure!(program_path.is_file(), "CPI program binary not found");

    ensure!(
        program_path.extension().and_then(|value| value.to_str()) == Some("so"),
        "Expected a compiled .so file"
    );

    let program_sha256 = hash_file(&program_path)?;

    let program_name = program_path.with_extension("");

    let program_name = program_name.to_str().context("Invalid CPI program path")?;

    let parent_id = Pubkey::new_from_array([50; 32]);

    let token_id = token::ID;

    let mut mollusk = Mollusk::new(&parent_id, program_name);

    // Register SPL Token as an executable dependency.
    token::add_program(&mut mollusk);

    mollusk.logger = Some(Default::default());

    let collector = mollusk
        .logger
        .as_ref()
        .context("Missing log collector")?
        .clone();

    collector.borrow_mut().bytes_limit = Some(1024 * 1024);

    // Deterministic fixture addresses.
    let mint = Pubkey::new_from_array([10; 32]);
    let source = Pubkey::new_from_array([11; 32]);
    let destination = Pubkey::new_from_array([12; 32]);
    let authority = Pubkey::new_from_array([13; 32]);
    let recipient = Pubkey::new_from_array([14; 32]);

    let mut mint_data = vec![0; Mint::LEN];

    Mint::pack(
        Mint {
            mint_authority: Some(authority).into(),
            supply: INITIAL_BALANCE,
            decimals: DECIMALS,
            is_initialized: true,
            freeze_authority: None.into(),
        },
        &mut mint_data,
    )
    .map_err(|error| anyhow::anyhow!("{error:?}"))?;

    let source_data = create_token_data(mint, authority, INITIAL_BALANCE)?;

    let destination_data = create_token_data(mint, recipient, 0)?;

    let accounts = vec![
        (source, create_account(&mollusk, token_id, source_data)),
        (mint, create_account(&mollusk, token_id, mint_data)),
        (
            destination,
            create_account(&mollusk, token_id, destination_data),
        ),
        (
            authority,
            Account {
                lamports: 10_000_000,
                data: vec![],
                owner: Pubkey::default(),
                executable: false,
                rent_epoch: 0,
            },
        ),
        // Supply the actual executable program account.
        token::keyed_account(),
    ];

    let instruction = Instruction {
        program_id: parent_id,

        accounts: vec![
            AccountMeta::new(source, false),
            AccountMeta::new_readonly(mint, false),
            AccountMeta::new(destination, false),
            AccountMeta::new_readonly(authority, true),
            AccountMeta::new_readonly(token_id, false),
        ],

        data: vec![transfers - 1],
    };

    let result = mollusk.process_instruction(&instruction, &accounts);

    ensure!(
        result.program_result.is_ok(),
        "CPI execution failed: {:?}",
        result.program_result
    );

    // Validate post-execution token balances.
    let source_account = result
        .get_account(&source)
        .context("Missing source account")?;

    let destination_account = result
        .get_account(&destination)
        .context("Missing destination account")?;

    let source_state =
        TokenAccount::unpack(&source_account.data).map_err(|error| anyhow::anyhow!("{error:?}"))?;

    let destination_state = TokenAccount::unpack(&destination_account.data)
        .map_err(|error| anyhow::anyhow!("{error:?}"))?;

    let expected_transfer = TRANSFER_AMOUNT * u64::from(transfers);

    ensure!(
        source_state.amount == INITIAL_BALANCE - expected_transfer,
        "Unexpected source balance"
    );

    ensure!(
        destination_state.amount == expected_transfer,
        "Unexpected destination balance"
    );

    ensure!(
        source_state.amount + destination_state.amount == INITIAL_BALANCE,
        "Token conservation invariant violated"
    );

    // Capture and reconstruct the invocation tree.
    let logs = collector.borrow().get_recorded_content().to_vec();

    let profile = parse_logs(&logs.join("\n")).context("Failed to parse CPI runtime logs")?;

    let runtime_compute_units = result.compute_units_consumed;

    let logged_compute_units = profile.total_cu;

    let accounting_matches = logged_compute_units.map(|logged| logged == runtime_compute_units);

    ensure!(
        profile.roots.len() == 1,
        "Expected exactly one parent invocation"
    );

    let root = &profile.roots[0];

    ensure!(
        root.program_id == parent_id.to_string(),
        "Unexpected parent program"
    );

    ensure!(
        root.children.len() == usize::from(transfers),
        "Unexpected number of child invocations"
    );

    ensure!(
        root.children
            .iter()
            .all(|child| { child.program_id == token_id.to_string() && child.success }),
        "Unexpected or unsuccessful child invocation"
    );

    Ok(ScenarioProfile {
        schema_version: 1,
        program: "cpi-demo".to_string(),
        program_id: parent_id.to_string(),
        scenario: format!("{transfers}_transfers"),
        engine: "mollusk".to_string(),
        program_sha256,
        runtime_compute_units,
        logged_compute_units,
        accounting_matches,
        execution_success: true,
        execution_result: format!("{:?}", result.program_result),
        profile,
        logs,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const PROGRAM_PATH: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/programs/cpi-demo/target/deploy/",
        "cpi_demo.so"
    );

    #[test]
    fn rejects_invalid_transfer_count() {
        let result = run_cpi_profile(Path::new(PROGRAM_PATH), 0);

        assert!(result.is_err());
    }

    #[test]
    #[ignore = "requires compiled CPI program"]
    fn profiles_single_cpi() {
        let result = run_cpi_profile(Path::new(PROGRAM_PATH), 1).unwrap();

        assert!(result.execution_success);

        assert_eq!(result.profile.invocation_count, 2);

        assert_eq!(result.profile.max_depth, 2);

        assert_eq!(result.accounting_matches, Some(true));

        assert!(result.profile.complete_attribution);
    }

    #[test]
    #[ignore = "requires compiled CPI program"]
    fn profiles_double_cpi() {
        let result = run_cpi_profile(Path::new(PROGRAM_PATH), 2).unwrap();

        assert_eq!(result.profile.invocation_count, 3);

        assert_eq!(result.profile.roots[0].children.len(), 2);

        assert_eq!(result.accounting_matches, Some(true));

        assert!(result.profile.complete_attribution);
    }

    #[test]
    #[ignore = "requires compiled CPI program"]
    fn validates_exclusive_compute_accounting() {
        let result = run_cpi_profile(Path::new(PROGRAM_PATH), 2).unwrap();

        let root = &result.profile.roots[0];

        let children_total: u64 = root
            .children
            .iter()
            .map(|child| child.inclusive_cu.unwrap())
            .sum();

        let exclusive = root.exclusive_cu.unwrap();

        assert_eq!(exclusive + children_total, result.runtime_compute_units);
    }

    #[test]
    #[ignore = "requires compiled CPI program"]
    fn double_cpi_consumes_more_compute() {
        let single = run_cpi_profile(Path::new(PROGRAM_PATH), 1).unwrap();

        let double = run_cpi_profile(Path::new(PROGRAM_PATH), 2).unwrap();

        assert!(double.runtime_compute_units > single.runtime_compute_units);
    }

    #[test]
    #[ignore = "requires compiled CPI program"]
    fn cpi_execution_is_deterministic() {
        let first = run_cpi_profile(Path::new(PROGRAM_PATH), 2).unwrap();

        let second = run_cpi_profile(Path::new(PROGRAM_PATH), 2).unwrap();

        assert_eq!(first.runtime_compute_units, second.runtime_compute_units);

        assert_eq!(first.logs, second.logs);
    }
}
