# 08 — System Architecture (Next.js + MongoDB)

_Add-on. Builds on PDF section 13 (Architecture Decisions), adapted for MongoDB._

## 1. Stack

| Layer | PDF decision | This doc (Next.js + MongoDB) |
|-------|--------------|------------------------------|
| Frontend | Next.js + TypeScript + Tailwind + shadcn/ui | Same. App Router, React Server Components where useful |
| Backend | Node.js + TypeScript, modular application services | Next.js route handlers/server actions for request-response; separate Node services for realtime and workers |
| Database | PostgreSQL | **MongoDB (Atlas)** with Mongoose + Zod |
| Cache / queues | Redis + BullMQ initially | Same |
| Storage | S3-compatible / Cloudflare R2 | Same (presigned uploads). Cloudinary is fine for avatars/images |
| Realtime | WebSockets / Socket.IO | Socket.IO in its own service (Next.js on Vercel cannot hold WebSockets) |
| Search | PostgreSQL initially; OpenSearch later | **MongoDB Atlas Search** initially; OpenSearch later if needed |
| Video | — (new) | LiveKit (see [16](16-video-calls-and-meetings.md)) |
| Monorepo | apps + packages + integrations + infrastructure | Same (pnpm workspaces + Turborepo) |

## 2. High-level diagram

```mermaid
flowchart TB
  subgraph Client
    B[Browser: Next.js UI]
  end
  subgraph Web["apps/web (Next.js, Vercel or Node)"]
    RSC[Server Components + Server Actions]
    API["Route handlers /api/v1/*"]
    WH["Webhook gateway /api/webhooks/*"]
    TOK["Token endpoints: realtime JWT, LiveKit token"]
  end
  subgraph RT["apps/realtime (Node + Socket.IO)"]
    WS[Chat, presence, notifications, live board updates]
  end
  subgraph WK["apps/worker (Node + BullMQ)"]
    J1[Webhook processing]
    J2[Automations]
    J3[Notifications + email]
    J4[AI jobs]
    J5[Feed fan-out, counters]
    J6[Cron: reconcile, overdue, cleanup]
  end
  subgraph Data
    M[(MongoDB Atlas)]
    R[(Redis)]
    S[(R2 / S3)]
  end
  LK[LiveKit SFU]
  EXT["GitHub / Vercel / Figma / Slack"]

  B --> RSC
  B --> API
  B <--> WS
  B <--> LK
  EXT --> WH
  RSC --> M
  API --> M
  API --> R
  WH --> R
  WK --> M
  WK --> R
  RT --> R
  RT --> M
  API --> S
  TOK --> LK
```

**Why three deployables?** Route handlers are short-lived and serverless-friendly. WebSocket connections and BullMQ workers are long-lived processes. Keeping them in separate apps lets you deploy the web app to Vercel and the other two to Railway, Render, Fly.io or a VPS.

## 3. Monorepo layout

```
klyro/
├─ apps/
│  ├─ web/                      # Next.js
│  │  ├─ app/
│  │  │  ├─ (marketing)/        # landing, pricing, public profile pages
│  │  │  ├─ (auth)/             # sign-in, sign-up, verify, reset
│  │  │  ├─ (app)/w/[workspaceSlug]/...   # authenticated workspace UI
│  │  │  ├─ (public)/explore, u/[username], p/[projectSlug]
│  │  │  ├─ admin/              # admin panel (separate layout + guard)
│  │  │  └─ api/{v1,webhooks,auth,realtime-token,livekit-token}
│  │  ├─ components/ · hooks/ · lib/
│  ├─ realtime/                 # Socket.IO server
│  └─ worker/                   # BullMQ processors + cron
├─ packages/
│  ├─ db/                       # Mongoose models, indexes, migrations
│  ├─ core/                     # domain services, policies, events
│  ├─ integrations/             # github/, vercel/, figma/, slack/ connectors
│  ├─ types/                    # Zod schemas shared by API + UI
│  ├─ ui/                       # shadcn/ui based design system
│  └─ config/                   # eslint, tsconfig, tailwind preset
├─ infrastructure/              # docker-compose, IaC, CI
└─ docs/                        # these files
```

## 4. Request lifecycle (layers)

```mermaid
flowchart LR
  A[Route handler] --> B["1. Rate limit"] --> C["2. Authenticate"] --> D["3. Validate with Zod"]
  D --> E["4. Authorize: policy check"] --> F[5. Service function]
  F --> G["6. Repository / Mongoose"] --> H[(MongoDB)]
  F --> I["7. Emit domain event via outbox"]
```

Rules:
- Route handlers stay thin. Business logic lives in `packages/core` so the worker and realtime service can reuse it.
- Every service function takes an explicit `ctx = { userId, workspaceId, projectId?, role }`. No hidden globals.
- Every query on tenant data includes `workspaceId` (and `projectId` where relevant). A `scopedFind(ctx, Model, filter)` helper enforces this so a missing filter is a compile-time/runtime failure, not a data leak.

