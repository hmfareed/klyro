# Settings

Two scopes, clearly separated: **Personal** (every user) and **Organization** (Admins/Owners). The top-bar gear opens Personal; sidebar Settings opens a page with both groups.

## Personal
| Section | Contents |
|---|---|
| Profile | Name, handle, avatar, job title, bio, timezone, language |
| Preferences | Theme, default landing page, date/time format, week start, density |
| Notifications | Per event type x channel (in-app, email, Slack), digest frequency, quiet hours |
| Security | Password, passkeys, MFA, active sessions with revoke, connected apps |
| Personal access tokens | Create/revoke |

## Organization
| Section | Contents | Phase |
|---|---|---|
| General | Name, slug, logo, default timezone, locale | P0 |
| Members and roles | Default role, who can invite, who can create spaces/projects, custom roles | P0 / P1 |
| Authentication | SSO (SAML/OIDC), SCIM, enforced MFA, allowed domains, session length, IP allowlist | P1 |
| Workflows and fields | Org-wide workflows, task types, priorities, custom fields, labels | P0 |
| Templates | Project/space templates | P1 |
| Integrations | GitHub/GitLab, Slack, Google/Microsoft calendars, webhooks, API keys | P1 |
| AI | Enable/disable, allowed models, data handling, spend limit | P1 |
| Billing | Plan, seats, invoices, payment method, usage | P0 |
| Audit log | Searchable, filterable, exportable | P1 |
| Data | Export, import (CSV/Jira), retention policy, region | P1 |
| Danger zone | Transfer ownership, delete organization (typed confirmation) | P0 |

## UX rules
- Left sub-nav with grouped sections; every section has a URL (`/settings/security`).
- Changes save explicitly with a toast, or auto-save with "Saved" indicator; destructive actions require typed confirmation.
- Non-admins see only what they can use; admins see locked items with a "Available on Business plan" note where relevant.
- Every org-level change writes an audit record (before/after).

## Connections
Settings feed behavior everywhere: default workflow (Projects), permissions (RBAC), notification rules (Notifications), AI availability (AI Assistant), seat limits (People), retention (Data).
