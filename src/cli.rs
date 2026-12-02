use clap::{Parser, Subcommand};
use std::path::PathBuf;

#[derive(Debug, Parser)]
#[command(
    name = "cuwatch",
    version,
    about = "Performance intelligence for Solana programs"
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Commands,
}

#[derive(Debug, Subcommand)]
pub enum Commands {
    /// Compare individual compute measurements
    Compare {
        #[arg(short, long)]
        name: String,

        #[arg(short, long)]
        baseline: u64,

        #[arg(short, long)]
        current: u64,

        #[arg(short, long, default_value_t = 10.0)]
        threshold: f64,
    },

    /// Compare two JSON benchmark suites
    CompareFiles {
        /// Baseline JSON file
        baseline: PathBuf,

        /// Current JSON file
        current: PathBuf,

        /// Maximum allowed percentage increase
        #[arg(short, long, default_value_t = 10.0)]
        threshold: f64,
    },
}
