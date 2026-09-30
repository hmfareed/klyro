# Product Vision

## What Klyro is
A single workspace where an organization plans work (Roadmaps, Milestones), organizes it (Spaces, Projects), executes it (Tasks), and coordinates people (Teams, Meetings) with AI assistance throughout.

## Who it is for
| Persona | Needs |
|---|---|
| Org Owner / Admin | Control, security, billing, visibility across everything |
| Team Lead / PM | Plan projects, track milestones, see workload, report upward |
| Contributor | Fast task capture, clear "what do I do today", low friction |
| Executive / Stakeholder | Read-only roadmap and health views, no noise |
| Guest / Client | Scoped access to one project |

## Product principles
1. **One hierarchy, everywhere.** Organization > Spaces > Projects > Tasks. Every screen respects it.
2. **Empty states teach.** A new org should reach its first project in under 3 minutes.
3. **Fast is a feature.** Interactions feel instant (optimistic updates, keyboard first, `Cmd+K` for everything).
4. **Permissions are invisible until they matter.** Users never see what they can't access, and never hit dead ends.
5. **Everything is an event.** Actions emit events so search, notifications, audit, AI and integrations stay consistent.
6. **Configurable, not custom.** Workflows, fields and views are data, not code.
7. **AI assists, humans decide.** AI proposes; users confirm anything that mutates data.

## Differentiation vs Jira
- Simpler mental model and setup (Jira's configuration sprawl is its main complaint).
- AI-native: summarize, triage, plan, generate tasks from meetings.
- Roadmaps and milestones as first-class, not add-ons.
- Modern performance and UX.

## Success metrics
| Area | Metric | Target |
|---|---|---|
| Activation | Org creates first project within 24h | >70% |
| Engagement | Weekly active members / total members | >60% |
| Speed | p95 page load (app shell) | <1.5s |
| Speed | p95 task update round trip | <300ms |
| Reliability | Uptime | 99.9% (99.95% enterprise) |
| AI | Weekly AI actions accepted / proposed | >40% |
