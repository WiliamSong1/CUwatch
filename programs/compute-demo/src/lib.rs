use solana_program::{
    account_info::AccountInfo,
    entrypoint,
    entrypoint::ProgramResult,
    msg,
    program_error::ProgramError,
    pubkey::Pubkey,
};
use solana_program::account_info::next_account_info;
entrypoint!(process_instruction);

pub fn process_instruction(
    _program_id: &Pubkey,
    accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    match instruction_data.first().copied() {
        Some(0) => {
            msg!("Operation completed");
        }

        Some(1) => {
            for _ in 0..20 {
                msg!("Operation completed");
            }
        }
        Some(2) => {
            let account = next_account_info(
                &mut accounts.iter()
            )?;

            let data = account.try_borrow_data()?;

            if data.is_empty() {
                return Err(
                    ProgramError::InvalidAccountData
                );
            }

            msg!("First byte: {}", data[0]);
        }
        _ => {
            return Err(
                ProgramError::InvalidInstructionData
            );
        }
    }

    Ok(())
}