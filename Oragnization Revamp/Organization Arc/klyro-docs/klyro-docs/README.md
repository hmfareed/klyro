# Klyro Documentation

Klyro is a Jira-class work management platform. This documentation set turns the current Organization experience (Home, Spaces, Projects, Milestones, Roadmaps, People, AI Assistant, Settings) into an enterprise-grade product specification.

## How to read this

| Order | Folder | Purpose |
|---|---|---|
| 1 | `00-overview/` | Vision, principles, and an audit of the current UI |
| 2 | `01-architecture/` | System design, domain model, permissions, events, API |
| 3 | `02-sections/` | One spec per sidebar section + the global shell |
| 4 | `03-flows/` | End-to-end journeys that cross sections |
| 5 | `04-enterprise/` | Security, scale, observability, integrations, billing |
| 6 | `05-delivery/` | Phased roadmap, testing, definition of done |

## File index

**00-overview**
- `product-vision.md` - who it is for, principles, success metrics
- `current-state-audit.md` - what the screenshot shows, gaps and bugs to fix first

**01-architecture**
- `system-architecture.md` - layers, services, tech choices, diagrams
- `domain-model.md` - entities, hierarchy, relationships, ID scheme
- `multi-tenancy-and-rbac.md` - isolation, roles, permission model
- `events-and-data-flow.md` - how sections stay in sync (outbox, events, consumers)
- `api-design.md` - REST conventions, webhooks, errors, pagination

**02-sections**
- `global-shell.md` - org switcher, search, notifications, help, theme, profile
- `home-dashboard.md`
- `spaces.md`
- `projects.md`
- `tasks-and-workflows.md` - the core unit of work (referenced by Home and Projects)
- `milestones.md`
- `roadmaps.md`
- `people.md` - members, teams, invitations
- `ai-assistant.md`
- `settings.md`

**03-flows**
- `onboarding-flow.md`
- `cross-section-flows.md` - how Spaces, Projects, Tasks, Milestones, Roadmaps, People and AI connect

**04-enterprise**
- `security-and-compliance.md`
- `scalability-and-performance.md`
- `observability-and-operations.md`
- `integrations-and-extensibility.md`
- `billing-and-plans.md`

**05-delivery**
- `roadmap-phases.md`
- `testing-and-quality.md`

## Conventions
- **P0** = must exist before any paying customer. **P1** = needed for enterprise deals. **P2** = differentiator / later.
- Specs describe *behavior and contracts*, not pixel design.
- Assumption: the front end is Next.js + TypeScript (inferred from the dev badge in the UI). Everything else in the stack is a recommendation you can swap.
