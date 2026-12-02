mod benchmark;
mod cli;
mod regression;
mod report;

use anyhow::Result;
use clap::Parser;
use std::process::ExitCode;

use benchmark::Benchmark;
use cli::{Cli, Commands};
use regression::compare;
use report::print_report;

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
    }
}
