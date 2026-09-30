# Roadmaps

## Purpose
Show the plan over time across projects and teams for executives, PMs and customers. Answers: "What are we doing, in what order, by when?"

## Screens
1. **Roadmaps list** (`/roadmaps`): org-level and space-level roadmaps with owner, last updated, visibility. Create roadmap from template (Quarterly, Product, Release).
2. **Roadmap canvas**:
   - Timeline with zoom (week / month / quarter / year), today marker.
   - **Lanes** grouped by team, project, or custom theme.
   - **Items**: epics, milestones, projects, or free-form initiatives as bars; progress fill from underlying tasks.
   - Drag to move/resize (updates dates on the source entity), dependency arrows, baseline vs current.
   - Filters (team, status, label), saved views, export PNG/PDF, print layout.
3. **Item panel**: title, dates, owner, status, linked epics/milestones/projects, progress, notes.

## Data model
`roadmap_items(kind = epic | milestone | project | initiative, ref_id, start, end, lane, color)`. Linked items are **views of the source**: changing a milestone date on the roadmap changes the milestone (with permission), and vice versa. Initiatives (free-form) are roadmap-owned.

## Behaviors
- Permissions: creator/Space Admin edit; everyone with access views.
- **Sharing**: internal link, and (P1) read-only public or password-protected link for stakeholders/customers.
- Dependency warnings when a dependent item starts before its predecessor ends.
- Capacity overlay (P2): workload per team over time from estimates.
- Scenario planning (P2): clone a roadmap to model "what if".
- Status reports: auto-generated weekly roadmap summary by AI (P2).

## Connections
Consumes `milestone.*`, `project.*`, `task.*` (epics) events to stay current; emits `roadmap.item_moved` which updates sources, notifies owners and logs audit.

## Performance
Virtualized rows and time columns; 500 items render smoothly; drag feedback <16ms via local state before commit.

## Acceptance criteria
Moving a bar updates the source entity in one action, undo available (`Cmd+Z`) for 30s, and another viewer sees it live.
