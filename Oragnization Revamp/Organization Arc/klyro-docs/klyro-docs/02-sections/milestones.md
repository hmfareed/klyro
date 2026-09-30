# Milestones

## Purpose
Dated checkpoints that group tasks and let teams and stakeholders track progress toward a deliverable (e.g. "Beta release", "Q4 launch").

## Screens
1. **Milestones list** (`/milestones`): all milestones across accessible projects. Columns: name, project, due date, progress bar, open/total tasks, status, owner. Group by project or by month. Views: List, Calendar, Timeline.
2. **Milestone detail**: description, owner, dates, progress, burndown, tasks grouped by status, risks/blockers, activity, linked roadmap items.
3. **Create milestone dialog**: name, project, due date, owner, description, optionally pick existing tasks.

## Lifecycle
`Upcoming > In progress > At risk > Completed` (+ `Missed`). Auto transitions:
- In progress when first task starts.
- At risk when due in <7 days with progress behind the expected curve, or a blocking task is overdue.
- Completed manually or when all tasks done (configurable, with prompt).

## Progress calculation
`progress = done / total` (count) or weighted by estimates. Show **expected vs actual** line to surface slippage early. Burndown/burnup chart (P1).

## Rules
- A task belongs to at most one milestone.
- Moving a due date records history and emits `milestone.due_changed` (notifies stakeholders and updates roadmaps).
- Completing a milestone with open tasks prompts: move to next milestone / leave / close.
- Cross-project milestones (P2): a program-level milestone that aggregates child milestones.

## Connections to other sections
- **Projects**: milestones tab; Summary shows the next milestone.
- **Roadmaps**: milestones appear as markers/bars; dragging on a roadmap updates the due date.
- **Home**: Project Overview uses milestone health; widget "Milestones due soon".
- **Notifications**: at-risk, due soon, completed.
- **AI**: "Will we hit the Beta milestone?" forecasts from velocity.

## Permissions
Project Lead and above create/edit; Contributors can assign tasks to milestones; Viewers read.
