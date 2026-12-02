use crate::benchmark::{Benchmark, BenchmarkSuite};

use anyhow::{Context, Result, bail};
use mollusk_svm::Mollusk;
use solana_sdk::{instruction::Instruction, pubkey::Pubkey};

use std::path::Path;

pub fn run_demo(program_path: &Path) -> Result<BenchmarkSuite> {
    if !program_path.is_file() {
        bail!("Program binary not found: {}", program_path.display());
    }

    if program_path.extension().and_then(|ext| ext.to_str()) != Some("so") {
        bail!("Expected a compiled .so program");
    }

    let program_id = Pubkey::new_from_array([42u8; 32]);

    let program_name = program_path.with_extension("");

    let program_name = program_name.to_str().context("Invalid program path")?;

    let mollusk = Mollusk::new(&program_id, program_name);

    let scenarios = [("single_log", 0u8), ("multiple_logs", 1u8)];

    let mut benchmarks = Vec::new();

    for (name, opcode) in scenarios {
        let instruction = Instruction::new_with_bytes(program_id, &[opcode], vec![]);

        let result = mollusk.process_instruction(&instruction, &[]);

        if !result.program_result.is_ok() {
            bail!("Instruction {} failed: {:?}", name, result.program_result);
        }

        benchmarks.push(Benchmark::new(name, result.compute_units_consumed));
    }

    Ok(BenchmarkSuite {
        program: "compute-demo".to_string(),
        benchmarks,
        metadata: None,
    })
}
#[cfg(test)]
mod tests {
    use super::*;

    const PROGRAM_PATH: &str = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/programs/compute-demo/target/deploy/",
        "compute_demo.so"
    );

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn executes_real_solana_program() {
        let suite = run_demo(Path::new(PROGRAM_PATH)).unwrap();

        assert_eq!(suite.benchmarks.len(), 2);

        assert!(suite.benchmarks.iter().all(|b| b.compute_units > 0));
    }

    #[test]
    #[ignore = "requires compiled Solana program"]
    fn detects_higher_compute_consumption() {
        let suite = run_demo(Path::new(PROGRAM_PATH)).unwrap();

        let single = &suite.benchmarks[0];
        let multiple = &suite.benchmarks[1];

        assert!(multiple.compute_units > single.compute_units);
    }

    #[test]
    fn rejects_missing_program() {
        let result = run_demo(Path::new("nonexistent-program.so"));

        assert!(result.is_err());
    }
}
