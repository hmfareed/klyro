const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', '.klyro-local-store.json');
if (!fs.existsSync(storePath)) {
  console.log('No local store found at', storePath);
  process.exit(0);
}

const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));

// Map helper: the store stores Maps as arrays of [key, value]
function getMap(key) {
  if (!raw[key]) raw[key] = [];
  return new Map(raw[key]);
}

function saveMap(key, map) {
  raw[key] = Array.from(map.entries());
}

const usersMap = getMap('users');
const teamsMap = getMap('teams');
const teamMembersMap = getMap('teamMembers');
const orgsMap = getMap('organizations');
const orgMembersMap = getMap('organizationMembers');

// Organizations to attach members to
const orgIds = Array.from(orgsMap.keys());
const mainOrgId = orgIds[0] || '6abb9ace2b9677bb06c81a3c';
const secondOrgId = orgIds[1] || mainOrgId;

console.log('Main Org:', mainOrgId, 'Second Org:', secondOrgId);

const extraUsers = [
  {
    id: 'user_mbir_nana',
    name: 'Mbir Nana Fenyi',
    username: 'mbirnana',
    email: 'mbirnana@klyro.io',
    jobTitle: 'Frontend Engineer',
    headline: 'Frontend Engineer @Klyro',
    location: 'Accra, Ghana',
    avatarUrl: '',
  },
  {
    id: 'user_henry_kusi',
    name: 'Henry Crentsil Kusi',
    username: 'henrykusi',
    email: 'henrykusi@klyro.io',
    jobTitle: 'Senior UI Engineer',
    headline: 'Senior UI Engineer @Klyro',
    location: 'Kumasi, Ghana',
    avatarUrl: '',
  },
  {
    id: 'user_stephen_amp',
    name: 'Stephen Amponsem',
    username: 'stephenamp',
    email: 'stephenamp@klyro.io',
    jobTitle: 'Lead Frontend Engineer',
    headline: 'Lead Frontend Engineer @Klyro',
    location: 'Accra, Ghana',
    avatarUrl: '',
  },
  {
    id: 'user_nicholas_q',
    name: 'Nicholas Quaicoe',
    username: 'nicholasq',
    email: 'nicholasq@klyro.io',
    jobTitle: 'Fullstack Developer',
    headline: 'Fullstack Developer @Klyro',
    location: 'Takoradi, Ghana',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'user_rafiq_nindow',
    name: 'Abdulai Mohammed Rafiq Nindow',
    username: 'rafiqnindow',
    email: 'rafiqnindow@klyro.io',
    jobTitle: 'Backend Engineer',
    headline: 'Backend Engineer @Klyro',
    location: 'Tamale, Ghana',
    avatarUrl: '',
  },
  {
    id: 'user_moro_njie',
    name: 'Moro Njie',
    username: 'moronjie',
    email: 'moronjie@klyro.io',
    jobTitle: 'DevOps Engineer',
    headline: 'DevOps Engineer @Klyro',
    location: 'Banjul, The Gambia',
    avatarUrl: '',
  },
  {
    id: 'user_abubakari_ibn',
    name: 'Abubakari Ibn Yahaya',
    username: 'abubakari',
    email: 'abubakari@klyro.io',
    jobTitle: 'Product Manager',
    headline: 'Product Manager @Klyro',
    location: 'Accra, Ghana',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  },
  {
    id: 'user_elagent_inc',
    name: 'ELAGENT, INC.',
    username: 'elagent',
    email: 'contact@elagent.ai',
    jobTitle: 'AI Enterprise Partner',
    headline: 'Autonomous Enterprise AI Partner',
    location: 'San Francisco, CA',
    avatarUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop&q=80',
  },
];

