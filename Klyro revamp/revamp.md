# Klyro Spaces — Complete Product & Interaction Specification

*Desktop workspace experience • Jira-inspired structure • Simplified Klyro UX*

# 1. Product Goal

The Klyro Spaces experience is the central place where users discover, enter, manage, and collaborate inside project workspaces. The structure should feel familiar to users of modern project-management tools, especially Jira, while remaining visually simpler and distinctly Klyro.

- A Space represents a dedicated workspace for a project, product, team, client, or initiative.
- Selecting a Space opens that Space as the active workspace.
- The active Space name and description always appear at the top of the main content area.
- A horizontal tab bar directly below the Space header controls the main sections.
- The left sidebar remains visible so users can switch between Spaces without losing context.
- The interface should prioritize clarity, speed, and low visual noise.

# 2. Global Screen Structure

The desktop screen is divided into three persistent areas:

- Global top bar — Klyro branding, global search, notifications, help, and user profile.
- Left navigation — primary navigation plus the user's Spaces.
- Main workspace — selected Space header, horizontal tabs, toolbar, and current section content.

# 3. Global Top Bar

## 3.1 Klyro Logo

- Position: top-left.
- Use the same Klyro K symbol and dimensions everywhere in the product.
- Clicking the logo returns the user to Home.
- The logo should not change shape or proportions between authentication, sidebar, and workspace screens.

## 3.2 Global Search

- Centered in the top bar.
- Placeholder: “Search spaces, projects, or people…”
- Clicking or pressing Ctrl/Cmd + K opens the global search overlay.
- Search should cover Spaces, projects/work items, files, and people.
- Results should be grouped by type.
- Enter opens the selected result; Escape closes the overlay.
- Recent searches may be shown when the input is empty.

## 3.3 Notifications

- Bell icon shows unread notification count when applicable.
- Click opens a notification panel.
- Notifications may include mentions, assignments, invitations, comments, status changes, and Space activity.
- Selecting a notification should navigate to the relevant Space/item.
- Provide “Mark all as read”.

## 3.4 Help

- Opens help/support options, documentation, keyboard shortcuts, and feedback.
- Keep this lightweight; it should not distract from the workspace.

## 3.5 User Profile

- Avatar plus user name and dropdown arrow.
- Menu: Profile, Account settings, Appearance, Keyboard shortcuts, Sign out.
- Sign out requires confirmation if unsaved work is present.

# 4. Left Sidebar

## 4.1 Primary Navigation

- Home — clicking navigates to the corresponding top-level page.
- Spaces — clicking navigates to the corresponding top-level page.
- Projects — clicking navigates to the corresponding top-level page.
- People — clicking navigates to the corresponding top-level page.
- Settings — clicking navigates to the corresponding top-level page.
- The active item uses a subtle blue background and blue icon/text.
- Sidebar should support collapsed mode for smaller desktop widths.
- Collapsed mode keeps icons and reveals labels on hover/tooltips.

## 4.2 Your Spaces

- Heading: “Your Spaces” with a + button.
- The + button opens the Create Space flow.
- Each Space row contains its icon, Space name, and optional unread/activity indicator.
- The selected Space gets a subtle highlighted background.
- Clicking a Space immediately loads its workspace.
- A context menu (…) may provide Rename, Settings, Duplicate, Archive, Leave/Delete depending on permissions.
- The list may show a limited number of recent/favorite Spaces with “More spaces” if needed.

# 5. Spaces Page — No Space Selected
- Page title: “Spaces”.
- Subtitle explains that Spaces are separate workspaces for projects, teams, or initiatives.
- Primary action: “+ Create space”.
- Search field filters Spaces immediately as the user types.
- Filter control can filter by All, Owned by me, Shared with me, Archived.
- Sort control can use Last activity, Name, Created date.
- Space list uses clean rows rather than large cards.
- Each row shows icon, name, description, members, last activity, and (…) menu.
- Empty state should explain what a Space is and provide a Create space button.

# 6. Selected Space Header

When a Space is selected, the main content changes to the Space workspace. The header must closely follow the reference structure: Space identity first, then a horizontal section navigation.

- Top-left: Space icon.
- Next to icon: Space name in prominent text.
- Below name: short Space description.
- Optional badge such as “Private”, “Shared”, or “Organization”.
- Top-right: Create button and (…) Space menu.
- The header remains compact; avoid oversized hero banners.
- Immediately underneath is the horizontal tab bar.

# 7. Horizontal Space Tabs

Recommended default tabs:

