# 02 — Product Areas, Navigation & Project Structure

_Source: PDF sections 3, 4, 5. Status: finalized._

## 3. Core product areas

| Area | Finalized scope | Detailed in |
|------|-----------------|-------------|
| Projects | Central container for project planning, execution, collaboration and integrations | [19](19-project-settings-and-management.md) |
| Tasks | Assignments, subtasks, priorities, dependencies, dates, labels, comments and external links | [10](10-database-schema.md), [19](19-project-settings-and-management.md) |
| Roadmaps | Visual milestones, feature planning, dependencies and delivery windows | [20](20-roadmap-builder-and-export.md) |
| Board / Timeline / Calendar | Multiple views over the same project/task data | [10](10-database-schema.md) |
| Teams | Workspace and project membership, roles and permissions | [11](11-auth-roles-permissions.md) |
| Meetings | Agendas, notes, decisions, action items and task creation | [16](16-video-calls-and-meetings.md) |
| Chat | Workspace/project/team communication with contextual links | [15](15-chat-and-group-chats.md) |
| Drive / Files | Project documents, attachments, folders and links | [08](08-system-architecture.md), [10](10-database-schema.md) |
| Development | Connected repositories, PRs, issues and development activity | [03](03-integration-strategy.md) |
| Deployments | Connected deployment status and release context | [03](03-integration-strategy.md) |
| AI Assistant | Permission-aware project intelligence, summaries, planning and cross-tool answers | [05](05-ai-direction.md) |

## 4. Finalized navigation

- Home
- **WORK** — Projects, Tasks, Roadmaps, Calendar
- **DEVELOPMENT** — Repositories, Pull Requests, Issues, Deployments
- **COLLABORATE** — Teams, Chat, Meetings, Drive
- **AI** — AI Assistant
- Recent Projects / Repositories
- Help and Workspace Settings

## 5. Project structure

```
Overview → Plan → Build → Collaborate → Activity → Settings
```

| Section | Contains |
|---------|----------|
| Plan | Tasks, Board, Roadmap, Timeline, Milestones, Calendar |
| Build | Repositories, Pull Requests, Issues, Deployments |
| Collaborate | Team, Chat, Meetings, Files |
| Activity | Unified project activity and notifications |
| Settings | Members, permissions, rules, automations and integrations |

The user journeys through these sections are in [12](12-user-flows.md).
