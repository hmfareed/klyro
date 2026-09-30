# Domain Model

## Hierarchy
```mermaid
flowchart TD
  ORG[Organization] --> TEAM[Team]
  ORG --> SPACE[Space]
  ORG --> MEM[Membership]
  SPACE --> PROJ[Project]
  PROJ --> TASK[Task]
  PROJ --> MS[Milestone]
  TASK --> SUB[Subtask]
  TASK --> CMT[Comment]
  TASK --> ATT[Attachment]
  ROAD[Roadmap] --> RI[Roadmap Item]
  RI -.links.-> MS
  RI -.links.-> PROJ
  RI -.links.-> TASK
  PROJ --> MEET[Meeting]
```

## Key definitions (resolves current ambiguity)
| Concept | Definition |
|---|---|
| **Organization** | Tenant. Owns billing, members, security policy. ("Klyro devs") |
| **Team** | A group of *people* (Engineering, Design). Used for assignment, mentions, workload. Does not contain work. |
| **Space** | A container of *work* with its own permissions and defaults (e.g. "Product", "Marketing"). Contains Projects. |
| **Project** | A bounded body of work with a key (`KLY`), workflow, members, tasks, milestones. |
| **Task** | The atomic unit of work. Types: Task, Bug, Story, Epic, Subtask (configurable). |
| **Milestone** | A dated checkpoint inside a project that groups tasks and tracks completion. |
| **Roadmap** | A time-based plan (timeline view) across projects/milestones/epics. |
| **Meeting** | A scheduled event linked to a project/space, with notes and action items that become tasks. |

## Core entities (simplified schema)
```text
organizations(id, name, slug, plan, settings, created_at)
users(id, email, name, handle, avatar_url, timezone, locale)
memberships(id, org_id, user_id, role, status[active|invited|suspended], invited_by)
invitations(id, org_id, email, role, token_hash, expires_at, status)
teams(id, org_id, name, lead_id) ; team_members(team_id, user_id)
spaces(id, org_id, key, name, visibility[public|private], default_workflow_id)
space_members(space_id, principal_type[user|team], principal_id, role)
projects(id, org_id, space_id, key, name, status, lead_id, start, due, workflow_id, archived_at)
project_members(project_id, principal_type, principal_id, role)
tasks(id, org_id, project_id, number, type, title, description, status_id, priority,
      assignee_id, reporter_id, parent_id, milestone_id, estimate, due_date,
      rank, custom_fields jsonb, created_at, updated_at, deleted_at)
workflows(id, org_id, name) ; statuses(id, workflow_id, name, category[todo|doing|done], position)
transitions(id, workflow_id, from_status_id, to_status_id, conditions jsonb)
milestones(id, org_id, project_id, name, due_date, status, description)
roadmaps(id, org_id, space_id nullable, name, visibility)
roadmap_items(id, roadmap_id, kind, ref_id, start, end, lane, color)
meetings(id, org_id, project_id, title, starts_at, ends_at, location_url, notes)
comments(id, org_id, task_id, author_id, body, created_at)
attachments(id, org_id, entity_type, entity_id, storage_key, size, mime)
labels(id, org_id, name, color) ; task_labels(task_id, label_id)
saved_views(id, org_id, owner_id, scope, filters jsonb, sort, columns)
notifications(id, org_id, user_id, type, payload, read_at)
audit_log(id, org_id, actor_id, action, entity, entity_id, diff, ip, created_at)
api_keys(id, org_id, name, hash, scopes, last_used_at)
webhooks(id, org_id, url, secret, events[], active)
```

## Identity and keys
- Internal IDs: UUIDv7 (sortable). Human keys: `KLY-123` (project key + per-project sequence number).
- Sequence numbers are allocated transactionally per project; never reused.

## Rules that must hold
- Every tenant row has `org_id`; every query is scoped by it (enforced by RLS).
- Soft delete (`deleted_at`) for tasks, projects, spaces; hard delete by retention job only.
- Task ordering uses fractional ranking (`rank`) so drag-and-drop never rewrites a whole column.
- Status has a **category** (todo/doing/done) so dashboards work even with custom workflows.
- A task belongs to exactly one project; it may link to many others (blocks, relates, duplicates).
