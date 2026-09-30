# Events and Data Flow

This is the glue that makes every section consistent. **Sections never update each other directly; they emit events.**

## Transactional outbox
```mermaid
sequenceDiagram
  participant UI
  participant API
  participant DB as Postgres
  participant W as Outbox Worker
  participant C as Consumers
  UI->>API: PATCH /tasks/KLY-12 {status: Done}
  API->>DB: BEGIN; update task; insert outbox(task.status_changed); COMMIT
  API-->>UI: 200 (optimistic state confirmed)
  W->>DB: poll/stream outbox
  W->>C: publish event
  C->>C: search index, notifications, audit, webhooks, dashboards, AI embeddings
```
Guarantees at-least-once delivery. Consumers must be **idempotent** (dedupe by `event_id`).

## Event envelope
```json
{
  "id": "evt_01J...",
  "type": "task.status_changed",
  "orgId": "org_...",
  "actorId": "usr_...",
  "occurredAt": "2026-09-30T08:12:00Z",
  "entity": {"type": "task", "id": "tsk_...", "key": "KLY-12"},
  "data": {"from": "In Progress", "to": "Done"},
  "version": 1
}
```

## Event catalog (minimum)
| Domain | Events |
|---|---|
| Org/People | `member.invited`, `member.joined`, `member.role_changed`, `member.removed`, `team.created` |
| Spaces | `space.created`, `space.updated`, `space.archived` |
| Projects | `project.created`, `project.updated`, `project.archived`, `project.member_added` |
| Tasks | `task.created`, `task.updated`, `task.assigned`, `task.status_changed`, `task.commented`, `task.deleted` |
| Milestones | `milestone.created`, `milestone.due_changed`, `milestone.completed`, `milestone.at_risk` |
| Roadmaps | `roadmap.item_moved`, `roadmap.published` |
| Meetings | `meeting.scheduled`, `meeting.updated`, `meeting.notes_added` |
| Security | `auth.login`, `auth.failed`, `apikey.created`, `settings.security_changed` |

## Who consumes what
| Consumer | Uses events to |
|---|---|
| Search indexer | Keep tasks/projects/people searchable within seconds |
| Notification service | Decide recipients by rules (assignee, watchers, mentions), batch, deliver in-app/email/Slack |
| Audit logger | Write immutable trail |
| Webhook dispatcher | Deliver signed payloads with retries |
| Metrics aggregator | Maintain dashboard counters (open tasks, project progress, milestone health) |
| AI indexer | Re-embed changed content for retrieval |
| Realtime gateway | Push live updates to connected clients |

## Dashboard numbers: one source of truth
Stat cards (Active Projects, Open Tasks, Team Members) read from **materialized counters** (`org_stats`, `project_stats`) updated by the metrics consumer, with a nightly reconciliation job. This prevents the "9 invited vs 1 member" class of bug: each number has one definition in one place.

| Metric | Definition |
|---|---|
| Active Projects | `status = active AND archived_at IS NULL` |
| Open Tasks | tasks where status category != done, scoped to user or org |
| Team Members | memberships with `status = active` |
| Pending Invites | memberships/invitations with `status = invited` |
| Upcoming Meetings | meetings starting within next 7 days the user is invited to |

## Realtime
- SSE or WebSocket channel per org and per open resource (project board, task).
- Payload is a small event; client invalidates or patches its cache.
- Presence (who is viewing) via Redis with short TTL.
- Conflict handling: optimistic concurrency with `updated_at`/version; last write wins for scalar fields, merge for lists (labels, watchers).
