# 21 — API Reference (v1 catalogue)

_Add-on. Design contract for `apps/web/app/api/v1/*`. Public API platform for third parties is V3 in the PDF; this is the internal API used by the Next.js UI, realtime service and workers._

## 1. Conventions

- Base path `/api/v1`. JSON in/out. Auth via session cookie (browser) or bearer token (future API keys).
- **Validation:** Zod schemas from `packages/types`; 422 with field errors.
- **Pagination:** cursor-based: `?limit=30&cursor=<opaque>` → `{ data: [...], nextCursor: string | null }`.
- **Errors:**

```json
{ "error": { "code": "FORBIDDEN", "message": "You don't have access", "details": {} }, "requestId": "req_abc" }
```

| HTTP | Code | Meaning |
|-----:|------|---------|
| 400/422 | `VALIDATION_ERROR` | Bad input |
| 401 | `UNAUTHENTICATED` | No/expired session |
| 403 | `FORBIDDEN` / `SUSPENDED` | Not allowed |
| 404 | `NOT_FOUND` | Missing **or hidden** |
| 409 | `CONFLICT` | Already claimed, version mismatch, duplicate |
| 402/403 | `LIMIT_REACHED` | Plan limit |
| 429 | `RATE_LIMITED` | See [14](14-rules-restrictions-rate-limiting.md) |

- **Idempotency:** `Idempotency-Key` header supported on POSTs that create resources (invites, posts, messages via `clientId`).
- **Versioning/concurrency:** `If-Match: <version>` on updates for roadmaps and documents; 409 on mismatch.
- **Rate-limit headers:** `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After` on 429.

## 2. Endpoints

### Auth and account
| Method | Route | Notes |
|--------|-------|-------|
| * | `/api/auth/*` | Auth.js handlers |
| GET/PATCH | `/me` | Profile, privacy, notification prefs |
| POST | `/me/email/verify` · `/me/password` · `/me/2fa/*` | Security settings |
| DELETE | `/me` | Start account deletion |
| POST | `/realtime-token` | Short-lived socket JWT |

### Workspaces and teams
| Method | Route |
|--------|-------|
| GET/POST | `/workspaces` |
| GET/PATCH/DELETE | `/workspaces/:id` |
| GET/PATCH/DELETE | `/workspaces/:id/members/:userId` |
| GET/POST/DELETE | `/workspaces/:id/invitations` |
| GET/POST | `/workspaces/:id/teams` · `/teams/:teamId/members` |

### Projects
| Method | Route |
|--------|-------|
| GET/POST | `/workspaces/:id/projects` |
| GET/PATCH/DELETE | `/projects/:id` |
| GET/PATCH | `/projects/:id/rules` |
| GET/PATCH/DELETE | `/projects/:id/members/:userId` |
| GET/POST/DELETE | `/projects/:id/invitations` · `POST /invitations/:token/accept` |
| GET/POST | `/projects/:id/join-requests` · `POST /:reqId/approve` · `/reject` |
| POST | `/projects/:id/archive` · `/transfer` · `/restore` |
| GET | `/projects/:id/progress` · `/activity` · `/reports/{burndown,velocity,workload,time}` |
| POST | `/projects/:id/distribute` |

### Tasks, milestones, labels
| Method | Route |
|--------|-------|
| GET/POST | `/projects/:id/tasks` (filters: status, assignee, label, milestone, due, q) |
| GET/PATCH/DELETE | `/tasks/:id` |
| POST | `/tasks/:id/move` (status + order) · `/assign` · `/claim` · `/release` |
| POST/DELETE | `/tasks/:id/dependencies` |
| GET/POST | `/tasks/:id/comments` · `/tasks/:id/subtasks` |
| GET/POST/PATCH/DELETE | `/projects/:id/milestones` · `/labels` |

### Time tracking
| Method | Route |
|--------|-------|
| POST | `/tasks/:id/timer/start` |
| POST | `/timer/stop` · `/timer/heartbeat` |
| GET | `/timer/active` |
| GET/POST/PATCH/DELETE | `/time-entries` |

### Roadmaps
| Method | Route |
|--------|-------|
| GET/POST | `/projects/:id/roadmaps` |
| GET/PATCH/DELETE | `/roadmaps/:id` |
| GET/POST/PATCH/DELETE | `/roadmaps/:id/items` (bulk PATCH supported) |
| POST | `/roadmaps/:id/import` (from milestones/tasks/JSON) |
| POST | `/roadmaps/:id/export` (server-side PDF; returns job) |
| GET | `/roadmaps/:id/export/:jobId` |
| POST/DELETE | `/roadmaps/:id/share` |
| GET | `/public/roadmaps/:shareToken` (no auth, cached) |
| GET/POST | `/roadmaps/:id/snapshots` |

