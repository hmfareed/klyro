# 13 — Admin Panel & Admin Flow

_Add-on. Phase: minimal panel P0 (users, reports, audit log); the rest P1._

## 1. Principles

- The admin panel is a **separate route group** (`/admin`) with its own layout, guard and stricter security. It is not hidden UI inside the normal app.
- Access requires `platformRole ∈ {moderator, admin, super_admin}` **and** 2FA verified in the current session (step-up re-auth every 12 hours or for destructive actions).
- Every admin action writes an immutable `auditLogs` entry with actor, target, before/after, reason and IP.
- Least privilege: moderators cannot see private workspace content unless it is attached to a report (and then only the reported item and minimal context).
- Optional: restrict `/admin` by IP allowlist or VPN in production.

## 2. Panel modules

| Module | Route | Who | Capabilities | Phase |
|--------|-------|-----|--------------|-------|
| Dashboard | `/admin` | all staff | Signups, DAU/WAU, open reports, queue depth, error rate | P1 |
| Users | `/admin/users` | admin+ | Search, view profile/status, verify, suspend/ban/restore, force logout, reset 2FA (super_admin), view login history | P0 |
| Moderation queue | `/admin/reports` | moderator+ | List reports by status/severity, review content in context, decide, notify | P0 |
| Content | `/admin/content` | moderator+ | Browse posts, public projects, comments; hide/remove/restore | P1 |
| Workspaces | `/admin/workspaces` | admin+ | Plan, members count, storage, limits override, suspend | P1 |
| Projects (public) | `/admin/projects` | moderator+ | Review public projects, unlist, feature on Explore | P1 |
| Rate limits & quotas | `/admin/limits` | admin+ | Override per user/workspace/IP, block IP, view top offenders | P1 |
| Feature flags | `/admin/flags` | admin+ | Toggle by percentage, workspace, user | P1 |
| Announcements | `/admin/announcements` | admin+ | In-app banners, targeted messages | P2 |
| Integrations health | `/admin/integrations` | admin+ | Webhook success rate, failed deliveries, replay, connection errors | P1 |
| Queues & jobs | `/admin/queues` | admin+ | BullMQ dashboard (e.g. Bull Board) behind auth, retry/clear failed | P1 |
| AI usage | `/admin/ai` | admin+ | Token usage per workspace, cost, abuse flags | P2 |
| Staff & roles | `/admin/staff` | super_admin | Grant/revoke platform roles | P0 |
| Audit log | `/admin/audit` | admin+ (read), super_admin (export) | Filter/search/export | P0 |
| System settings | `/admin/settings` | super_admin | Default plan limits, reserved usernames, blocked domains, maintenance mode | P1 |
| Legal/data requests | `/admin/legal` | super_admin | Data export / deletion requests, retention holds | P2 |

## 3. Admin roles

| Action | Moderator | Admin | Super admin |
|--------|:---:|:---:|:---:|
| View reports and reported content | ✅ | ✅ | ✅ |
| Hide/remove content, warn user | ✅ | ✅ | ✅ |
| Suspend user | ≤ 7 days | ✅ | ✅ |
| Ban user permanently | ❌ | ✅ | ✅ |
| Edit user profile fields (abusive bio/avatar) | ✅ | ✅ | ✅ |
| Override limits, flags | ❌ | ✅ | ✅ |
| Grant staff roles | ❌ | ❌ | ✅ |
| Impersonate user (support) | ❌ | ⚠️ with consent + reason | ✅ with reason |
| Export audit log | ❌ | ❌ | ✅ |
| Delete workspace/data | ❌ | ❌ | ✅ (two-person rule recommended) |

## 4. Moderation flow

```mermaid
flowchart TD
  A["User reports content, or automated flag"] --> B["Report created: status open"]
  B --> C{"Auto-rules: repeat reporters, spam score, threshold?"}
  C -- "High-confidence spam / illegal" --> D["Auto-hide pending review"]
  C -- Normal --> E[Queue by severity + age]
  D --> E
  E --> F["Moderator opens report with context"]
  F --> G{Decision}
  G -- No violation --> H["Dismiss; notify reporter"]
  G -- Violation --> I{Severity}
  I -- Minor --> J[Warn + remove content]
  I -- Moderate --> K[Temporary suspension]
  I -- Severe --> L[Ban + escalate to admin]
  J & K & L --> M["Write moderationAction + audit log"]
  M --> N["Notify user with reason and appeal link"]
  N --> O{Appeal?}
  O -- Yes --> P["Different moderator/admin reviews"]
  P --> Q[Uphold or reverse]
```

Rules:
- The reviewer of an appeal must not be the original moderator.
- Every decision requires a reason code (`spam`, `harassment`, `malware`, `copyright`, `illegal`, `other`) plus optional note.
- Repeated violations follow an escalation ladder: warning → 24 h suspension → 7 days → ban. Store strike counts with decay (e.g. strikes expire after 12 months).

## 5. Admin flow: user suspension

```mermaid
sequenceDiagram
  actor A as Admin
  participant P as Admin panel
  participant S as Server
  participant R as Realtime
  actor U as User
  A->>P: Open user, click Suspend, choose duration + reason
  P->>S: POST /admin/users/:id/suspend (step-up auth)
  S->>S: assert can(admin.suspend)
  S->>S: set status=suspended, revoke sessions, write moderationAction + audit
  S->>R: disconnect user sockets
  S-->>U: Email with reason, duration, appeal link
  S-->>P: Success
```

## 6. Admin flow: rate limit / abuse response

1. Alert fires: an IP or user exceeds the "abuse" threshold repeatedly.
2. Admin opens `/admin/limits`, sees top offenders and endpoints.
3. Options: temporary block (Redis key with TTL), lower limit override, suspend user, or ignore (false positive).
4. Action is audited; a note explains the reason.

## 7. Audit log

```ts
// append-only; no update/delete routes; DB user for the app has no delete permission on this collection where feasible
{
  actorId, actorRole, action: 'user.suspend', targetType: 'user', targetId,
  reason: 'spam', before: { status: 'active' }, after: { status: 'suspended', until: Date },
  ip, userAgent, requestId, createdAt
}
```

Retention: at least 1 year (longer if legally required). Export as CSV/JSON by super_admin only. Never store secrets or full private message bodies in audit entries.

## 8. Admin API surface (all under `/api/admin/*`)

| Method | Route | Purpose |
|--------|-------|---------|
| GET | `/users?query=&status=` | Search users |
| POST | `/users/:id/suspend` \| `/ban` \| `/restore` \| `/force-logout` | Enforcement |
| GET | `/reports?status=&severity=` | Queue |
| POST | `/reports/:id/decision` | Decide (action + reason) |
| GET/PUT | `/flags`, `/limits`, `/settings` | Config |
| GET | `/audit` | Log |
| GET | `/integrations/health` | Webhook + connection status |
| POST | `/integrations/webhooks/:id/replay` | Replay a delivery |

All admin routes: rate limited separately, require staff role + 2FA, and log to audit.

## 9. Admin UI checklist

- Table views with filters, saved filters, keyboard navigation.
- Content preview that respects "view as reported item only" for moderators.
- Bulk actions with confirmation and reason required.
- Clear "you are in admin mode" visual (color bar) so staff don't confuse it with the normal app.
- Destructive actions require typing the target's name/ID.
