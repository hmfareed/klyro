# 06 — MVP Scope, Versions & Postponed Items

_Source: PDF sections 14–17, plus phase tags for the add-ons._

## 14. MVP Scope

The first serious Klyro release should focus on the following **and nothing beyond what is necessary to make the workflow excellent.**

### Core
Authentication · Workspaces · Teams · Projects · Project members · Tasks · Subtasks · Assignments · Labels · Priorities · Dependencies · Board · Roadmap · Timeline · Calendar · Milestones · Activity · Notifications

### Collaboration
Comments · Mentions · Chat · Meetings · Files

### Integrations
GitHub · Vercel · Figma · Slack

### AI
Project assistant · Project summaries · Task generation · Meeting summaries

## 15. Version 2

- GitLab and Bitbucket
- Linear and Jira
- Microsoft Teams, Google Drive and Notion
- Netlify and Cloudflare
- Advanced automation
- Universal search
- AI project graph
- Release management
- Analytics
- VS Code extension

## 16. Version 3

- AWS, Azure and Google Cloud
- Railway and Render
- CI integrations
- Advanced AI agents
- CLI
- Mobile applications
- Enterprise SSO / SAML
- SCIM
- Advanced audit and security controls
- Integration marketplace
- Public API platform

## 17. Explicitly Postponed

- Klyro-hosted Git infrastructure
- SSH Git server
- Git LFS
- Custom Git protocol implementation
- Full GitHub-style code hosting
- Full GitHub-style PR system
- Custom CI runner infrastructure
- Custom deployment/cloud hosting
- Attempting to replace Slack, Figma, Jira or GitHub

---

## Add-on phasing (new)

These items are not in the original PDF. They are tagged so they do not silently expand the MVP.

| Feature | Doc | Phase | Note |
|---------|-----|-------|------|
| Roles, permissions, policy engine | [11](11-auth-roles-permissions.md) | P0 | Everything depends on it |
| Rate limiting + plan limits | [14](14-rules-restrictions-rate-limiting.md) | P0 | Ship the basic version with auth |
| Project settings (members, invites, rules) | [19](19-project-settings-and-management.md) | P0 | Part of "Project members" |
| Task distribution | [19](19-project-settings-and-management.md) | P0 manual, P1 auto | Manual assignment is MVP; round-robin etc. later |
| Roadmap builder + PNG/SVG export | [20](20-roadmap-builder-and-export.md) | P0 | Roadmap is in the MVP; export is small |
| PDF export + public share link for roadmap | [20](20-roadmap-builder-and-export.md) | P1 | |
| Chat, group chats | [15](15-chat-and-group-chats.md) | P0 | Chat is in the MVP |
| Video calls | [16](16-video-calls-and-meetings.md) | P1 | Meetings (agenda/notes/action items) are P0; live video can start as a join link |
| Timers / time tracking | [19](19-project-settings-and-management.md) | P1 | |
| Admin panel | [13](13-admin-panel-and-flow.md) | P0 minimal / P1 full | |
| Follow devs, feed, public posts | [17](17-social-following-and-home-feed.md) | P1 | |
| Bookmarks | [18](18-bookmarks.md) | P1 | |
| Public project pages / Explore | [17](17-social-following-and-home-feed.md) | P1 | |

> If you are building solo or with 2 people, the social layer (17, 18) is the largest risk to shipping the PDF's MVP. Consider treating it as a separate release.
