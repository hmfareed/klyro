# Observability and Operations

## Telemetry
| Signal | Tooling (suggested) | Notes |
|---|---|---|
| Logs | Structured JSON, centralized (Loki/Datadog) | Always include `requestId`, `orgId`, `userId` (no PII bodies) |
| Metrics | Prometheus/OpenTelemetry | RED metrics per endpoint, queue depth, DB pool, cache hit rate |
| Traces | OpenTelemetry | Trace a request from UI to DB to worker via `requestId` |
| Errors | Sentry | Front end + back end, release tagging, source maps |
| RUM | Web vitals to analytics | Real user p75 LCP/INP |
| Uptime | Synthetic checks on login, create task, search | Multi-region |

## SLOs and alerting
| SLO | Objective |
|---|---|
| Availability | 99.9% monthly (99.95% enterprise) |
| Latency | 95% of API calls < 300ms |
| Event freshness | 99% of events processed < 5s |
| Webhook delivery | 99% first attempt < 10s |
Alert on burn rate, not single spikes. Every alert links to a runbook.

## Product analytics
Event tracking (privacy-respecting) for the activation funnel, feature usage, search success, AI acceptance. Org-level usage visible to admins.

## Deployment
- Trunk-based development, CI (lint, type-check, unit, integration, e2e, security scans), preview env per PR.
- Progressive delivery: feature flags, canary, automatic rollback.
- Zero-downtime migrations: expand > migrate > contract; no blocking locks.
- Infrastructure as code; environments reproducible.

## Support and operations
- Admin console (internal): org lookup, impersonation with consent + audit, feature flag overrides, billing status.
- Status page, in-app incident banner.
- Runbooks: DB failover, queue backlog, search reindex, webhook storm, leaked key.
- Data tools: per-org export, reindex, restore deleted project.
