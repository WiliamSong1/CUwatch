use anyhow::{Context, Result, ensure};

use mollusk_svm::Mollusk;
use mollusk_svm_programs_token::{token, token2022};

use solana_sdk::{
    account::Account,
    instruction::{AccountMeta, Instruction},
    program_pack::Pack,
    pubkey::Pubkey,
};

use spl_token_interface::state::{Account as TokenAccount, AccountState, Mint};

use crate::benchmark::{Benchmark, BenchmarkSuite};

const DECIMALS: u8 = 6;
const INITIAL_BALANCE: u64 = 1_000_000_000;
const TRANSFER_AMOUNT: u64 = 100_000_000;

#[derive(Debug, Clone, Copy)]
pub enum TokenProgram {
    Legacy,
    Token2022,
}

impl TokenProgram {
    pub fn name(self) -> &'static str {
        match self {
            Self::Legacy => "spl-token",
            Self::Token2022 => "token-2022",
        }
    }

    pub fn id(self) -> Pubkey {
        match self {
            Self::Legacy => token::ID,
            Self::Token2022 => token2022::ID,
        }
    }

    fn load(self, mollusk: &mut Mollusk) {
        match self {
            Self::Legacy => token::add_program(mollusk),
            Self::Token2022 => token2022::add_program(mollusk),
        }
    }
}

pub(crate) fn create_account(mollusk: &Mollusk, program_id: Pubkey, data: Vec<u8>) -> Account {
    Account {
        lamports: mollusk.sysvars.rent.minimum_balance(data.len()),
        data,
        owner: program_id,
        executable: false,
        rent_epoch: 0,
    }
}

pub(crate) fn create_token_data(mint: Pubkey, owner: Pubkey, amount: u64) -> Result<Vec<u8>> {
    let mut data = vec![0; TokenAccount::LEN];

    let state = TokenAccount {
        mint,
        owner,
        amount,
        delegate: None.into(),
        state: AccountState::Initialized,
        is_native: None.into(),
        delegated_amount: 0,
        close_authority: None.into(),
    };

    TokenAccount::pack(state, &mut data).map_err(|e| anyhow::anyhow!("{e:?}"))?;

    Ok(data)
}

fn benchmark_transfer(
    mollusk: &Mollusk,
    program: TokenProgram,
    checked: bool,
) -> Result<Benchmark> {
    let program_id = program.id();

    // Fixed public keys for deterministic fixtures.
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
    .map_err(|e| anyhow::anyhow!("{e:?}"))?;

    let source_data = create_token_data(mint, authority, INITIAL_BALANCE)?;

    let destination_data = create_token_data(mint, recipient, 0)?;

    let mut accounts = vec![
        (source, create_account(mollusk, program_id, source_data)),
        (
            destination,
            create_account(mollusk, program_id, destination_data),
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
    ];

    // Transfer = opcode 3
    // TransferChecked = opcode 12
    let opcode: u8 = if checked { 12 } else { 3 };

    let mut instruction_data = vec![opcode];

    instruction_data.extend_from_slice(&TRANSFER_AMOUNT.to_le_bytes());

    let account_metas = if checked {
        instruction_data.push(DECIMALS);

        accounts.push((mint, create_account(mollusk, program_id, mint_data)));

        vec![
            AccountMeta::new(source, false),
            AccountMeta::new_readonly(mint, false),
            AccountMeta::new(destination, false),
            AccountMeta::new_readonly(authority, true),
        ]
    } else {
        vec![
            AccountMeta::new(source, false),
            AccountMeta::new(destination, false),
            AccountMeta::new_readonly(authority, true),
        ]
    };

    let instruction = Instruction {
        program_id,
        accounts: account_metas,
        data: instruction_data,
    };

    let result = mollusk.process_instruction(&instruction, &accounts);

    ensure!(
        result.program_result.is_ok(),
        "{} transfer failed: {:?}",
        program.name(),
        result.program_result
    );

    // Inspect the actual post-execution account states.
    let source_account = result
        .get_account(&source)
        .context("Missing source account")?;

    let destination_account = result
        .get_account(&destination)
        .context("Missing destination account")?;

    let source_state =
        TokenAccount::unpack(&source_account.data).map_err(|e| anyhow::anyhow!("{e:?}"))?;

    let destination_state =
        TokenAccount::unpack(&destination_account.data).map_err(|e| anyhow::anyhow!("{e:?}"))?;

    ensure!(
        source_state.amount == INITIAL_BALANCE - TRANSFER_AMOUNT,
        "Unexpected source balance"
    );

    ensure!(
        destination_state.amount == TRANSFER_AMOUNT,
        "Unexpected destination balance"
    );

    ensure!(
        source_state.amount + destination_state.amount == INITIAL_BALANCE,
        "Token conservation invariant violated"
    );

    let name = if checked {
        "transfer_checked"
    } else {
        "transfer"
    };

    Ok(Benchmark::new(name, result.compute_units_consumed))
}

pub fn run_token_benchmarks(program: TokenProgram) -> Result<BenchmarkSuite> {
    let mut mollusk = Mollusk::default();

    program.load(&mut mollusk);

    let benchmarks = vec![
        benchmark_transfer(&mollusk, program, false)?,
        benchmark_transfer(&mollusk, program, true)?,
    ];

    Ok(BenchmarkSuite {
        program: program.name().to_string(),
        benchmarks,
        metadata: None,
    })
}
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn benchmarks_legacy_token() {
        let suite = run_token_benchmarks(TokenProgram::Legacy).unwrap();

        assert_eq!(suite.benchmarks.len(), 2);

        assert!(suite.benchmarks.iter().all(|b| b.compute_units > 0));
    }

    #[test]
    fn benchmarks_token_2022() {
        let suite = run_token_benchmarks(TokenProgram::Token2022).unwrap();

        assert_eq!(suite.benchmarks.len(), 2);

        assert!(suite.benchmarks.iter().all(|b| b.compute_units > 0));
    }

    #[test]
    fn token_benchmarks_are_deterministic() {
        for program in [TokenProgram::Legacy, TokenProgram::Token2022] {
            let first = run_token_benchmarks(program).unwrap();

            let second = run_token_benchmarks(program).unwrap();

            for (a, b) in first.benchmarks.iter().zip(second.benchmarks.iter()) {
                assert_eq!(a.name, b.name);

                assert_eq!(a.compute_units, b.compute_units);
            }
        }
    }
}
