# 04 — Automation Engine

_Source: PDF section 11. Implementation is an add-on._

## 11. Rule model

**WHEN** [event] **IF** [condition] **THEN** [action]

| Rule | Meaning |
|------|---------|
| PR opened → move linked task to **In Review** | |
| PR merged → mark linked task **Done** | |
| Deployment failed → notify project owner/team | |
| Task overdue → notify assignee | |
| Meeting ended → generate summary and action-item suggestions | |
| Milestone completed → update project progress | |

## Implementation (add-on)

### Data model

```ts
// collection: automationRules
{
  workspaceId, projectId,
  name: 'PR merged -> Done',
  enabled: true,
  trigger: { event: 'DEVELOPMENT_CHANGE_REQUEST_MERGED' },
  conditions: [
    { field: 'linkedTask.status', op: 'neq', value: 'done' },
    { field: 'pr.baseBranch', op: 'in', value: ['main', 'develop'] }
  ],
  actions: [
    { type: 'task.update', params: { status: 'done' } },
    { type: 'notify', params: { to: 'assignee', template: 'task_done_via_pr' } }
  ],
  createdBy, createdAt, updatedAt
}

// collection: automationRuns (TTL 30-90 days)
{ ruleId, eventId, status: 'success|skipped|failed', reason, startedAt, finishedAt, actionResults: [] }
```

### Execution flow

```mermaid
sequenceDiagram
  participant P as Provider webhook
  participant G as Gateway
  participant Q as BullMQ
  participant W as Worker
  participant DB as MongoDB
  P->>G: event
  G->>Q: enqueue delivery
  Q->>W: process
  W->>DB: normalize + store KlyroEvent
  W->>DB: find enabled rules for (project, event)
  loop each rule
    W->>W: evaluate conditions
    W->>DB: run actions, write automationRun
  end
  W->>Q: enqueue notifications + realtime fan-out
```

### Guardrails

- **Loop protection:** every event carries `causedBy` / `depth`; drop events with depth > 3 (task update triggering the rule that updates the task).
- **Rate cap:** max N automation runs per project per minute (see [14](14-rules-restrictions-rate-limiting.md)).
- **Dry run:** "test rule" button that evaluates against a past event without side effects.
- **Permissions:** actions run as a "Klyro Automation" actor, limited to what the rule creator was allowed to configure. Actor is recorded in the activity log.
- **Plan gating:** the four starter automations (PR merged → Done, PR opened → In Review, deployment failed → notify, overdue → notify) ship for all plans; custom rules are P2 ("Advanced automation" is in V2 in the PDF).

### Overdue tasks

Do not poll the whole collection. Use a scheduled job that queries `{ dueDate: { $lt: now }, status: { $ne: 'done' }, overdueNotifiedAt: null }` with an index on `(dueDate, status)`, then stamps `overdueNotifiedAt`.
