use clap::{Parser, Subcommand};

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
    /// Compare compute consumption between two benchmarks
    Compare {
        /// Name of the instruction
        #[arg(short, long)]
        name: String,

        /// Baseline compute consumption
        #[arg(short, long)]
        baseline: u64,

        /// Current compute consumption
        #[arg(short, long)]
        current: u64,

        /// Maximum allowed percentage increase
        #[arg(short, long, default_value_t = 10.0)]
        threshold: f64,
    },
}
