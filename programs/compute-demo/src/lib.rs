use solana_program::{
    account_info::AccountInfo,
    entrypoint,
    entrypoint::ProgramResult,
    msg,
    program_error::ProgramError,
    pubkey::Pubkey,
};

entrypoint!(process_instruction);

pub fn process_instruction(
    _program_id: &Pubkey,
    _accounts: &[AccountInfo],
    instruction_data: &[u8],
) -> ProgramResult {
    match instruction_data.first().copied() {
        Some(0) => {
            msg!("Operation completed");
        }

        Some(1) => {
            for _ in 0..10 {
                msg!("Operation completed");
            }
        }

        _ => {
            return Err(
                ProgramError::InvalidInstructionData
            );
        }
    }

    Ok(())
}