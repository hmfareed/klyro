# Projects

## Purpose
The working unit: a scoped set of tasks, a workflow, milestones, members and views.

## Screens
1. **Projects directory** (`/projects`): table/cards with name, key, space, lead, status, progress, next milestone, health, dates. Filters: space, status, lead, health, my projects. Saved views. Bulk archive.
2. **Project workspace** (`/projects/{key}`) tabs:
   - **Summary**: health, progress, upcoming milestones, recent activity, status updates.
   - **Board**: kanban by status, drag and drop, swimlanes (assignee/priority), WIP limits.
   - **List**: dense table with inline edit, grouping, bulk actions.
   - **Timeline**: Gantt-style view of tasks and milestones.
   - **Calendar**: due dates and meetings.
   - **Milestones** (filtered view of `/milestones`).
   - **Members**, **Automation** (P1), **Settings**.
3. **Create Project dialog**: name, key, space (required), template, lead, dates, visibility. The same dialog is used from Home, checklist, Projects and Spaces.

## Templates
Software (Backlog > In Progress > In Review > Done), Marketing campaign, Client delivery, Bug tracking, Blank. Templates create workflow, task types, sample milestones; users can save their own (P1).

## Project lifecycle
`Planned > Active > On hold > Completed > Archived`. Status changes emit events and update counters. Archive hides from default lists and freezes edits; restore is one click.

## Health and status updates
- Computed signals (overdue ratio, milestone slippage, velocity trend) + manual override: On track / At risk / Off track with a short note.
- Weekly prompt to the lead; updates feed the Home overview and roadmaps.

## Settings
General (name, key, lead, dates), Access, Workflow and statuses, Task types, Custom fields, Labels, Notifications defaults, Integrations (repos), Danger zone (archive, delete).

## Behaviors and rules
- Project key is immutable after first task exists (or supports alias redirects).
- Progress = done tasks / total (or story-point weighted; configurable).
- Deleting a project soft-deletes tasks; retention 30 days.
- Import: CSV and Jira import (P1) mapping statuses, users, types, and preserving keys via aliases.

## Permissions
Lead edits project settings; Contributors work tasks; Viewers read. Space-level grants inherit.

## Performance targets
Board with 2,000 tasks renders <1s using virtualization and server-side column pagination.
