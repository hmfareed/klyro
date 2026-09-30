# Scalability and Performance

## Targets
| Scenario | Target |
|---|---|
| Orgs | 100k+ |
| Users per org | up to 50k (enterprise) |
| Tasks per org | 10M+ |
| Concurrent connections | 100k realtime |
| API p95 latency | <300ms reads, <500ms writes |
| Search p95 | <200ms |

## Database
- Indexes: `(org_id, project_id, status_id, rank)`, `(org_id, assignee_id, status_category, due_date)`, `(org_id, updated_at)`; partial indexes excluding soft-deleted.
- Keyset pagination only; no offset on large tables.
- Read replicas for reporting and search-backfill; connection pooling (PgBouncer).
- Partition large append-only tables (`audit_log`, `task_history`, `notifications`) by time.
- Materialized counters for dashboards; heavy analytics to a warehouse later (P2).
- Hot-tenant protection: per-org rate limits and query timeouts.

## Caching
- CDN for static assets; Redis for permission lookups (short TTL + event invalidation), home payload (30s), user/org metadata.
- HTTP ETags on list endpoints; client cache via TanStack Query with stale-while-revalidate.

## Front end
- Route-level code splitting, server components for shell, skeletons instead of spinners.
- Virtualize long lists, boards, roadmap.
- Optimistic updates; debounce search; prefetch on hover.
- Budgets: JS < 200KB initial route, LCP < 2s, INP < 200ms; enforced in CI (Lighthouse).

## Async and scale-out
- Stateless app servers behind a load balancer, autoscaled.
- Workers scale by queue depth; dead-letter queues and replay tooling.
- Bulk operations and imports run as jobs with progress UI.
- Extract Search, Notifications and AI into services when load requires.

## Load and resilience testing
k6 scenarios (board with 5k tasks, bulk import, 10k websocket clients); chaos tests on worker and DB failover; capacity reviews each quarter.
