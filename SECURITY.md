# Security Policy

## Supported version

Security fixes are currently applied to the latest code on the default `master` branch.

## Reporting a vulnerability

Please do not publish exploitable vulnerabilities, credentials, API keys, private comment data, or personally identifiable information in a public issue.

Use GitHub's private vulnerability reporting feature for this repository if it is enabled. Otherwise, contact the repository maintainer privately through the GitHub profile and include:

- A concise description of the issue and its potential impact.
- Steps to reproduce, with a minimal proof of concept where safe.
- Affected commit, branch, or deployment configuration.
- Any suggested mitigation.

Please allow reasonable time for investigation and a fix before public disclosure.

## Security expectations

- Never commit `.env` files, Gemini keys, access tokens, or private datasets.
- Treat uploaded comments and CSV content as untrusted input.
- Keep API keys on the server; never expose them through frontend build variables.
- Avoid submitting sensitive personal information to external AI services.
