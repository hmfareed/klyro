# Testing and Quality

## Test pyramid
| Layer | Scope | Tools (suggested) | Gate |
|---|---|---|---|
| Unit | Domain logic: permissions, workflow transitions, rank, progress math | Vitest | Every PR |
| Integration | Service + real Postgres (RLS on), outbox, consumers | Vitest + Testcontainers | Every PR |
| Contract | Public API vs OpenAPI; webhook payload schemas | Schemathesis / Pact | Every PR |
| E2E | Critical journeys in a browser | Playwright | Every PR (smoke), nightly (full) |
| Visual | Component and page snapshots, light/dark | Storybook + Chromatic | Every PR |
| Accessibility | axe in CI + manual screen reader checks | axe-core | Every PR |
| Performance | Budgets, k6 load | Lighthouse CI, k6 | Nightly / pre-release |
| Security | SAST, dependency, secrets, DAST | CodeQL, Snyk, ZAP | Every PR / weekly |

## Must-have automated tests
1. **Tenant isolation**: generated for every table; Org A can never read/write Org B.
2. **Permission matrix**: table-driven tests for every role x action x resource.
3. **Metric consistency**: Home counters equal list-page counts (prevents the 9 vs 1 class of bug).
4. **Event idempotency**: replaying an event twice yields the same state.
5. **Workflow engine**: illegal transitions rejected; required fields enforced.
6. **Import**: round-trip fidelity for Jira/CSV fixtures.

## Critical E2E journeys
Sign up > create org > create project > create task > invite member > accept invite > move task on board > create milestone > see it on roadmap > ask AI for summary > change role > SSO login.

## Definition of Done (per feature)
- [ ] Spec updated in this repo
- [ ] Permissions enforced server-side and tested
- [ ] Empty, loading, error, and denied states implemented
- [ ] Events emitted, audit entries written
- [ ] Keyboard and screen-reader accessible
- [ ] Responsive (desktop, tablet, mobile web)
- [ ] Analytics events added
- [ ] Performance budget met
- [ ] Docs/help text and changelog entry
- [ ] Feature flag and rollout plan

## Release quality
Staged rollout (internal > 5% > 50% > 100%), automatic rollback on error-rate SLO breach, changelog, and a regression suite owned by the team that ships the feature.