### Chat
| Method | Route |
|--------|-------|
| GET/POST | `/channels` (list mine, create group/dm/project channel) |
| GET/PATCH/DELETE | `/channels/:id` |
| POST/DELETE | `/channels/:id/members` |
| GET/POST | `/channels/:id/messages` (fallback to socket) |
| PATCH/DELETE | `/messages/:id` |
| POST | `/messages/:id/reactions` |
| POST | `/channels/:id/read` |

### Meetings and video
| Method | Route |
|--------|-------|
| GET/POST | `/projects/:id/meetings` |
| GET/PATCH/DELETE | `/meetings/:id` |
| POST | `/meetings/:id/start` · `/end` · `/recording/start` · `/recording/stop` |
| POST | `/livekit-token` |
| POST | `/meetings/:id/action-items/:itemId/create-task` |
| POST | `/webhooks/livekit` |

### Social
| Method | Route |
|--------|-------|
| GET | `/users/:username` · `/users/:id/followers` · `/users/:id/following` |
| POST/DELETE | `/follows` |
| GET/POST | `/posts` · GET/PATCH/DELETE `/posts/:id` |
| POST/DELETE | `/posts/:id/reactions` |
| GET/POST | `/posts/:id/comments` |
| GET | `/feed?tab=following|top&cursor=` |
| GET | `/explore/projects` · `/explore/people` · `/explore/tags` · `/search?q=&type=` |
| POST | `/reports` |
| POST/DELETE | `/blocks` · `/mutes` |

### Bookmarks
See [18](18-bookmarks.md): `/bookmarks`, `/bookmarks/status`, `/bookmark-collections`.

### Files
| Method | Route |
|--------|-------|
| POST | `/files/presign` → upload URL |
| POST | `/files/:id/complete` |
| GET/DELETE | `/files/:id` (signed download) |

### Integrations, automations, AI, notifications
| Method | Route |
|--------|-------|
| GET/POST/DELETE | `/projects/:id/integrations` · `/integrations/:provider/connect` · `/callback` |
| GET | `/projects/:id/external-resources` |
| POST | `/webhooks/:provider` |
| GET/POST/PATCH/DELETE | `/projects/:id/automations` · POST `/:id/test` |
| POST | `/ai/chat` (streaming) · `/ai/summaries` · `/ai/tasks/suggest` |
| GET/PATCH | `/notifications` · POST `/notifications/read-all` |
| GET/PATCH | `/me/notification-preferences` |

### Admin
See [13](13-admin-panel-and-flow.md) (`/api/admin/*`).

## 3. Server Actions vs route handlers

| Use | For |
|-----|-----|
| Server Actions | Form mutations from the Next.js UI (create project, update settings) when you want progressive enhancement; call the same `packages/core` services |
| Route handlers | Anything needed by non-UI clients, webhooks, realtime service, file uploads/downloads, streaming (AI) |
| Server Components | Reads for pages (with the same policy checks) |

Never duplicate business logic: both layers call the same service functions.

## 4. Example handler (pattern)

```ts
// apps/web/app/api/v1/tasks/[id]/move/route.ts
import { z } from 'zod';
import { route } from '@/lib/route';            // wraps: rate limit, auth, error mapping, requestId

const Body = z.object({ status: z.enum(STATUSES), beforeId: z.string().optional(), afterId: z.string().optional() });

export const POST = route({ policy: 'api.write' }, async ({ ctx, params, req }) => {
  const body = Body.parse(await req.json());
  const task = await taskService.load(ctx, params.id);          // scoped query, 404 if hidden
  await assertCan(ctx, 'task.update', task);
  const updated = await taskService.move(ctx, task, body);      // rules, outbox event, activity
  return Response.json({ data: updated });
});
```

## 5. Realtime event catalogue (Socket.IO)

| Room | Event | Meaning |
|------|-------|---------|
| `user:{id}` | `notification:new`, `feed:new_items`, `unread:update` | Personal |
| `project:{id}` | `task:created|updated|moved|deleted`, `roadmap:item_updated`, `progress:update`, `member:changed`, `timer:updated` | Live project data |
| `channel:{id}` | `message:new|updated|deleted`, `typing`, `reaction` | Chat |
| `meeting:{id}` | `meeting:started|ended`, `agenda:updated`, `notes:updated`, `recording:status` | Meeting side panel (media itself goes over LiveKit) |
