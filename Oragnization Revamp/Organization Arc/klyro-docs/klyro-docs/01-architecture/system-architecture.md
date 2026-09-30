# System Architecture

## Approach
Start as a **modular monolith** (one deployable, strict module boundaries), extract services only when a module has different scaling or ownership needs (search, notifications, AI are the first candidates).

## Layers
```mermaid
flowchart TB
  subgraph Client
    WEB[Next.js App - React, TypeScript]
    MOB[Mobile / PWA later]
  end
  subgraph Edge
    CDN[CDN + WAF]
    GW[API Gateway / BFF]
  end
  subgraph Core[Core Application - modular monolith]
    AUTH[Identity and Auth]
    ORG[Org, People, Teams]
    WORK[Spaces, Projects, Tasks]
    PLAN[Milestones, Roadmaps]
    COLLAB[Comments, Meetings, Files]
    NOTIF[Notifications]
    AIM[AI Orchestrator]
    ADMIN[Settings, Billing, Audit]
  end
  subgraph Async
    OUTBOX[(Outbox table)]
    BUS[Queue / Event Bus]
    WORKERS[Workers]
  end
  subgraph Data
    PG[(PostgreSQL + RLS)]
    REDIS[(Redis cache, presence, rate limits)]
    SEARCH[(Search index)]
    OBJ[(Object storage)]
    VEC[(pgvector embeddings)]
  end
  WEB --> CDN --> GW --> Core
  Core --> PG
  Core --> REDIS
  Core --> OBJ
  Core --> OUTBOX --> BUS --> WORKERS
  WORKERS --> SEARCH
  WORKERS --> VEC
  WORKERS --> NOTIF
  AIM --> VEC
```

## Recommended stack
| Concern | Choice | Notes |
|---|---|---|
| Front end | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | Matches current UI |
| State/data | TanStack Query + optimistic mutations; SSE/WebSocket for live updates | |
| API | REST `/v1` + OpenAPI; tRPC acceptable internally | Public API must be REST |
| Database | PostgreSQL with Row-Level Security | Tenant isolation by `org_id` |
| ORM | Prisma or Drizzle | Migrations in CI |
| Cache / realtime | Redis | Sessions, rate limits, presence |
| Queue | BullMQ (start) then SQS/Kafka at scale | Behind an interface |
| Search | Postgres FTS first, OpenSearch when needed | Indexed via events |
| Files | S3-compatible + virus scanning | Signed URLs |
| AI | Provider-agnostic gateway + pgvector | Claude or others behind one interface |
| Auth | OIDC/OAuth, passkeys, SAML/SCIM (enterprise) | Use a proven provider or library |
| Infra | Containers, IaC (Terraform), managed Postgres | Multi-AZ |

## Module boundaries (rules)
1. A module owns its tables. Other modules call its **service interface**, never its tables.
2. Cross-module side effects happen through **domain events**, not direct calls.
3. Every request carries a `RequestContext { orgId, userId, roles, requestId }`.
4. Authorization is checked in the service layer, never only in the UI.

## Request lifecycle
1. Edge: TLS, WAF, rate limit.
2. Gateway: authenticate (session/JWT/API key), resolve org, build `RequestContext`.
3. Service: authorize (RBAC + resource scope), validate input (Zod), run transaction.
4. In the same transaction: write data + write an outbox event.
5. Respond. Workers deliver the event to search, notifications, audit, webhooks, AI.

## Environments
`local` > `preview (per PR)` > `staging` > `production`, with separate databases, secrets and feature-flag sets. Data residency regions (US/EU) are a P1 concern: one deployment per region, tenant pinned at creation.
