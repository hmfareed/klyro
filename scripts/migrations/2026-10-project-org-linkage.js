const fs = require('fs');
const path = require('path');
let mongoose;
try {
  const mongoosePath = require.resolve('mongoose', { paths: [path.join(process.cwd(), 'packages', 'db'), process.cwd()] });
  mongoose = require(mongoosePath);
} catch {
  // mongoose not required if only repairing local store
}

const APPLY = process.argv.includes('--apply');

function toId(v) {
  if (!v) return null;
  if (typeof v === 'string') return v.trim() || null;
  const id = v.id || v._id;
  return id ? String(id) : null;
}

async function migrate() {
  console.log('[Migration] Starting project-org-linkage repair...');
  console.log(`[Migration] Mode: ${APPLY ? 'APPLY (writes changes)' : 'DRY RUN (no writes — pass --apply to fix)'}`);

  // 1. Repair MongoDB if available
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/klyro';
  let mongoConnected = false;
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 2000 });
    mongoConnected = true;
    console.log('[Migration] Connected to MongoDB');
  } catch (err) {
    console.log('[Migration] MongoDB not connected or unavailable:', err.message);
  }

  if (mongoConnected) {
    try {
      const projects = mongoose.connection.collection('projects');
      const teams = mongoose.connection.collection('teams');
      const orgs = mongoose.connection.collection('organizations');

      const orphans = await projects
        .find({ $or: [{ organizationId: { $exists: false } }, { organizationId: null }] })
        .toArray();
      console.log(`[Migration] MongoDB: ${orphans.length} space(s) without organizationId`);

      let stamped = 0;
      const orgTouched = new Set();
      for (const p of orphans) {
        const teamIds = [p.ownerTeamId, p.teamId, ...(p.contributingTeamIds || [])]
          .map(toId)
          .filter(Boolean);
        let inherited = null;
        for (const tid of teamIds) {
          let team = null;
          try {
            team = await teams.findOne({ _id: new mongoose.Types.ObjectId(tid), deletedAt: null });
          } catch { /* invalid id shape */ }
          const oid = toId(team && team.organizationId);
          if (oid) { inherited = oid; break; }
        }
        if (inherited) {
          console.log(`[Migration] ${APPLY ? 'STAMP' : 'WOULD STAMP'} "${p.name}" (${p.key}) -> org ${inherited}`);
          if (APPLY) {
            await projects.updateOne(
              { _id: p._id },
              { $set: { organizationId: new mongoose.Types.ObjectId(inherited) } }
            );
            orgTouched.add(inherited);
            stamped++;
          }
        } else {
          console.log(`[Migration] SKIP "${p.name}" (${p.key}): no live organization team found — stays Personal`);
        }
      }

      const linked = await projects
        .find({ organizationId: { $ne: null, $exists: true } })
        .project({ name: 1, key: 1, organizationId: 1 })
        .toArray();
      let cleared = 0;
      for (const p of linked) {
        const oid = toId(p.organizationId);
        let org = null;
        try {
          org = oid ? await orgs.findOne({ _id: new mongoose.Types.ObjectId(oid), deletedAt: null }) : null;
        } catch { /* invalid id shape */ }
        if (!org) {
          console.log(`[Migration] ${APPLY ? 'CLEAR' : 'WOULD CLEAR'} dangling org ${oid} on "${p.name}" (${p.key}) -> falls back to Personal`);
          if (APPLY) {
            await projects.updateOne({ _id: p._id }, { $unset: { organizationId: '' } });
            cleared++;
          }
        }
      }

      for (const oid of orgTouched) {
        try {
          const count = await projects.countDocuments({ organizationId: new mongoose.Types.ObjectId(oid) });
          await orgs.updateOne(
            { _id: new mongoose.Types.ObjectId(oid) },
            { $set: { 'counters.projects': count } }
          );
        } catch { /* best-effort counter sync */ }
      }

      console.log(`[Migration] MongoDB done: ${stamped} stamped, ${cleared} dangling cleared.`);
    } catch (dbErr) {
      console.error('[Migration] Error during MongoDB repair:', dbErr.message);
    } finally {
      try { await mongoose.disconnect(); } catch { /* noop */ }
    }
  }

  // 2. Repair local dev store if present
  const storePath = path.join(process.cwd(), '.klyro-local-store.json');
  if (fs.existsSync(storePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      const teamsById = new Map();
      if (Array.isArray(raw.teams)) {
        for (const entry of raw.teams) teamsById.set(String(entry[0]), entry[1]);
      }
      const orgsById = new Map();
      if (Array.isArray(raw.organizations)) {
        for (const entry of raw.organizations) orgsById.set(String(entry[0]), entry[1]);
      }
      let changed = 0;
      if (Array.isArray(raw.projects)) {
        for (const entry of raw.projects) {
          const p = entry[1];
          if (!p) continue;
          if (!toId(p.organizationId)) {
            const teamIds = [p.ownerTeamId, p.teamId, ...(p.contributingTeamIds || [])]
              .map(toId)
              .filter(Boolean);
            let inherited = null;
            for (const tid of teamIds) {
              const t = teamsById.get(String(tid));
              const oid = toId(t && t.organizationId);
              if (oid && !(t && t.deletedAt)) { inherited = oid; break; }
            }
            if (inherited) {
              console.log(`[Migration] ${APPLY ? 'STAMP' : 'WOULD STAMP'} "${p.name}" (${p.key}) -> org ${inherited} (dev store)`);
              if (APPLY) { p.organizationId = inherited; changed++; }
            }
          } else {
            const oid = toId(p.organizationId);
            const org = oid ? orgsById.get(String(oid)) : null;
            if (!org || org.deletedAt) {
              console.log(`[Migration] ${APPLY ? 'CLEAR' : 'WOULD CLEAR'} dangling org ${oid} on "${p.name}" (${p.key}) (dev store)`);
              if (APPLY) { delete p.organizationId; changed++; }
            }
          }
        }
        if (changed > 0 && APPLY) {
          fs.writeFileSync(storePath, JSON.stringify(raw, null, 2), 'utf8');
          console.log(`[Migration] Wrote ${changed} project fix(es) to local dev store`);
        }
      }
    } catch (storeErr) {
      console.error('[Migration] Error repairing local store:', storeErr.message);
    }
  }

  console.log('[Migration] Completed project-org-linkage repair.');
}

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Migration] Fatal error:', err);
    process.exit(1);
  });