## 5. Modeling the project graph in MongoDB

The PDF's central idea is the project graph (Roadmap → Milestone → Task → PR → Deployment → Release). MongoDB has no joins, so:

| Relationship | Approach |
|--------------|----------|
| Project → members | Separate `projectMembers` collection (queried both ways) |
| Milestone → tasks | `task.milestoneId` reference; milestone progress is a denormalized counter updated by events |
| Task → subtasks | `task.parentId` reference (subtasks are tasks); `task.subtaskCounts` denormalized |
| Task → dependencies | `task.blockedBy: ObjectId[]` and `task.blocks: ObjectId[]`; use `$graphLookup` for chain analysis / cycle checks |
| Task → PR / deployment / design | `externalResources.links[]` (see [03](03-integration-strategy.md)), plus `task.linkedResourceIds` for fast display |
| Small, always-read-together data | Embed (checklists, label refs, reactions summary, roadmap item icon/style) |
| Unbounded lists (comments, messages, activity) | Separate collections, cursor-paginated |

**Denormalization is deliberate.** Counters (`taskCount`, `doneCount`, `commentCount`, `followerCount`) are updated by the same code path that changes the source data, and a nightly job recomputes them to fix drift.

**Transactions:** MongoDB multi-document transactions require a replica set (Atlas has this by default; local Docker needs it too, see [09](09-setup-and-environment.md)). Use them only where atomicity matters (accept invite + create member + bump seat count). Prefer single-document atomic updates elsewhere.

## 6. Domain events and the outbox pattern

Problem: after "task moved to Done" you must update activity, notifications, realtime clients, automations and AI context. Doing all that inline is slow and fragile.

Solution: **transactional outbox.**

```ts
await session.withTransaction(async () => {
  await Task.updateOne({ _id }, { $set: { status: 'done' } }, { session });
  await ActivityEvent.create([{ /* who, what, entity */ }], { session });
  await Outbox.create([{ type: 'TASK_STATUS_CHANGED', payload, status: 'pending' }], { session });
});
```

A worker polls `outbox` (or uses a change stream) and publishes to BullMQ: `activity`, `notify`, `automations`, `realtime`, `ai-context`. On success it marks the row `done`. This guarantees no "DB updated but event lost" gaps.

## 7. Realtime

- Clients connect to `apps/realtime` with a **short-lived JWT** minted by `/api/realtime-token` (60–120 s, reconnect fetches a new one).
- Rooms: `user:{id}`, `workspace:{id}`, `project:{id}`, `channel:{id}`, `meeting:{id}`.
- Join is authorized server-side by calling the same policy functions as REST.
- Redis adapter (`@socket.io/redis-adapter`) so multiple realtime instances share rooms.
- Workers publish events to Redis; the realtime service emits to the right rooms. The web app never talks to sockets directly.
- Details for chat in [15](15-chat-and-group-chats.md); live board/task updates use the same channel with `project:{id}` events.

## 8. Caching

| What | Where | TTL | Invalidation |
|------|-------|-----|--------------|
| Resolved permissions per (user, project) | Redis | 60 s | On member/role change |
| Rate limit counters | Redis | window | Auto-expire |
| Home feed pages | Redis | 30–60 s | On new post from followed source (optional) |
| Unread counters | Redis hash | none | On read/new message |
| Presence | Redis | 30–60 s heartbeats | Auto-expire |
| Public profile / public project pages | Next.js ISR / `revalidateTag` | 60 s | On edit |

## 9. Search

- MVP: MongoDB text indexes for simple search; **Atlas Search** for relevance ranking, autocomplete, and filters over tasks, projects, users, posts.
- Scope every search by what the caller may see (workspace/project membership or `visibility: 'public'`).
- If you self-host MongoDB (not Atlas), Atlas Search is unavailable; use text indexes first, then Meilisearch/OpenSearch later (the PDF already leaves the OpenSearch door open).

## 10. Multi-tenancy

- Tenant = **workspace**. All project data carries `workspaceId`.
- Public content (public projects, posts, profiles) is still owned by a workspace/user but has `visibility: 'public'` and is readable without membership.
- Cross-workspace features (following, bookmarks, feed) key off `userId`, not `workspaceId`.

## 11. MongoDB vs the PDF's PostgreSQL: what changes for you

| Topic | Effect |
|-------|--------|
| Joins | Replace with references + denormalized display fields + `$lookup` for admin/reporting only |
| Integrity | No foreign keys: enforce in services; add nightly integrity jobs |
| Migrations | Use a migration runner (`migrate-mongo`) even though schemas are flexible; versioned index changes especially |
| Analytics (PDF V2) | Use aggregation pipelines; consider a separate read replica / analytics node when it grows |
| Prisma | Prisma supports MongoDB but with limitations; **Mongoose is recommended** here for indexes, discriminators and `$graphLookup` ergonomics |
