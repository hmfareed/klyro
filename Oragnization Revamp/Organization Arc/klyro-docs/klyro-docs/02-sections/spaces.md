# Spaces

## Purpose
Spaces organize projects by department, product or client, and define the **default access boundary** for the work inside.

## Key concepts
- Belong to an organization; contain projects and (optionally) roadmaps and docs.
- Visibility: **Public in org** (all members can see) or **Private** (members/teams only).
- Have a key (`PRD`), icon/color, description, owner, default workflow and default project settings.

## Screens
1. **Spaces directory** (`/spaces`): cards or list with name, description, project count, member avatars, last activity; search, filter (mine/all/archived), sort; Create space.
2. **Space home** (`/spaces/{key}`): tabs Overview, Projects, Roadmap, Members, Settings.
   - Overview: health summary of projects, recent activity, pinned items.
3. **Create space dialog**: name, key (auto-suggested), visibility, template, initial members/teams.

## Sidebar "Your Spaces"
Pinned + recently visited spaces. Empty state: "No spaces yet in this organization." with `+ Create space` (exists). If the user has no create permission, show "Ask an admin to create a space" instead.

## Behaviors
- Creating a space makes the creator Space Admin.
- Private space: hidden from search, sidebar and directory for non-members.
- Archiving a space archives its projects (reversible for 30 days); deleting needs typed confirmation and Owner/Admin.
- Moving a project between spaces re-evaluates access and emits `project.moved`.
- Default template options: Software team, Marketing, Operations, Blank.

## Permissions
Space Admin configures; Contributors create projects; Viewers read. Teams can be granted a role on a space.

## Edge cases
- Key collisions: unique per org; editable only while the space has no projects.
- Removing the last Space Admin is blocked.
- Space with a huge project count: virtualized lists and server pagination.

## Metrics
Spaces per org, projects per space, % of spaces active in last 30 days.
