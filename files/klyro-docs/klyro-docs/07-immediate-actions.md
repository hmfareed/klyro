# 07 — Immediate Actions & Definition of Success

_Source: PDF sections 18, 19_

## 18. Immediate Actions

| # | Action | What to do |
|---|--------|-----------|
| 1 | Freeze the strategic direction | Document the decision that Klyro is a project operating system/collaboration layer, not a GitHub replacement. |
| 2 | Rework the product information architecture | Make Projects the center of the sidebar and organize the product into Work, Development, Collaborate and AI. |
| 3 | Finalize the Project data model | Implement workspaces, projects, members, tasks, subtasks, dependencies, milestones, roadmap items, activities and permissions. |
| 4 | Build the Project experience first | Ship Overview, Tasks, Board, Roadmap, Timeline, Calendar, Milestones, Members and Activity. |
| 5 | Build the integration foundation | Create a provider/connector architecture, external-resource mapping and normalized event model before implementing many integrations. |
| 6 | Implement GitHub deeply | GitHub App connection, repository sync, PR/issue/commit data, webhooks, task linking and activity updates. |
| 7 | Implement Vercel deployment context | Connect deployments and previews to repositories, PRs, tasks and project activity. |
| 8 | Implement Figma + Slack | Connect design context and project notifications to establish the first end-to-end cross-tool workflow. |
| 9 | Build the automation engine | Start with PR merged → task done, PR opened → review, deployment failed → notify, and overdue task notifications. |
| 10 | Build project-aware AI | Start with project summaries, blockers, meeting summaries and task creation; enforce Klyro permissions. |
| 11 | Build universal activity | Create a reliable event/activity timeline that shows what changed across Klyro and connected services. |
| 12 | Validate with real workflows | Test the system using real software-project scenarios before expanding the integration catalog. |

## 19. Definition of Success

The first major success criterion is not the number of Git commands Klyro can execute. It is whether a software team can open Klyro and understand the complete state of a project without manually checking multiple systems.

- A task can be traced to its design, discussion, code change and deployment.
- A roadmap can be traced to the work actually being delivered.
- Project blockers are visible and actionable.
- External development and deployment systems update Klyro automatically.
- AI can explain project state using permission-aware context.
- Teams can continue using the tools they already trust.

---

## Where each action is detailed in this doc set (add-on)

| Action | Detailed in |
|--------|-------------|
| 1, 2 | [01](01-vision-and-strategy.md), [02](02-product-areas-and-navigation.md) |
| 3 | [10 Database schema](10-database-schema.md), [11 Permissions](11-auth-roles-permissions.md) |
| 4 | [12 User flows](12-user-flows.md), [19 Project settings](19-project-settings-and-management.md), [20 Roadmap](20-roadmap-builder-and-export.md) |
| 5–8 | [03 Integrations](03-integration-strategy.md) |
| 9 | [04 Automation](04-automation-engine.md) |
| 10 | [05 AI](05-ai-direction.md) |
| 11 | [10 Schema: `activityEvents`](10-database-schema.md), [08 Architecture: outbox](08-system-architecture.md) |
| 12 | [22 Testing](22-security-testing-deployment.md) |

## Suggested build order with the add-ons

```mermaid
gantt
  title Suggested build sequence (relative weeks)
  dateFormat  YYYY-MM-DD
  axisFormat  W%W
  section Foundation
  Repo, auth, workspaces, roles        :a1, 2026-10-05, 14d
  Rate limiting + audit log            :a2, after a1, 7d
  section Project core
  Projects, members, invites, tasks    :b1, after a1, 21d
  Board, roadmap builder, export       :b2, after b1, 21d
  section Collaboration
  Chat + group chats                   :c1, after b1, 21d
  Meetings (agenda/notes/actions)      :c2, after c1, 10d
  section Integrations
  Connector foundation + GitHub        :d1, after b1, 28d
  Vercel, Slack, Figma                 :d2, after d1, 21d
  Automations + AI                     :d3, after d2, 21d
  section Later
  Video calls, timers                  :e1, after c2, 21d
  Social feed, follows, bookmarks      :e2, after e1, 28d
```

Dates are placeholders; the diagram is for ordering only.
