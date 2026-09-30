# Integrations and Extensibility

## Priority integrations
| Integration | Value | Phase |
|---|---|---|
| GitHub / GitLab / Bitbucket | Link branches, PRs, commits to tasks; auto-transition on merge | P1 |
| Slack / Microsoft Teams | Notifications, create task from message, unfurl links | P1 |
| Google / Outlook Calendar | Sync meetings to "Upcoming Meetings", due dates | P1 |
| Google Drive / OneDrive / Figma | Attach and preview files | P1 |
| Email-in | Create task by emailing a project address | P2 |
| Zapier / Make | No-code automation via webhooks and API | P1 |
| Jira / Trello / Asana importers | Migration | P1 |
| Sentry / PagerDuty | Incident to task | P2 |

## Platform surface
1. **Public REST API** and OpenAPI spec (`api-design.md`), SDKs.
2. **Webhooks** with signed payloads and delivery log.
3. **OAuth apps**: third parties register apps with scopes; users/admins consent. Scopes like `tasks:read`, `projects:write`.
4. **API keys** scoped to org, permissions, expiry; last-used shown.
5. **Marketplace** (P2): listing, review, install/uninstall, per-app permissions.
6. **Embeds and extension points** (P2): custom panels on task detail, custom fields types, UI slots sandboxed via iframe.

## Design rules
- Integrations are consumers of the same events and services; never special-case them in core.
- Each installed integration has an owner, scopes, status, and can be disabled instantly.
- Failures are visible (Settings > Integrations > Logs), retried, and alert the admin after repeated failures.
- Two-way sync needs a conflict policy (source of truth per field) and loop prevention.

## Data portability
Full export (JSON/CSV) per org and per project; documented schema; no lock-in is a selling point.
