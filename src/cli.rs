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
    /// Compare two JSON benchmark suites
    CompareFiles {
        baseline: PathBuf,

        current: PathBuf,

        #[arg(short, long, default_value_t = 10.0)]
        threshold: f64,

        /// Save a Markdown comparison report
        #[arg(long)]
        markdown: Option<PathBuf>,
    },

    /// Execute the demo Solana program locally
    Bench {
        /// Path to the compiled Solana program
        program: PathBuf,

        /// Optional JSON output file
        #[arg(short, long)]
        output: Option<PathBuf>,
    },
    /// Execute scenarios from a TOML configuration
    RunConfig {
        /// Path to the benchmark configuration
        config: PathBuf,

        /// Optional JSON output file
        #[arg(short, long)]
        output: Option<PathBuf>,
    },
    /// Benchmark standard Solana token instructions
    BenchToken {
        /// Token program to execute
        #[arg(value_enum)]
        program: TokenKind,

        /// Optional JSON output path
        #[arg(short, long)]
        output: Option<PathBuf>,
    },
    /// Reconstruct program invocation trees from runtime logs
    ProfileLogs {
        /// Path to a Solana runtime log file
        logs: PathBuf,

        /// Optional execution profile JSON output
        #[arg(short, long)]
        output: Option<PathBuf>,
    },
    /// Execute and profile a configured Solana scenario
    Profile {
        /// Path to the benchmark configuration
        config: PathBuf,

        /// Scenario to execute
        #[arg(long)]
        scenario: String,

        /// Optional execution profile JSON output
        #[arg(short, long)]
        output: Option<PathBuf>,

        /// Optional raw runtime log output
        #[arg(long)]
        logs: Option<PathBuf>,
    },
    /// Profile real SPL Token cross-program invocations
    ProfileCpi {
        /// Path to the compiled CPI demo program
        program: PathBuf,

        /// Number of token transfers to execute
        #[arg(long, default_value_t = 2)]
        transfers: u8,

        /// Optional execution profile JSON output
        #[arg(short, long)]
        output: Option<PathBuf>,

        /// Optional raw runtime logs
        #[arg(long)]
        logs: Option<PathBuf>,
    },
}
#[derive(Debug, Clone, clap::ValueEnum)]
pub enum TokenKind {
    Legacy,
    Token2022,
}
