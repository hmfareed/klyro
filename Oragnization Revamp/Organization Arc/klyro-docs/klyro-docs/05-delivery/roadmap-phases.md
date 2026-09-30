# Delivery Roadmap

## Phase 0: Stabilize the foundation (2-3 weeks)
- Fix audit findings (counters, labels, avatar overlap, timezone greeting). See `00-overview/current-state-audit.md`.
- Introduce `RequestContext`, RLS, central `can()`, outbox + event bus skeleton.
- Shared components: CreateProjectDialog, EmptyState, TaskPanel, pickers.
- Add `My Tasks` and task detail.

## Phase 1: Core product (6-8 weeks)
- Spaces, Projects (board, list), Tasks with workflows, comments, attachments.
- Milestones (list, detail, progress), People (invites, roles, teams).
- Notifications (in-app + email), global search v1, `/v1/me/home`.
- Settings: profile, org general, members/roles, workflows, billing basics.

## Phase 2: Planning and intelligence (6-8 weeks)
- Roadmaps (timeline, drag, linked items), Timeline and Calendar views.
- AI Assistant: Q&A, summaries, task generation with confirm flow.
- Saved views and query language; automation v1; importers (CSV, Jira).
- Realtime updates and presence.

## Phase 3: Enterprise readiness (8-12 weeks)
- SSO/SCIM, enforced MFA, audit log UI + export, custom roles, IP allowlist.
- Integrations: GitHub, Slack, calendars; public API, webhooks, OAuth apps.
- Data residency, retention policies, SOC 2 Type I evidence.
- Performance hardening, load tests, SLOs, status page.

## Phase 4: Differentiate and scale
- Program-level portfolios, capacity planning, scenario roadmaps.
- AI agents with approvals, reports, forecasting.
- Marketplace, dedicated tenancy, BYOK, mobile apps.

## Dependency order
```mermaid
flowchart LR
  F[Foundation: context, RLS, events] --> T[Tasks + Workflows]
  T --> P[Projects + Spaces]
  P --> M[Milestones]
  M --> R[Roadmaps]
  F --> PE[People + Invites]
  PE --> E[Enterprise SSO/SCIM]
  T --> AI[AI Assistant]
  F --> API[Public API + Webhooks]
```

## Risks
| Risk | Mitigation |
|---|---|
| Scope explosion chasing Jira parity | Ship opinionated defaults; say no to config sprawl |
| Tenant data leak | RLS + automated isolation tests + pen test before launch |
| Slow boards at scale | Virtualization, keyset pagination, perf budgets in CI |
| AI trust issues | Confirm-before-write, citations, permission-filtered retrieval |
| Migration friction | Strong importers with key aliasing |
