import fs from 'node:fs';
import path from 'node:path';
import { connectDB } from './connect';
import { User, UserSession, WorkspaceMember, ProjectMember, AuditLog } from './models';

async function clearAllUsers() {
  console.log('[CLEAR USERS] Starting user removal...');

  // 1. Clear local store if present
  const storePath = path.resolve(process.cwd(), '.klyro-local-store.json');
  if (fs.existsSync(storePath)) {
    try {
      const data = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      data.users = [];
      data.onboardingProgress = [];
      data.userFollows = [];
      data.socialLinks = [];
      data.userAchievements = [];
      data.userSkills = [];
      data.userSessions = [];
      data.notifications = [];
      data.workspaceMembers = [];
      data.projectMembers = [];
      data.auditLogs = [];
      data.workspaces = [];
      data.projects = [];
      data.tasks = [];
      data.meetings = [];
      data.roadmaps = [];
      fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
      console.log('[CLEAR USERS] Successfully purged all users from .klyro-local-store.json');
    } catch (err: any) {
      console.warn('[CLEAR USERS] Warning reading local store:', err.message);
    }
  }

  // 2. Clear MongoDB if connected
  try {
    await connectDB();
    const userRes = await User.deleteMany({});
    const sessionRes = await UserSession.deleteMany({});
    const wmRes = await WorkspaceMember.deleteMany({});
    const pmRes = await ProjectMember.deleteMany({});
    const auditRes = await AuditLog.deleteMany({});
    console.log(`[CLEAR USERS] MongoDB: Deleted ${userRes.deletedCount} users, ${sessionRes.deletedCount} sessions, ${wmRes.deletedCount} workspace members, ${pmRes.deletedCount} project members, ${auditRes.deletedCount} audit logs.`);
  } catch (err: any) {
    console.log('[CLEAR USERS] MongoDB not connected or unavailable (offline development mode):', err.message);
  }

  console.log('[CLEAR USERS] Complete. All current users have been removed.');
  process.exit(0);
}

clearAllUsers().catch((err) => {
  console.error('[CLEAR USERS] Error:', err);
  process.exit(1);
});
