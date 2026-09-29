# 22 — Security, Testing, Deployment & Observability

_Add-on._

## 1. Security checklist

### Application
| Area | Requirement |
|------|-------------|
| Authorization | Central `can()` policy on every read/write; deny by default; 404 for hidden resources ([11](11-auth-roles-permissions.md)) |
| Tenant isolation | `workspaceId`/`projectId` on every query via scoped helpers; tests that try cross-tenant access |
| Input validation | Zod on every route, socket event and webhook payload; max sizes on bodies and strings |
| NoSQL injection | Never pass raw request objects as filters; whitelist operators (reject keys starting with `$`), use Mongoose strict schemas, cast ObjectIds |
| XSS | Render markdown through a sanitizer (e.g. `rehype-sanitize`), no `dangerouslySetInnerHTML` with user content; CSP header with nonces; sanitize on write and on render |
| CSRF | SameSite=Lax cookies + CSRF token or origin check for cookie-authenticated mutations; Server Actions have built-in protections, verify for route handlers |
| SSRF | Link unfurls and webhooks: block private IP ranges, follow redirect limits, timeouts |
| File uploads | Presigned URLs with content-type and size conditions, extension allowlist, async malware scan, serve from a separate domain with `Content-Disposition: attachment` where possible |
| Secrets | Env vars only, per-environment; never commit; rotate on leak; secret scanning in CI |
| Token storage | Provider tokens encrypted (AES-256-GCM) with key rotation plan ([03](03-integration-strategy.md)) |
| Webhooks | HMAC verification (timing-safe), replay protection, dedupe ([03](03-integration-strategy.md)) |
| Passwords | Argon2id or bcrypt with a suitable cost; breach-password check optional |
| Sessions | HttpOnly, Secure, rotation on privilege change, revoke on password reset/suspension |
| Headers | HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame-ancestors (except embed route), Permissions-Policy (camera/mic only on meeting pages) |
| Dependency hygiene | Dependabot/Renovate, `pnpm audit` in CI, lockfile committed |
| Logging | No tokens, passwords, or private message bodies in logs; request IDs everywhere |
| Admin | 2FA mandatory, audit logged, step-up auth ([13](13-admin-panel-and-flow.md)) |
| Realtime | JWT auth on connect, authorize every room join, per-socket rate limits, payload size cap |
| Video | Unguessable room names, server-issued tokens with least privilege, short TTL ([16](16-video-calls-and-meetings.md)) |
| AI | Permission-scoped context, treat user content as untrusted, confirm before write actions ([05](05-ai-direction.md)) |

### Privacy and compliance
- Data export and account deletion flows (start early; they are hard to retrofit).
- Clear retention policy per data type (messages, recordings, webhooks, audit logs).
- Consent for recordings; region-aware notices.
- Cookie/consent banner only if you use non-essential cookies/analytics.
- Terms of Service and Community Guidelines pages linked from signup ([14](14-rules-restrictions-rate-limiting.md)).
- Have a legal review before launching public social features, recordings, or user data processing in regulated regions (e.g. GDPR); this doc is engineering guidance, not legal advice.

## 2. Testing strategy

| Level | Tools | What to cover |
|-------|-------|---------------|
| Unit | Vitest | Policy matrix, rate limiter, distribution algorithms, progress formulas, roadmap layout math, cycle detection, Mermaid generator |
| Integration | Vitest + `mongodb-memory-server` (replica set mode for transactions) or Docker Mongo, Redis test instance | Services with DB, outbox → worker flows, webhook gateway (signed fixtures), invite accept transaction |
| API contract | Supertest / fetch against route handlers | Status codes, error shapes, pagination, permissions |
| Realtime | Socket.IO client in tests | Join authorization, message ack, rate limiting, reconnect |
| E2E | Playwright | Signup → workspace → project → invite → task → roadmap export; chat between two browser contexts; public project follow/bookmark |
| Visual/export | Playwright screenshot compare | Roadmap PNG/SVG/PDF golden files |
| Load | k6 or Artillery | Feed query, task board load, chat fan-out, webhook bursts |
| Security | OWASP ZAP baseline, authz tests | Cross-tenant access attempts, injection attempts |

**Highest-value test files (write first):**
1. `policy.matrix.test.ts` (role × action × resource state)
2. `tenant-isolation.test.ts`
3. `webhook-idempotency.test.ts`
4. `invite-accept.test.ts` (limits, expiry, races)
5. `timer-single-active.test.ts`

