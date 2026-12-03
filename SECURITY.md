# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| latest (main) | ✅ |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Report security issues by emailing the maintainer directly or using GitHub's
[private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing/privately-reporting-a-security-vulnerability)
feature (Security → Report a vulnerability).

Include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fix

You will receive a response within 48 hours. If confirmed, a fix will be released
as soon as possible (typically within 7 days for high-severity issues).

## Security Design

- **No secrets in code.** The proxy URL and all configuration are environment variables.
- **SSRF protection.** The `/api/proxy` endpoint rejects private/loopback IPs, encoded IPs, and non-HTTP(S) schemes.
- **No `eval` or `new Function`.** The codebase never executes dynamic code.
- **No `dangerouslySetInnerHTML`.** All external RSS/JSON content is rendered as plain text.
- **Content-Security-Policy.** Set both as an HTTP header (via Vercel) and a meta tag.
- **Input bounds.** Graphs decoded from share URLs are validated for size and node type.
