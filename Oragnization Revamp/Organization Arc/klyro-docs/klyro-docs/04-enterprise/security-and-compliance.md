# Security and Compliance

## Authentication and identity
- Email + password (argon2id), magic link, Google/Microsoft OAuth, passkeys (WebAuthn).
- MFA (TOTP, passkey); org can enforce.
- SAML 2.0 / OIDC SSO, SCIM 2.0 provisioning, domain verification. (P1, required for enterprise deals)
- Session: short-lived access token + rotating refresh, device list, revoke all, idle and absolute timeouts.
- Brute-force protection, breached-password check, suspicious login alerts.

## Authorization
See `../01-architecture/multi-tenancy-and-rbac.md`. Enforce in service layer + RLS as defense in depth.

## Data protection
| Area | Control |
|---|---|
| In transit | TLS 1.2+, HSTS |
| At rest | Encrypted DB, backups and object storage (KMS); per-tenant keys (P2, BYOK) |
| Secrets | Secret manager, rotation, never in repo |
| Files | Signed URLs, content-type validation, malware scanning, size limits |
| PII | Minimize, field-level encryption for sensitive fields, log redaction |

## Application security
- OWASP Top 10 checklist per feature; input validation (Zod) on every endpoint; output encoding; rich-text sanitization (XSS).
- CSRF protection, strict CORS, CSP, secure cookies (`HttpOnly`, `SameSite`).
- SSRF protection on webhook URLs and integrations (block private ranges).
- Dependency scanning, SAST, secret scanning in CI; container scanning; yearly third-party pen test.
- Rate limits and abuse detection on auth, invites, search, AI.

## Audit logging
Immutable, append-only: actor, action, target, before/after, IP, user agent, request ID. Retention 1 year default (configurable); export and SIEM streaming (P1). Covers auth, permission, settings, data export, API key, AI action events.

## Privacy and compliance roadmap
| Milestone | Notes |
|---|---|
| GDPR/CCPA readiness (P0) | DPA, data export, deletion, subprocessor list, cookie consent |
| SOC 2 Type I then II (P1) | Start evidence collection early via a compliance platform |
| ISO 27001 (P2) | |
| HIPAA (P2, only if demanded) | |
| Data residency US/EU (P1) | Region pinned per org |
| Legal | ToS, privacy policy, acceptable use, SLA |

## Backup and disaster recovery
Point-in-time recovery, daily snapshots, cross-region copy; RPO <= 5 min, RTO <= 1 hr (enterprise target); quarterly restore drills; documented runbooks.

## Incident response
On-call rota, severity levels, status page, customer notification within 72h for breaches, post-mortems.
