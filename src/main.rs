mod benchmark;
mod cli;
mod regression;
mod report;
mod runner;
mod suite;

use anyhow::Result;
use clap::Parser;
use std::process::ExitCode;

use benchmark::Benchmark;
use cli::{Cli, Commands};
use regression::compare;

use report::{print_benchmark_suite, print_report, print_suite_report};

use runner::run_demo;

use suite::{compare_suites, load_suite, save_suite};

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
        } => {
            let baseline_suite = load_suite(&baseline)?;
            let current_suite = load_suite(&current)?;

            let report = compare_suites(&baseline_suite, &current_suite, threshold)?;

            print_suite_report(&report);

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
    }
}
