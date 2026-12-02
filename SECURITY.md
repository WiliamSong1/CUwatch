
# Security Policy

## Supported versions

CUWatch is currently an early-stage public beta.

Security fixes are applied to the latest version
of the main branch.

## Reporting a vulnerability

Please report suspected security vulnerabilities
privately through GitHub private vulnerability
reporting when available.

Repository:

https://github.com/WiliamSong1/CUwatch

If private vulnerability reporting is unavailable,
open an issue requesting a private communication
channel without disclosing vulnerability details.

Please include:

- A description of the vulnerability.
- Affected components.
- Steps to reproduce the issue.
- Potential impact.
- Suggested mitigation, if available.

Do not publicly disclose sensitive credentials,
private data, or exploitable details before a
reasonable opportunity for remediation.

## Security boundaries

CUWatch does not require wallet connections or
private keys to analyze public transactions.

RPC and Redis credentials must remain server-side.

The hosted transaction API uses caching,
rate limiting, request size restrictions,
and upstream response validation.

CUWatch is not a smart contract security auditor.
Compute performance analysis does not establish
that a Solana program is secure.
