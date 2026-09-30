# Home (Dashboard)

## Purpose
A personal, fast answer to: **"What needs my attention today, and how is my organization doing?"**

## Layout (current, kept)
1. Greeting (timezone-aware) + subtitle.
2. Four stat cards: Active Projects, Open Tasks, Upcoming Meetings, Team Members. Each is a link.
3. Setup checklist (new orgs only).
4. Project Overview (left) and Today's Tasks (right).

## Stat cards
| Card | Main number | Subtitle (fix) | Click goes to |
|---|---|---|---|
| Active Projects | count active | "X total, Y archived" | `/projects?status=active` |
| Open Tasks | open assigned to me (toggle: org) | "N overdue" / "N due this week" | `/tasks?assignee=me&status=open` |
| Upcoming Meetings | next 7 days | "Next: Standup, 10:00" or "None scheduled" | meetings view |
| Team Members | active members | "N pending invites" | `/people` |

Scope toggle **Me / Organization** at the top right of the cards. Default: Me for Member, Organization for Admin.

## Setup checklist
Steps: Create first team, Invite teammates, Create project (+ optional: Connect an integration, Create a roadmap, Try the AI Assistant).
- Each step has status, a count subtitle and a CTA; completion is computed from data, not flags.
- Show "2 of 3 complete" and a progress bar. Dismissible; auto-hides 7 days after completion. Visible to Admins only.
- Step 2 must show "1 active, 8 pending" (resolves the audit finding).

## Project Overview
- Shows up to 5 projects: name, key, lead avatar, progress bar (done/total tasks), next milestone, health (On track / At risk / Off track).
- Health is computed: at risk if a milestone is due in <7 days with >30% open tasks, or overdue tasks exceed a threshold; lead can override with a status update.
- Sort: pinned, then recently active. "View all" goes to Projects.
- Empty state (present): "No projects yet" + Create Project. Add a template picker (Software, Marketing, Blank).

## Today's Tasks
- Tasks assigned to me that are due today, overdue, or flagged "Today". Grouped: Overdue, Today.
- Inline: check to complete, change priority, open in side panel. Quick add at top.
- Empty state: "No tasks assigned for today" + Create a task.
- "View all" goes to My Tasks.

## Additional widgets (P1, user-configurable)
Recent activity feed, Milestones due soon, Workload by person, Mentions and requests, Meetings today, AI daily brief ("3 things to focus on").

## Data contract
Single call `GET /v1/me/home` returns counters, checklist, projects (top 5), tasks (today), meetings (next). Cached 30s, invalidated by events over the realtime channel.

## Acceptance criteria
- All counters agree with the destination list pages.
- Renders meaningful content for a brand-new org, a mid-size org, and a 10k-task org in <1.5s.
- Every card and row is keyboard-focusable and linkable.
