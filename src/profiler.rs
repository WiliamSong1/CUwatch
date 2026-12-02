use anyhow::{Context, Result, bail, ensure};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Invocation {
    pub program_id: String,
    pub depth: usize,
    pub inclusive_cu: Option<u64>,
    pub exclusive_cu: Option<u64>,
    pub success: bool,
    pub children: Vec<Invocation>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecutionProfile {
    pub roots: Vec<Invocation>,
    pub total_cu: Option<u64>,
    pub invocation_count: usize,
    pub max_depth: usize,
    pub complete_attribution: bool,
}

impl Invocation {
    fn new(program_id: &str, depth: usize) -> Self {
        Self {
            program_id: program_id.to_string(),
            depth,
            inclusive_cu: None,
            exclusive_cu: None,
            success: false,
            children: Vec::new(),
        }
    }

    fn finalize(&mut self) -> Result<()> {
        let Some(inclusive) = self.inclusive_cu else {
            return Ok(());
        };

        let mut child_total = 0u64;

        for child in &self.children {
            let Some(consumed) = child.inclusive_cu else {
                return Ok(());
            };

            child_total = child_total
                .checked_add(consumed)
                .context("Child compute overflow")?;
        }

        self.exclusive_cu = Some(
            inclusive
                .checked_sub(child_total)
                .context("Child compute exceeds parent compute")?,
        );

        Ok(())
    }
}

pub fn parse_logs(logs: &str) -> Result<ExecutionProfile> {
    let mut stack: Vec<Invocation> = Vec::new();
    let mut roots = Vec::new();

    let mut invocation_count = 0usize;
    let mut max_depth = 0usize;
    let mut complete_attribution = true;

    for (line_index, line) in logs.lines().enumerate() {
        let line_number = line_index + 1;
        let line = line.trim();

        if line == "Log truncated" {
            bail!("Runtime logs are truncated");
        }

        let parts: Vec<&str> = line.split_whitespace().collect();

        match parts.as_slice() {
            ["Program", program, "invoke", depth] => {
                let depth = depth
                    .strip_prefix('[')
                    .and_then(|value| value.strip_suffix(']'))
                    .context("Invalid invocation depth")?
                    .parse::<usize>()
                    .context("Invalid invocation depth")?;

                ensure!(
                    depth == stack.len() + 1,
                    "Unexpected invocation depth at line {}",
                    line_number
                );

                stack.push(Invocation::new(program, depth));

                invocation_count += 1;
                max_depth = max_depth.max(depth);
            }

            [
                "Program",
                program,
                "consumed",
                consumed,
                "of",
                available,
                "compute",
                "units",
            ] => {
                let frame = stack.last_mut().context("Compute log without invocation")?;

                ensure!(
                    frame.program_id == *program,
                    "Compute log program mismatch at line {}",
                    line_number
                );

                ensure!(
                    frame.inclusive_cu.is_none(),
                    "Duplicate compute measurement at line {}",
                    line_number
                );

                let consumed = consumed
                    .parse::<u64>()
                    .context("Invalid compute measurement")?;

                let available = available
                    .parse::<u64>()
                    .context("Invalid available compute")?;

                ensure!(
                    consumed <= available,
                    "Consumed compute exceeds available compute"
                );

                frame.inclusive_cu = Some(consumed);
            }

            ["Program", program, "success"] | ["Program", program, "failed:", ..] => {
                let mut frame = stack.pop().context("Completion log without invocation")?;

                ensure!(
                    frame.program_id == *program,
                    "Completion program mismatch at line {}",
                    line_number
                );

                frame.success = parts[2] == "success";

                frame.finalize()?;

                if frame.inclusive_cu.is_none() || frame.exclusive_cu.is_none() {
                    complete_attribution = false;
                }

                if let Some(parent) = stack.last_mut() {
                    parent.children.push(frame);
                } else {
                    roots.push(frame);
                }
            }

            _ => {
                // Ignore ordinary program messages,
                // return data, and other log entries.
            }
        }
    }

    ensure!(
        stack.is_empty(),
        "Incomplete invocation stack: missing completion logs"
    );

    ensure!(!roots.is_empty(), "No program invocations found");

    let mut total_cu = Some(0u64);

    for root in &roots {
        total_cu = match (total_cu, root.inclusive_cu) {
            (Some(total), Some(consumed)) => Some(
                total
                    .checked_add(consumed)
                    .context("Total compute overflow")?,
            ),

            _ => None,
        };
    }

    Ok(ExecutionProfile {
        roots,
        total_cu,
        invocation_count,
        max_depth,
        complete_attribution,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_single_invocation() {
        let logs = "\
Program A invoke [1]
Program A consumed 1000 of 200000 compute units
Program A success";

        let profile = parse_logs(logs).unwrap();

        assert_eq!(profile.invocation_count, 1);
        assert_eq!(profile.max_depth, 1);
        assert_eq!(profile.total_cu, Some(1000));
        assert_eq!(profile.roots[0].exclusive_cu, Some(1000));
    }

    #[test]
    fn calculates_nested_compute() {
        let logs = "\
Program A invoke [1]
Program B invoke [2]
Program C invoke [3]
Program C consumed 1000 of 200000 compute units
Program C success
Program B consumed 3000 of 200000 compute units
Program B success
Program A consumed 10000 of 200000 compute units
Program A success";

        let profile = parse_logs(logs).unwrap();

        let a = &profile.roots[0];
        let b = &a.children[0];
        let c = &b.children[0];

        assert_eq!(a.exclusive_cu, Some(7000));
        assert_eq!(b.exclusive_cu, Some(2000));
        assert_eq!(c.exclusive_cu, Some(1000));

        assert_eq!(profile.total_cu, Some(10000));
        assert_eq!(profile.max_depth, 3);
        assert!(profile.complete_attribution);
    }

    #[test]
    fn handles_repeated_program_invocations() {
        let logs = "\
Program A invoke [1]
Program B invoke [2]
Program B consumed 2000 of 200000 compute units
Program B success
Program B invoke [2]
Program B consumed 3000 of 200000 compute units
Program B success
Program A consumed 10000 of 200000 compute units
Program A success";

        let profile = parse_logs(logs).unwrap();

        let root = &profile.roots[0];

        assert_eq!(root.children.len(), 2);
        assert_eq!(root.exclusive_cu, Some(5000));
        assert_eq!(profile.invocation_count, 3);
    }

    #[test]
    fn rejects_incomplete_logs() {
        let logs = "\
Program A invoke [1]
Program B invoke [2]
Program B success";

        assert!(parse_logs(logs).is_err());
    }

    #[test]
    fn rejects_invalid_depth() {
        let logs = "Program A invoke [3]";

        assert!(parse_logs(logs).is_err());
    }

    #[test]
    fn rejects_program_mismatch() {
        let logs = "\
Program A invoke [1]
Program B success";

        assert!(parse_logs(logs).is_err());
    }

    #[test]
    fn handles_missing_compute_measurements() {
        let logs = "\
Program A invoke [1]
Program B invoke [2]
Program B success
Program A consumed 10000 of 200000 compute units
Program A success";

        let profile = parse_logs(logs).unwrap();

        assert_eq!(profile.total_cu, Some(10000));

        assert_eq!(profile.roots[0].exclusive_cu, None);

        assert!(!profile.complete_attribution);
    }

    #[test]
    fn handles_failed_invocations() {
        let logs = "\
Program A invoke [1]
Program A consumed 2000 of 200000 compute units
Program A failed: custom program error: 0x1";

        let profile = parse_logs(logs).unwrap();

        assert!(!profile.roots[0].success);
        assert_eq!(profile.total_cu, Some(2000));
    }

    #[test]
    fn rejects_invalid_compute_accounting() {
        let logs = "\
Program A invoke [1]
Program B invoke [2]
Program B consumed 5000 of 200000 compute units
Program B success
Program A consumed 3000 of 200000 compute units
Program A success";

        assert!(parse_logs(logs).is_err());
    }

    #[test]
    fn supports_multiple_root_invocations() {
        let logs = "\
Program A invoke [1]
Program A consumed 1000 of 200000 compute units
Program A success
Program B invoke [1]
Program B consumed 2000 of 200000 compute units
Program B success";

        let profile = parse_logs(logs).unwrap();

        assert_eq!(profile.roots.len(), 2);
        assert_eq!(profile.total_cu, Some(3000));
        assert_eq!(profile.max_depth, 1);
    }

    #[test]
    fn rejects_truncated_logs() {
        let logs = "\
Program A invoke [1]
Log truncated";

        assert!(parse_logs(logs).is_err());
    }

    #[test]
    fn rejects_duplicate_compute_measurements() {
        let logs = "\
Program A invoke [1]
Program A consumed 1000 of 200000 compute units
Program A consumed 2000 of 200000 compute units
Program A success";

        assert!(parse_logs(logs).is_err());
    }
}