- Overview — High-level Space summary, activity, progress, pinned items, and important information.
- List — Default structured work-item list/table.
- Board — Kanban-style workflow view grouped by status.
- Calendar — Work items displayed by due date/schedule.
- Files — Files and documents attached to the Space.
- Members — People who belong to the Space and their roles.
- Settings — Space configuration and permissions.
- Only one tab is active at a time.
- Active tab uses blue text and a thin blue underline.
- Tabs should remain horizontally aligned and visually lightweight.
- If more tabs are added later, use an overflow menu rather than wrapping to a second line.
- The selected tab should persist when navigating back to the same Space during the session.

# 8. Create Button
- The Create button belongs to the active Space header.
- Clicking it opens a menu/modal for creating a work item.
- Default options: Task, Bug, Story, Feature, Document, Milestone.
- The available options can be controlled by Space settings.
- After creation, the new item appears immediately in the active view and is highlighted briefly.
- Creation should preserve the current Space and tab context.

# 9. Space Overflow Menu (…) 
- Open Space.
- Invite members.
- Space settings.
- Rename Space.
- Change icon.
- Duplicate Space, if supported.
- Archive Space.
- Delete Space only for authorized owners/admins.
- Destructive actions require confirmation.

# 10. Overview Tab
- Show a compact summary of the Space.
- Sections: progress/status summary, recent activity, upcoming work, members, pinned content.
- Users should be able to click any summary item to jump to the relevant work.
- Do not overload the Overview with analytics; detailed reporting can live elsewhere.

# 11. List Tab — Main Work Area

The List view is the closest interaction to the supplied Jira reference.

- Toolbar starts with “Search in this space…”
- Filter button narrows items by status, assignee, priority, type, labels, and due date.
- Group button groups items by status, assignee, priority, type, or none.
- Optional sort control: last activity, created date, due date, priority.
- Table begins below the toolbar.
- First column: checkbox for bulk actions.
- Main column: item key/title.
- Other columns: Assignee, Status, Priority, Due date, Updated.
- Last column: (…) item actions.
- Rows should remain compact and readable.
- Clicking an item opens its detail page/drawer.
- Checkbox selection enables bulk actions.

# 12. Work Item Detail
- Open from a List row, Board card, search result, or notification.
- Display title, item key, description, status, assignee, reporter, priority, labels, dates, and activity.
- Allow inline editing for fields the user has permission to change.
- Comments/activity appear in chronological order.
- Attachments can be added through drag-and-drop or an upload button.
- Mentions use @username and notify the mentioned person.
- Changes should show who changed the field and when.
- Close button returns the user to the previous Space view without losing filters where possible.

# 13. Board Tab
- Display columns such as Backlog, To Do, In Progress, Review, Done.
- Cards show key, title, assignee, priority, and optional due date.
- Drag-and-drop changes status.
- Permission checks occur before a status update.
- After a successful move, persist the change and show lightweight feedback.
- Board filters use the same filter model as List.

# 14. Calendar Tab
- Display work items with due dates.
- Support month/week view initially; day view can be added later.
- Clicking an item opens its detail.
- Dragging an item to another date updates its due date if the user has permission.
- Undated items should be available in an “Unscheduled” area.

# 15. Files Tab
- Show Space files in a simple list/grid.
- Columns/cards: filename, type, uploader, updated date, size.
- Upload button appears near the top.
- Search and file-type filtering are supported.
- Click opens preview where supported; otherwise download/open action.
- File permissions inherit from Space permissions unless explicitly configured.

# 16. Members Tab
- Show members, avatar, name, email, role, and activity.
- Primary action: Invite people.
- Roles can include Owner, Admin, Member, and Viewer.
- Owners/admins can change roles or remove members.
- Removing a member should explain what access will be lost.
- Pending invitations appear separately.

# 17. Settings Tab
- General — Space name, description, icon, and visibility.
- Members & permissions — roles and access rules.
- Workflows — statuses and transitions.
- Fields — custom fields used by work items.
- Notifications — Space-specific notification preferences.
- Integrations — connected tools/services.
- Danger zone — archive/delete.

# 18. Filters & Search
- Filters should be additive: users can combine multiple conditions.
- Active filters appear as removable chips.
- Clear all removes every active filter.
- Search should match title, key, description, labels, and relevant people.
- Search results update quickly without requiring a submit button.
- When no results exist, show the search term and a clear empty state.

# 19. Permissions & Roles
- Organization-level permissions control who can create Spaces.
- Space-level permissions control who can view, edit, invite, and administer a Space.
- Owners have full Space control.
- Admins manage members and configuration.
- Members create and update work within permitted areas.
- Viewers can read but cannot modify.
- Every destructive operation must be permission-checked on the backend, not only hidden in the UI.

# 20. Space Creation Flow

1.  User clicks + beside Your Spaces or “Create space”.

2.  Modal asks for Space name, description, icon/color, visibility, and optional template.

3.  User chooses visibility: Private, Organization, or Shared/invite-only depending on Klyro's permission model.

