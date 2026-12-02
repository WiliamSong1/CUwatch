
#![allow(unexpected_cfgs)]

use solana_program::{
    account_info::{next_account_info, AccountInfo},
    entrypoint,
    entrypoint::ProgramResult,
    instruction::{AccountMeta, Instruction},
    msg,
    program::invoke,
    program_error::ProgramError,
    pubkey::Pubkey,
};

entrypoint!(process_instruction);

const TOKEN_PROGRAM_ID: Pubkey =
    solana_program::pubkey!(
        "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
    );

const TRANSFER_AMOUNT: u64 = 100_000_000;
const DECIMALS: u8 = 6;

pub fn process_instruction(
    _program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    let repetitions = match instruction_data {
        [0] => 1,
        [1] => 2,
        _ => return Err(
            ProgramError::InvalidInstructionData
        ),
    };

    let account_iter = &mut accounts.iter();

    let source = next_account_info(account_iter)?;
    let mint = next_account_info(account_iter)?;
    let destination = next_account_info(account_iter)?;
    let authority = next_account_info(account_iter)?;
    let token_program = next_account_info(account_iter)?;

    if token_program.key != &TOKEN_PROGRAM_ID
        || !token_program.executable
    {
        return Err(
            ProgramError::IncorrectProgramId
        );
    }

    if !authority.is_signer {
        return Err(
            ProgramError::MissingRequiredSignature
        );
    }

    if source.key == destination.key {
        return Err(
            ProgramError::InvalidArgument
        );
    }

    if !source.is_writable || !destination.is_writable {
        return Err(
            ProgramError::InvalidArgument
        );
    }

    // SPL Token TransferChecked instruction.
    let mut data = vec![12u8];

    data.extend_from_slice(
        &TRANSFER_AMOUNT.to_le_bytes()
    );

    data.push(DECIMALS);

    let instruction = Instruction {
        program_id: TOKEN_PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(*source.key, false),
            AccountMeta::new_readonly(*mint.key, false),
            AccountMeta::new(*destination.key, false),
            AccountMeta::new_readonly(*authority.key, true),
        ],
        data,
    };

    for _ in 0..repetitions {
        invoke(
            &instruction,
            &[
                source.clone(),
                mint.clone(),
                destination.clone(),
                authority.clone(),
                token_program.clone(),
            ],
        )?;
    }

    msg!("CPI execution completed");

    Ok(())
}
