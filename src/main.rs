use serde::{Deserialize, Serialize};

mod benchmark;
mod regression;
mod report;

use anyhow::Result;
use benchmark::Benchmark;
use regression::compare;
use report::print_report;

fn main() -> Result<()> {
    let baseline = Benchmark::new("swap", 80_000);
    let current = Benchmark::new("swap", 100_000);

    let threshold = 10.0;

    let result = compare(
        &baseline,
        &current,
        threshold,
    )?;

    print_report(&result);

    Ok(())
}