4.  User optionally invites members.

5.  User clicks Create.

6.  Klyro creates the Space and redirects directly into the new Space's Overview tab.

7.  The new Space appears in Your Spaces immediately.

# 21. Empty, Loading & Error States
- Loading: use subtle skeleton rows instead of blocking spinners.
- Empty List: explain that no work items exist and show “Create item”.
- Empty Files: explain that files can be uploaded and show “Upload file”.
- Empty Members: show “Invite people”.
- Search empty: show “No results found” plus Clear search.
- Permission denied: explain that the user does not have access and provide a safe navigation option.
- Network error: provide Retry without resetting the user's current view/filter state.

# 22. Keyboard & Accessibility
- Ctrl/Cmd + K opens global search.
- Escape closes overlays/drawers.
- Tab navigation must reach all interactive controls.
- Enter activates focused buttons/links.
- Visible focus states are required.
- Icons must have accessible labels.
- Color must not be the only way to communicate status.
- Tables need meaningful column headers.

# 23. Responsive Behavior
- Desktop: full sidebar + full workspace.
- Tablet: sidebar can collapse; tabs may become horizontally scrollable.
- Mobile: use a compact top bar, drawer navigation, and horizontally scrollable tabs.
- Tables should transform into stacked cards on narrow screens rather than forcing tiny columns.
- Create and primary actions remain accessible without excessive scrolling.

# 24. Suggested Frontend Component Structure
- AppShell
- TopBar
- Sidebar
- SpaceSwitcher
- SpaceHeader
- SpaceTabs
- SpaceToolbar
- SpaceList
- WorkItemTable
- WorkItemRow
- WorkItemDrawer
- BoardView
- CalendarView
- FilesView
- MembersView
- SpaceSettings
- CreateWorkItemModal
- CreateSpaceModal
- FilterPopover
- CommandSearch
- NotificationPanel
- ProfileMenu
- ConfirmDialog

# 25. Suggested Backend Data Model

Core entities:

- Organization — id, name, ownerId, members, settings.
- Space — id, organizationId, name, description, icon, visibility, ownerId, createdAt, updatedAt, archivedAt.
- SpaceMember — spaceId, userId, role, joinedAt.
- WorkItem — id, spaceId, key, title, description, type, status, priority, assigneeId, reporterId, dueDate, labels, createdAt, updatedAt.
- Comment — id, workItemId, authorId, body, createdAt, updatedAt.
- Attachment — id, spaceId/workItemId, uploaderId, filename, storageKey, size, mimeType.
- Notification — id, userId, type, entityId, readAt, createdAt.
- Activity — id, spaceId, actorId, action, entityType, entityId, metadata, createdAt.

# 26. URL / Routing Recommendation
- /spaces — all Spaces.
- /spaces/:spaceId — selected Space, default Overview.
- /spaces/:spaceId/list — List.
- /spaces/:spaceId/board — Board.
- /spaces/:spaceId/calendar — Calendar.
- /spaces/:spaceId/files — Files.
- /spaces/:spaceId/members — Members.
- /spaces/:spaceId/settings — Settings.
- /spaces/:spaceId/work-items/:itemId — individual work item.
- The URL should reflect the selected Space and tab so pages are shareable and refresh-safe.

# 27. Interaction Principles
- Never make users wonder which Space they are currently inside.
- Keep the Space name visible above the horizontal tabs.
- Use consistent placement for search, filters, create actions, and overflow menus.
- Prefer inline editing and drawers for quick changes instead of unnecessary page changes.
- Preserve context when returning from a work item.
- Use confirmation only for destructive or consequential actions.
- Keep the visual language simpler than Jira: fewer controls, fewer panels, more whitespace.

# 28. Definition of Done
- A user can create a Space and immediately enter it.
- A selected Space clearly shows its name and description at the top.
- Horizontal tabs allow switching between Overview, List, Board, Calendar, Files, Members, and Settings.
- List supports search, filters, grouping, sorting, selection, creation, and item opening.
- Board supports status movement.
- Members and permissions work according to role.
- Space settings persist correctly.
- Global search can find Spaces and work items.
- Notifications deep-link to the correct Space/item.
- Refreshing a Space URL preserves the selected Space/tab.
- Unauthorized users cannot perform restricted actions even if they manually call the API.
- Desktop and tablet layouts remain usable.
- Loading, empty, error, and permission states are implemented.

# 29. Final Visual Direction

The final Klyro interface should borrow the information architecture of the supplied Jira reference, not copy its visual identity. Keep the Klyro blue/indigo brand accents, clean white workspace, compact left navigation, clear Space header, and horizontal tabs. Avoid excessive cards, oversized gradients, or decorative elements inside the working area. The user's attention should remain on the Space and its work.