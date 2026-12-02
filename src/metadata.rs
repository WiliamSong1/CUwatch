use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BenchmarkMetadata {
    pub schema_version: u32,
    pub cuwatch_version: String,
    pub engine: String,
    pub runtime_lock_sha256: String,
    pub program_sha256: String,
    pub config_sha256: String,
}