**Validation with real workflows (PDF action 12):** script 3–5 end-to-end scenarios (e.g. "feature from idea to production": roadmap item → tasks → PR merged webhook → deployment → task Done → progress updated → summary) and run them against staging before adding more integrations.

## 3. Environments and deployment

```mermaid
flowchart LR
  DEV[Local: Docker Mongo + Redis + LiveKit dev] --> PR[Preview per PR]
  PR --> STG[Staging]
  STG --> PRD[Production]
```

| Component | Suggested host | Notes |
|-----------|----------------|-------|
| `apps/web` | Vercel (or any Node host) | Env vars per environment; set Node runtime for webhook/route handlers that need Node APIs |
| `apps/realtime` | Railway / Render / Fly.io / VPS | WebSocket support, sticky sessions or single node initially, health check `/healthz` |
| `apps/worker` | Same as realtime (separate service) | Scale by queue; graceful shutdown to finish jobs; include PDF renderer with Playwright here |
| MongoDB | Atlas (M10+ for production, backups on) | IP allowlist/private networking, separate projects for staging/prod, alerts on connections/slow queries |
| Redis | Managed Redis (Upstash, Redis Cloud, Railway) | Persistence on for BullMQ; separate DB/instance for cache vs queues if possible |
| Files | Cloudflare R2 / S3 + CDN | Lifecycle rules for temp uploads |
| Video | LiveKit Cloud (or self-host) | Webhook endpoint secured with signature |
| Email | Resend / Postmark | SPF/DKIM/DMARC configured |
| DNS/WAF | Cloudflare | Rate-limit rules, bot protection for auth routes |

### CI/CD (GitHub Actions)
1. Install (pnpm cache) → lint → typecheck → unit tests → integration tests (services via Docker) → build.
2. On PR: deploy preview (web), run Playwright smoke tests against the preview.
3. On merge to `main`: deploy staging; run migration/index sync job first; smoke tests.
4. Manual promotion to production; automated database index sync and post-deploy health check; rollback plan (previous deployment + backwards-compatible migrations).

### Migrations
- Additive first (new fields optional), backfill jobs, then enforce, then remove old fields in a later release.
- Index changes via a reviewed script; build indexes in the background on large collections.
- Keep a `schemaVersion` on core documents when you expect multi-step migrations.

### Backups and recovery
- Atlas continuous backup / point-in-time recovery; test a restore quarterly.
- R2 versioning for critical buckets.
- Document RPO/RTO targets and an incident runbook.

## 4. Observability

| Need | Tooling |
|------|---------|
| Errors | Sentry (web, realtime, worker) with release tracking and user/request IDs |
| Logs | Structured JSON (pino) with `requestId`, `userId`, `workspaceId`; ship to a log service |
| Metrics | Prometheus/Grafana or vendor dashboards: request latency, error rate, queue depth/latency, webhook success rate, socket connections, DB slow queries, Redis memory |
| Tracing | OpenTelemetry across web → worker → DB for the webhook → automation → notification path |
| Product analytics | PostHog or similar (privacy-respecting, self-host option); events: project_created, invite_accepted, roadmap_exported, first_task_done |
| Uptime | External pings on `/healthz` for web, realtime, worker; status page |
| Alerts | Queue backlog, failed webhook rate, 5xx spike, Mongo connections near limit, rate-limit abuse spikes |

### SLO starters
- API p95 < 300 ms for reads, < 500 ms for writes.
- Webhook → visible in Klyro p95 < 10 s.
- Realtime message delivery p95 < 500 ms.
- Export PNG/SVG < 3 s for 100 items; PDF < 30 s.

## 5. Performance guidelines

- Server Components for read-heavy pages; client components only for interactive parts (board, roadmap, chat).
- Cursor pagination everywhere; batch hydrate related data with `$in` lookups (avoid N+1).
- Cache public pages with ISR/`revalidateTag`; use `lean()` queries and projections in Mongoose.
- Compress and resize images at upload; use `next/image`.
- Dynamic import heavy libs (React Flow, jsPDF, LiveKit components) so the initial bundle stays small.

## 6. Launch readiness checklist

- [ ] Policy matrix and tenant isolation tests green
- [ ] Rate limits enabled on auth, invites, posts, chat, AI, exports
- [ ] Email verification, password reset, 2FA for staff
- [ ] Admin panel minimal set + audit log
- [ ] Backups verified, error tracking live, alerts configured
- [ ] Terms, privacy policy, community guidelines published
- [ ] Data export + account deletion working
- [ ] Webhook signature verification + replay tested for GitHub and Vercel
- [ ] Load test on board, feed and chat paths
- [ ] Onboarding checklist and seed templates polished
