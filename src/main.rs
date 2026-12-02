mod benchmark;
mod cli;
mod config;
mod config_runner;
mod cpi_runner;
mod fingerprint;
mod markdown;
mod metadata;
mod profile_runner;
mod profiler;
mod regression;
mod report;
mod runner;
mod suite;
mod token_runner;

use anyhow::{Context, Result};
use clap::Parser;
use std::process::ExitCode;

use benchmark::Benchmark;
use cli::{Cli, Commands};
use regression::compare;

use report::{print_benchmark_suite, print_report, print_suite_report};

use runner::run_demo;

use suite::{compare_suites, load_suite, save_suite};

use config::load_config;
use config_runner::run_config;
use fingerprint::hash_file;
use report::print_budget_report;

use cli::TokenKind;
use markdown::generate_markdown;
use metadata::BenchmarkMetadata;
use profiler::parse_logs;
use report::print_execution_profile;
use sha2::{Digest, Sha256};
use std::fs;
use token_runner::{TokenProgram, run_token_benchmarks};

use cpi_runner::run_cpi_profile;
use profile_runner::profile_scenario;
use report::print_scenario_profile;
fn main() -> Result<ExitCode> {
    let cli = Cli::parse();

    match cli.command {
        Commands::Compare {
            name,
            baseline,
            current,
            threshold,
        } => {
            let baseline = Benchmark::new(&name, baseline);

            let current = Benchmark::new(&name, current);

            let result = compare(&baseline, &current, threshold)?;

            print_report(&result);

            if result.is_regression {
                Ok(ExitCode::FAILURE)
            } else {
                Ok(ExitCode::SUCCESS)
            }
        }

        Commands::CompareFiles {
            baseline,
            current,
            threshold,
            markdown,
        } => {
            let baseline_suite = load_suite(&baseline)?;
            let current_suite = load_suite(&current)?;

            let report = compare_suites(&baseline_suite, &current_suite, threshold)?;

            print_suite_report(&report);

            if let Some(path) = markdown {
                let contents = generate_markdown(&report);

                fs::write(&path, contents)
                    .with_context(|| format!("Failed to write {}", path.display()))?;

                println!("Markdown report saved to {}", path.display());
            }

            let failed =
                report.comparisons.iter().any(|r| r.is_regression) || !report.removed.is_empty();

            if failed {
                Ok(ExitCode::FAILURE)
            } else {
                Ok(ExitCode::SUCCESS)
            }
        }

        Commands::Bench { program, output } => {
            let suite = run_demo(&program)?;

            print_benchmark_suite(&suite);

            if let Some(path) = output {
                save_suite(&suite, &path)?;

                println!("Results saved to {}", path.display());
            }

            Ok(ExitCode::SUCCESS)
        }
        Commands::RunConfig { config, output } => {
            let config_hash = hash_file(&config)?;

            let benchmark_config = load_config(&config)?;

            let binary_hash = hash_file(&benchmark_config.program.binary)?;

            let mut result = run_config(&benchmark_config)?;

            let runtime_lock_hash = hex::encode(Sha256::digest(include_bytes!("../Cargo.lock")));

            result.suite.metadata = Some(BenchmarkMetadata {
                schema_version: 1,
                cuwatch_version: env!("CARGO_PKG_VERSION").to_string(),
                engine: "mollusk".to_string(),
                runtime_lock_sha256: runtime_lock_hash,
                program_sha256: binary_hash.clone(),
                config_sha256: config_hash.clone(),
            });

            print_benchmark_suite(&result.suite);

            print_budget_report(&result.budgets);

            println!("\nProgram SHA-256: {}", binary_hash);

            println!("Config SHA-256:  {}", config_hash);

            if let Some(path) = output {
                save_suite(&result.suite, &path)?;

                println!("Results saved to {}", path.display());
            }

            let failed = result.budgets.iter().any(|budget| budget.exceeded);

            if failed {
                Ok(ExitCode::FAILURE)
            } else {
                Ok(ExitCode::SUCCESS)
            }
        }
        Commands::BenchToken { program, output } => {
            let program = match program {
                TokenKind::Legacy => TokenProgram::Legacy,
                TokenKind::Token2022 => TokenProgram::Token2022,
            };

            let suite = run_token_benchmarks(program)?;

            print_benchmark_suite(&suite);

            if let Some(path) = output {
                save_suite(&suite, &path)?;

                println!("Results saved to {}", path.display());
            }

            Ok(ExitCode::SUCCESS)
        }
        Commands::ProfileLogs { logs, output } => {
            let contents = fs::read_to_string(&logs)
                .with_context(|| format!("Failed to read {}", logs.display()))?;

            let profile = parse_logs(&contents)?;

            print_execution_profile(&profile);

            if let Some(path) = output {
                let json = serde_json::to_string_pretty(&profile)?;

                fs::write(&path, json)
                    .with_context(|| format!("Failed to write {}", path.display()))?;

                println!("Profile saved to {}", path.display());
            }

            Ok(ExitCode::SUCCESS)
        }
        Commands::Profile {
            config,
            scenario,
            output,
            logs,
        } => {
            let config = load_config(&config)?;

            let result = profile_scenario(&config, &scenario)?;

            print_scenario_profile(&result);

            if let Some(path) = logs {
                fs::write(&path, result.logs.join("\n"))
                    .with_context(|| format!("Failed to save logs to {}", path.display()))?;

                println!("Runtime logs saved to {}", path.display());
            }

            if let Some(path) = output {
                let json = serde_json::to_string_pretty(&result)?;

                fs::write(&path, json)
                    .with_context(|| format!("Failed to save profile to {}", path.display()))?;

                println!("Profile saved to {}", path.display());
            }

            if result.execution_success {
                Ok(ExitCode::SUCCESS)
            } else {
                Ok(ExitCode::FAILURE)
            }
        }
        Commands::ProfileCpi {
            program,
            transfers,
            output,
            logs,
        } => {
            let result = run_cpi_profile(&program, transfers)?;

            print_scenario_profile(&result);

            if let Some(path) = logs {
                fs::write(&path, result.logs.join("\n"))
                    .with_context(|| format!("Failed to write {}", path.display()))?;

                println!("Runtime logs saved to {}", path.display());
            }

            if let Some(path) = output {
                let json = serde_json::to_string_pretty(&result)?;

                fs::write(&path, json)
                    .with_context(|| format!("Failed to write {}", path.display()))?;

                println!("Profile saved to {}", path.display());
            }

            if result.accounting_matches == Some(true) && result.profile.complete_attribution {
                Ok(ExitCode::SUCCESS)
            } else {
                Ok(ExitCode::FAILURE)
            }
        }
    }
}
