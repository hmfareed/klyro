# Current State Audit (from the Home screenshot)

## What exists
- Org switcher ("Klyro devs"), sidebar: Home, Spaces, Projects, Milestones, Roadmaps, People, AI Assistant, Settings, plus a "Your Spaces" list.
- Top bar: global search (`Cmd+K`), help, notifications, theme toggle, settings, avatar.
- Home: greeting, 4 stat cards (Active Projects, Open Tasks, Upcoming Meetings, Team Members), Setup checklist, Project Overview, Today's Tasks.
- Footer user card with name and handle.

## Inconsistencies to fix first (P0)
| # | Observation | Why it matters | Fix |
|---|---|---|---|
| 1 | Checklist says "9 members" invited, but Team Members card says **1** | Two sources of truth disagree. Likely pending invites vs active members | Show "1 active, 8 pending" in both places, from one query |
| 2 | Open Tasks card subtitle says "0 completed" | "Open" and "completed" contradict | Subtitle should be e.g. "0 overdue" or "0 due this week" |
| 3 | Active Projects subtitle "0 total" | Ambiguous | "0 of 0 projects active" |
| 4 | Checklist has no progress summary | Users can't see how far along they are | Add "2 of 3 complete" and auto-dismiss when done |
| 5 | Sidebar avatar overlaps the user's name | Layout bug (may just be the dev-tools badge in dev mode) | Verify in a production build; give the avatar a fixed width |
| 6 | "Upcoming Meetings" exists but no Meetings item in sidebar | Orphan feature with no home | Decide: fold into Projects/People or add a Calendar section |
| 7 | "Open Tasks" and "Today's Tasks" exist but no Tasks entry | Tasks are the core object with no top-level view | Add "My Tasks" (see `tasks-and-workflows.md`) |
| 8 | Several entry points for "create project" | Fine as shortcuts, but must open the same flow | Single `CreateProjectDialog` component |
| 9 | "Good morning" greeting is static | Wrong at night | Use the user's timezone |
| 10 | Stat cards show bare 0s with no guidance | Looks broken rather than new | Swap to empty-state copy until data exists |

## Structural gaps
- No visible distinction between Teams and Spaces. Defined in `domain-model.md`.
- Unclear scope of Home (org-wide vs personal). Decision: personal by default with an org-wide toggle.
- No billing, audit, security or API areas surfaced (expected inside Settings).
- No loading, error or permission-denied states shown.
