# Security Policy

## Supported versions

The default branch of this repository receives security fixes.

## Reporting a vulnerability

Please do **not** report security vulnerabilities through public GitHub issues.

Use GitHub's private vulnerability reporting for this repository:

https://github.com/belentani7/despedidas-costa-brava/security/advisories/new

Include:

- a description of the vulnerability and its impact,
- steps to reproduce or a proof of concept,
- affected files, versions, or commits,
- any suggested mitigation.

You will receive an acknowledgement as soon as possible and updates while the
report is investigated.

## Secrets

Never commit credentials, API keys, tokens, or private keys. If a secret is
accidentally committed, revoke and rotate it immediately; removing the file
from the latest commit is not enough because it remains in Git history.