for (const u of extraUsers) {
  usersMap.set(u.id, {
    _id: u.id,
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    passwordHash: '$2b$12$dummyhash',
    emailVerifiedAt: new Date().toISOString(),
    skills: ['TypeScript', 'React', 'Node.js'],
    interests: ['frontend-architecture', 'backend-systems'],
    onboardingCompleted: true,
    platformRole: 'user',
    status: 'active',
    avatarUrl: u.avatarUrl,
    headline: u.headline,
    jobTitle: u.jobTitle,
    location: u.location,
    bio: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // Add to organizations
  for (const orgId of [mainOrgId, secondOrgId]) {
    const orgMemKey = `${orgId}:${u.id}`;
    if (!orgMembersMap.has(orgMemKey)) {
      orgMembersMap.set(orgMemKey, {
        _id: orgMemKey,
        id: orgMemKey,
        organizationId: orgId,
        userId: u.id,
        role: 'member',
        status: 'active',
        joinedAt: new Date().toISOString(),
      });
    }
  }
}

// Ensure Teams match screenshot
const standardTeams = [
  {
    id: 'team_frontend',
    name: 'Front End Team',
    slug: 'front-end-team',
    description: 'Builds and maintains Klyro’s user interface, components, and client-side applications.',
    color: '#2563EB',
    icon: 'code',
    organizationId: mainOrgId,
    members: ['user_stephen_amp', 'user_mbir_nana', 'user_henry_kusi', 'user_nicholas_q'],
  },
  {
    id: 'team_backend',
    name: 'Back End Team',
    slug: 'back-end-team',
    description: 'Server architecture, microservices, database schemas, and external API integrations.',
    color: '#9333EA',
    icon: 'layers',
    organizationId: mainOrgId,
    members: ['user_rafiq_nindow', 'user_moro_njie', 'user_stephen_amp', 'user_mbir_nana'],
  },
  {
    id: 'team_management',
    name: 'Management Team',
    slug: 'management-team',
    description: 'Product direction, strategic planning, cross-team alignment, and sprint coordination.',
    color: '#16A34A',
    icon: 'users',
    organizationId: mainOrgId,
    members: ['user_stephen_amp', 'user_abubakari_ibn', 'user_henry_kusi'],
  },
];

// If there's an existing Frontend team, update its name to 'Front End Team'
for (const [tid, team] of teamsMap.entries()) {
  if (team.name === 'Frontend') {
    team.name = 'Front End Team';
    team.description = 'Builds and maintains Klyro’s user interface, components, and client-side applications.';
    team.color = '#2563EB';
    teamsMap.set(tid, team);
  } else if (team.name === 'Backend') {
    team.name = 'Back End Team';
    team.color = '#9333EA';
    teamsMap.set(tid, team);
  }
}

for (const t of standardTeams) {
  if (!teamsMap.has(t.id)) {
    teamsMap.set(t.id, {
      _id: t.id,
      id: t.id,
      organizationId: t.organizationId,
      name: t.name,
      normalizedName: t.name,
      slug: t.slug,
      description: t.description,
      color: t.color,
      icon: t.icon,
      visibility: 'workspace',
      createdBy: '6abb85a35933770ab26889cb',
      counters: { members: t.members.length, projects: 0 },
      deletedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  for (const uid of t.members) {
    const tmKey = `${t.id}:${uid}`;
    if (!teamMembersMap.has(tmKey)) {
      teamMembersMap.set(tmKey, {
        _id: tmKey,
        id: tmKey,
        teamId: t.id,
        userId: uid,
        role: uid === t.members[0] ? 'admin' : 'member',
        joinedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }
}

// Update team member counts
for (const [tid, team] of teamsMap.entries()) {
  let count = 0;
  for (const m of teamMembersMap.values()) {
    if (m.teamId === tid) count++;
  }
  team.counters = team.counters || {};
  team.counters.members = count;
  teamsMap.set(tid, team);
}

saveMap('users', usersMap);
saveMap('teams', teamsMap);
saveMap('teamMembers', teamMembersMap);
saveMap('organizationMembers', orgMembersMap);

fs.writeFileSync(storePath, JSON.stringify(raw, null, 2), 'utf8');
console.log('Seeded successfully! Total users:', usersMap.size, 'Total teams:', teamsMap.size);
