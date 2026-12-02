use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Benchmark {
    pub name: String,
    pub compute_units: u64,
}

impl Benchmark {
    pub fn new(name: &str, compute_units: u64) -> Self {
        Self {
            name: name.to_string(),
            compute_units,
        }
    }
}
