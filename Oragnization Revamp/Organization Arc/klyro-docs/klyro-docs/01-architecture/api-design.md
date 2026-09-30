# API Design

## Principles
- Public REST API under `/v1`, described by OpenAPI, generated SDKs (TS first).
- The web app uses the same service layer; no hidden private features.
- Everything is org-scoped: `Authorization` identifies the org via session or API key.

## Conventions
| Topic | Rule |
|---|---|
| Resources | Plural nouns: `/v1/projects`, `/v1/tasks`, `/v1/milestones` |
| IDs | Accept UUID or human key for tasks (`KLY-12`) |
| Pagination | Cursor-based: `?limit=50&cursor=...`; response has `nextCursor` |
| Filtering | `?status=in_progress&assignee=me&project=KLY` |
| Sorting | `?sort=-updated_at` |
| Partial updates | `PATCH` with only changed fields |
| Idempotency | `Idempotency-Key` header on POSTs |
| Concurrency | `If-Match: <version>` on updates |
| Expansion | `?expand=assignee,milestone` |
| Bulk | `POST /v1/tasks:bulk` (max 100) |
| Versioning | URL major version; additive changes only within a version |

## Endpoint map
```text
GET/POST        /v1/spaces            GET/PATCH/DELETE /v1/spaces/{id}
GET/POST        /v1/projects          GET/PATCH/DELETE /v1/projects/{id}
GET/POST        /v1/tasks             GET/PATCH/DELETE /v1/tasks/{idOrKey}
POST            /v1/tasks/{id}/comments
POST            /v1/tasks/{id}/transitions
GET/POST        /v1/milestones        GET/PATCH/DELETE /v1/milestones/{id}
GET/POST        /v1/roadmaps          GET/PATCH        /v1/roadmaps/{id}/items
GET/POST        /v1/meetings
GET             /v1/people            POST /v1/invitations
GET/POST        /v1/teams
GET             /v1/search?q=
GET             /v1/me/home           (aggregated dashboard payload)
GET             /v1/me/tasks?due=today
POST            /v1/ai/ask            POST /v1/ai/actions/{id}/confirm
GET/POST        /v1/webhooks          GET/POST /v1/api-keys
GET             /v1/audit-log
```

## Error format
```json
{
  "error": {
    "code": "validation_failed",
    "message": "Project key must be 2-10 uppercase letters.",
    "fields": [{"field": "key", "issue": "invalid_format"}],
    "requestId": "req_01J..."
  }
}
```
Status codes: `400` validation, `401` unauthenticated, `403` forbidden (visible resource), `404` missing or hidden, `409` conflict/version, `422` business rule, `429` rate limited.

## Rate limiting
Token bucket per API key and per user; headers `X-RateLimit-Limit/Remaining/Reset`. Higher limits on paid plans.

## Webhooks
- Signed with HMAC (`X-Klyro-Signature`), timestamped to prevent replay.
- Retries with exponential backoff for 24h, then disabled with an alert.
- Delivery log visible in Settings > Integrations.

## Aggregated endpoints
`GET /v1/me/home` returns everything Home needs in one round trip (stat counters, checklist state, project overview, today's tasks). Avoids 6 parallel calls and keeps numbers consistent.
