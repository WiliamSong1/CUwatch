use anyhow::{Context, Result};
use sha2::{Digest, Sha256};

use std::fs;
use std::path::Path;

pub fn hash_file(path: &Path) -> Result<String> {
    let bytes = fs::read(path).with_context(|| format!("Failed to read {}", path.display()))?;

    let hash = Sha256::digest(&bytes);

    Ok(hex::encode(hash))
}
