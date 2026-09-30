# Onboarding Flow

Goal: new org reaches "first project with tasks, teammates invited" in under 10 minutes; first project in under 3.

## Steps
```mermaid
flowchart LR
  A[Sign up] --> B[Verify email]
  B --> C[Create organization]
  C --> D[Role and use-case question]
  D --> E[Home with setup checklist]
  E --> F[Create first team]
  F --> G[Invite teammates]
  G --> H[Create project from template]
  H --> I[Add first tasks - manual, import or AI]
  I --> J[Activated]
```

## Checklist logic (Home)
| Step | Complete when | CTA | Subtitle example |
|---|---|---|---|
| Create first team | teams >= 1 | Create | "3 created" |
| Invite teammates | invitations sent >= 1 | Invite | "1 active, 8 pending" |
| Create project | projects >= 1 | Create | "None yet" |
| (P1) Add tasks | tasks >= 5 | Add | |
| (P1) Try AI | AI action run >= 1 | Try | |

Completion is derived from data, so it cannot drift. When all done: celebration state, hides after 7 days.

## Empty states policy
Every empty state has: what this is, why it matters, one primary action, optional template/import. Examples already present on Home (No projects yet, No tasks assigned for today, No spaces yet) follow this.

## Templates and sample data
Offer "Start with sample project" that can be deleted in one click. Reduces blank-page friction.

## Import
Jira, Trello, Asana, CSV importers with field mapping preview and dry-run; keep original keys as aliases.

## Lifecycle messaging
Day 0 welcome, Day 1 "invite your team", Day 3 "create your first milestone", Day 7 "try AI summary". Stop when the step is done.

## Metrics
Funnel conversion per step, time to first project, invite acceptance rate, 7-day retention.
