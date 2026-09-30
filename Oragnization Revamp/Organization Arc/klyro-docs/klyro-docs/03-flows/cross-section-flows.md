# Cross-Section Flows

How the sections work as one product.

## Map of dependencies
```mermaid
flowchart TD
  PEOPLE[People and Teams] -->|assignees, leads, access| SPACES
  SETTINGS -->|defaults, policies, limits| SPACES
  SETTINGS --> PEOPLE
  SPACES -->|contain, inherit access| PROJECTS
  PROJECTS -->|contain| TASKS
  TASKS -->|grouped by| MILESTONES
  MILESTONES -->|dates and progress| ROADMAPS
  PROJECTS -->|projects and epics| ROADMAPS
  TASKS --> HOME
  PROJECTS --> HOME
  MILESTONES --> HOME
  AI[AI Assistant] -.reads/proposes.-> TASKS
  AI -.-> PROJECTS
  AI -.-> ROADMAPS
  SHELL[Search, Notifications] -.index / notify.-> TASKS
```

## Flow 1: Plan a release, end to end
1. Admin creates Space **Product** (Spaces), invites members to a team (People).
2. PM creates Project **Web App** from the Software template (Projects); workflow inherited from Settings.
3. PM creates Milestone **Beta** due Nov 30 (Milestones).
4. Team adds tasks, assigns to Beta (Tasks); AI generates subtasks from an epic (AI).
5. Roadmap **Q4** shows Beta bar with live progress (Roadmaps).
6. Developer moves a task to Done: event > progress updates > roadmap fill, Home counters, Project summary, notifications to watchers.
7. Beta slips: milestone flagged At risk > notifies lead > Home overview shows red health > weekly AI digest mentions it.

## Flow 2: Meeting to action
Meeting scheduled in a project (Upcoming Meetings on Home) > notes added > AI proposes tasks from action items > user confirms > tasks appear in assignees' Today's Tasks and notifications fire.

## Flow 3: Change a date from the roadmap
Drag Beta bar on roadmap > API updates milestone > `milestone.due_changed` > task due-date suggestions, notifications to owner and watchers, audit entry, Home/Project refresh via realtime.

## Flow 4: Member leaves
Admin removes member (People) > prompt to reassign open tasks and owned projects > tasks reassigned (Tasks) > counters update (Home) > seat freed (Billing) > audit entry.

## Flow 5: Permission change propagates
Project made private > search index updates visibility > non-members lose it in Search, Home, Roadmaps, AI retrieval > notifications to removed watchers stop.

## Consistency rules
1. One definition per metric (see `events-and-data-flow.md`).
2. Shared components: CreateProjectDialog, TaskPanel, UserPicker, DatePicker, EmptyState, HealthBadge used everywhere.
3. URL state: filters and views live in the query string so every view is linkable.
4. Permission-filtered everywhere: lists, search, roadmap, AI, exports.
5. Every mutation is undoable or confirmable, and is audited.
