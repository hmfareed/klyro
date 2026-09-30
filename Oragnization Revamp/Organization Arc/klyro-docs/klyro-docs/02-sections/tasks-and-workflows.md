# Tasks and Workflows

Tasks appear on Home (Open Tasks, Today's Tasks) but have no dedicated entry today. This is the core of a Jira-class product, so it gets a first-class home.

## My Tasks (`/tasks`) - add to sidebar
Tabs: Assigned to me, Created by me, Watching, Recently viewed. Grouping: due date, project, priority. Filters and saved views. Bulk edit. Quick add (`C` anywhere).

## Task detail (side panel + full page `/tasks/KLY-12`)
- Title, description (rich text, markdown shortcuts, mentions, code blocks), attachments.
- Fields: status, assignee, reporter, priority, type, project, milestone, labels, due date, start date, estimate, story points, parent/epic, custom fields.
- Subtasks checklist, linked tasks (blocks/blocked by/relates/duplicates), watchers.
- Activity: comments and history interleaved, filter to comments only.
- Actions: clone, move project, convert type, delete, copy link, create branch (integration).
- Autosave with optimistic updates; conflicts show inline diff.

## Workflows
- A workflow is a graph of **statuses** (each with a category: To do / In progress / Done) and **transitions**.
- Transition options: required fields (e.g. resolution), allowed roles, validators, post-actions (assign, notify).
- Default: To Do > In Progress > In Review > Done. Workflows are reusable across projects in an org.
- Changing a workflow with existing tasks requires mapping removed statuses.

## Task types and priorities
Task, Bug, Story, Epic, Subtask + custom. Priorities: Urgent, High, Medium, Low (configurable, with icons).

## Views
List, Board, Timeline, Calendar, plus saved filters using a query language (`assignee = me AND status != Done AND due < 7d`). Filter builder UI and text query for power users.

## Automation (P1)
Trigger > condition > action. Examples: when PR merged move to Done; when due date passes add label Overdue; when status = Blocked notify lead. Run history and error log per rule.

## Recurring tasks (P2) and Time tracking (P2)
Recurrence rules; time logs and estimates vs actual.

## Quick capture
Natural language: "Fix login bug tomorrow p1 @sara #KLY" parsed into fields (AI-assisted, editable before saving).

## Rules
- Key generation `KLY-n` transactional per project.
- Ranking via fractional index.
- Soft delete + restore for 30 days.
- Every change writes history (`task_history`) and emits an event.

## Acceptance criteria
Create task in <2 clicks/1 shortcut, edit any field inline, drag between statuses without reload, changes from another user appear within 1s.
