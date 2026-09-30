# Global Shell

The persistent frame around every page: sidebar, top bar, org switcher, user card.

## Org switcher ("ORGANIZATION / Klyro devs")
- Lists every org the user belongs to, with role badge; "Create organization" at the bottom.
- Switching changes the `orgId` in context, reloads permissions and nav, keeps the user on the equivalent page when it exists.
- Remember last org per user. Deep links to another org's resource prompt a switch.

## Sidebar
| Item | Route | Notes |
|---|---|---|
| Home | `/` | Personal dashboard |
| Spaces | `/spaces` | Directory of spaces |
| Projects | `/projects` | All accessible projects |
| Milestones | `/milestones` | Cross-project milestone view |
| Roadmaps | `/roadmaps` | |
| People | `/people` | Members, teams, invites |
| AI Assistant | `/ai` | Full-page chat; also a slide-over from anywhere |
| Settings | `/settings` | Org and personal settings |
| **Add: My Tasks** | `/tasks` | Missing today; see `tasks-and-workflows.md` |

- **Your Spaces**: pinned/recent spaces with `+` to create. Empty state shows "No spaces yet" and a Create space link (already present). Drag to reorder, star to pin.
- Items are hidden or disabled per permission. Badge counts (e.g. unread, overdue) are P1.
- Collapsible to icons; state persisted per user. Keyboard: `G then H/P/S` shortcuts.

## Global search (`Cmd+K`)
- Command palette: search tasks, projects, spaces, people, milestones, docs; plus actions ("Create task", "Switch theme", "Go to Roadmaps").
- Typed prefixes: `KLY-12` jumps straight to a task; `@name` people; `#project`.
- Results are permission-filtered, ranked by recency + relevance + user's own activity.
- Recent items shown before typing. Target: results in <150ms p95.
- Phase 1: Postgres FTS. Phase 2: OpenSearch with typo tolerance.

## Notifications (bell)
- Types: assigned to you, mentioned, comment on watched task, status change, due soon/overdue, milestone at risk, invite accepted, meeting reminder, AI action completed.
- Tabs: All / Unread / Mentions. Mark read, mark all read, snooze (P1).
- Channels: in-app, email, Slack/Teams (P1), mobile push (P2). Per-type preferences in Settings.
- Batch/digest to avoid spam. Realtime delivery via the event pipeline.

## Help (?)
Contextual help panel: docs search, keyboard shortcuts, "What's new", contact support, status page link. Enterprise: show org's support tier.

## Theme toggle
Light / Dark / System; persisted per user; no flash on load (set class before hydration).

## Settings shortcut (gear)
Opens personal settings; org settings remain under sidebar Settings to avoid confusion (see `settings.md`).

## User card and avatar menu
- Shows name and handle. Menu: Profile, Preferences, Switch org, Keyboard shortcuts, Sign out.
- Fix the layout overlap between avatar and name (fixed avatar box, truncate long names).

## Global states every page must handle
Loading skeletons, empty, error with retry, offline banner, permission denied (404-style), plan-limit reached (upsell), maintenance mode.

## Accessibility and i18n
WCAG 2.1 AA, full keyboard navigation, focus rings, ARIA landmarks for sidebar/main, screen-reader labels on icon buttons, RTL-ready layout, all strings externalized, dates/times in the user's timezone and locale.
