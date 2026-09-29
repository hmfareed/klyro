# Klyro — Product & Engineering Docs

**Stack:** Next.js (App Router) · TypeScript · MongoDB · Redis + BullMQ · Socket.IO · LiveKit · Tailwind + shadcn/ui

The product-decisions PDF is split into one file per section (01–08 carry its content), and the add-on specs you asked for (setup, architecture, flows, admin, rules, rate limiting, video calls, group chats, following, feed, bookmarks, project settings, roadmap diagrams) are in 08–20. Files 21–22 are extra reference material (see the scope note below).

---

## Index

| # | File | Source | Covers |
|---|------|--------|--------|
| 01 | [01-vision-and-strategy.md](01-vision-and-strategy.md) | PDF §1, 2, 7, 19, 20 | Strategic decision, north star, golden workflow, definition of success |
| 02 | [02-product-areas-and-navigation.md](02-product-areas-and-navigation.md) | PDF §3, 4, 5 | Product areas, sidebar navigation, project structure |
| 03 | [03-integration-strategy.md](03-integration-strategy.md) | PDF §6, 8, 9, 10 | Integration-first strategy, connectors, webhooks, GitHub, Vercel |
| 04 | [04-automation-engine.md](04-automation-engine.md) | PDF §11 | WHEN / IF / THEN automation engine |
| 05 | [05-ai-direction.md](05-ai-direction.md) | PDF §12 | Project-aware, permission-aware AI |
| 06 | [06-mvp-and-scope.md](06-mvp-and-scope.md) | PDF §14–17 | MVP, Version 2, Version 3, explicitly postponed |
| 07 | [07-immediate-actions.md](07-immediate-actions.md) | PDF §18, 19 | The 12 immediate actions, definition of success |
| 08 | [08-system-architecture.md](08-system-architecture.md) | PDF §13 + add-on | Stack (adapted to MongoDB) and system architecture |
| 09 | [09-setup-and-environment.md](09-setup-and-environment.md) | Add-on | Prerequisites, local infra, env vars, scripts |
| 10 | [10-database-schema.md](10-database-schema.md) | Add-on | MongoDB collections, fields, indexes |
| 11 | [11-auth-roles-permissions.md](11-auth-roles-permissions.md) | Add-on | Authentication, role layers, policy engine |
| 12 | [12-user-flows.md](12-user-flows.md) | Add-on | End-to-end user flows |
| 13 | [13-admin-panel-and-flow.md](13-admin-panel-and-flow.md) | Add-on | Admin panel modules and admin flows |
| 14 | [14-rules-restrictions-rate-limiting.md](14-rules-restrictions-rate-limiting.md) | Add-on | Rules, restrictions, rate limiting |
| 15 | [15-chat-and-group-chats.md](15-chat-and-group-chats.md) | Add-on | Channels, DMs, group chats, realtime |
| 16 | [16-video-calls-and-meetings.md](16-video-calls-and-meetings.md) | Add-on | Meetings and video calls (LiveKit) |
| 17 | [17-social-following-and-home-feed.md](17-social-following-and-home-feed.md) | Add-on | Following devs, posts, home feed architecture |
| 18 | [18-bookmarks.md](18-bookmarks.md) | Add-on | Bookmarking public projects and posts |
| 19 | [19-project-settings-and-management.md](19-project-settings-and-management.md) | Add-on | Invites, rules, task distribution, timers, progress |
| 20 | [20-roadmap-builder-and-export.md](20-roadmap-builder-and-export.md) | Add-on | Roadmap creation, diagrams, icons, download/export |
| 21 | [21-api-reference.md](21-api-reference.md) | Add-on (extra) | v1 API catalogue and realtime events |
| 22 | [22-security-testing-deployment.md](22-security-testing-deployment.md) | Add-on (extra) | Security, testing, deployment, observability |
| 23 | [23-organization-team-workspace-flow.md](23-organization-team-workspace-flow.md) | Add-on | Organization/Team/Project hierarchy: org switcher, creating orgs and teams, inviting members, assigning to teams |

## Terminology: "Workspace" vs "Organization"

Files 08, 10, 11, 13, 19 and 21 were written using **"Workspace"** as the name of the top-level tenant. File 23 documents the actual UI, which calls that same tenant **"Organization"** and introduces **Team** as a new layer in between Organization and Project. File 23 explains the mapping and flags exactly which fields/routes/collections would need renaming (`workspaceId` → `organizationId`, `/w/[workspaceSlug]` → `/o/[orgSlug]`, etc.) if you want the rest of the set brought in line — it's a mechanical rename, not a redesign.

## What changes from the PDF

The PDF specified PostgreSQL. These docs use **MongoDB** (Atlas) because you are building on Next.js + MongoDB; search moves from PostgreSQL to Atlas Search initially. Section 11 of [08](08-system-architecture.md) explains what that changes in practice. Every other line of the PDF's architecture table is kept.

## Defaults chosen so work isn't blocked

| Decision | Default | Doc |
|----------|---------|-----|
| Auth library | Auth.js with MongoDB adapter (alternatives listed) | [11](11-auth-roles-permissions.md) |
| Video provider | LiveKit | [16](16-video-calls-and-meetings.md) |
| Realtime | Socket.IO in its own service, since Next.js on Vercel can't hold WebSockets | [08](08-system-architecture.md) |

## Scope note

Files 21 and 22, and the plan-tier table (Free / Pro / Team) in [14](14-rules-restrictions-rate-limiting.md), go beyond the list of topics requested. They can be dropped without affecting 01–20.
