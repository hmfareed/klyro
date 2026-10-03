const fs = require('fs');
const path = require('path');
let mongoose;
try {
  const mongoosePath = require.resolve('mongoose', { paths: [path.join(process.cwd(), 'packages', 'db'), process.cwd()] });
  mongoose = require(mongoosePath);
} catch {
  // mongoose not required if only migrating local store
}

async function migrate() {
  console.log('[Migration] Starting space-sub-teams migration...');

  // 1. Migrate MongoDB if available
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
      const collection = mongoose.connection.collection('teams');
      
      // Backfill scope: 'organization' on existing teams
      const updateResult = await collection.updateMany(
        { $or: [{ scope: { $exists: false } }, { scope: null }] },
        { $set: { scope: 'organization', projectId: null } }
      );
      console.log(`[Migration] Backfilled scope on ${updateResult.modifiedCount} teams in MongoDB`);

      // Drop legacy indexes if they exist
      const indexes = await collection.indexes();
      const legacyIndexNames = [
        'workspaceId_1_slug_1',
        'organizationId_1_slug_1',
        'workspaceId_1_normalizedName_1',
        'organizationId_1_normalizedName_1',
      ];

      for (const name of legacyIndexNames) {
        if (indexes.some((idx) => idx.name === name)) {
          try {
            await collection.dropIndex(name);
            console.log(`[Migration] Dropped legacy index: ${name}`);
          } catch (dropErr) {
            console.warn(`[Migration] Failed to drop legacy index ${name}:`, dropErr.message);
          }
        }
      }
    } catch (dbErr) {
      console.error('[Migration] Error during MongoDB migration:', dbErr);
    } finally {
      await mongoose.disconnect();
    }
  }

  // 2. Migrate local dev store if present
  const storePath = path.join(process.cwd(), '.klyro-local-store.json');
  if (fs.existsSync(storePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (Array.isArray(raw.teams)) {
        let changed = 0;
        for (const entry of raw.teams) {
          const team = entry[1];
          if (team && !team.scope) {
            team.scope = 'organization';
            team.projectId = null;
            changed++;
          }
        }
        if (changed > 0) {
          fs.writeFileSync(storePath, JSON.stringify(raw, null, 2), 'utf8');
          console.log(`[Migration] Backfilled scope on ${changed} teams in local dev store`);
        } else {
          console.log('[Migration] Local store already up to date');
        }
      }
    } catch (storeErr) {
      console.error('[Migration] Error migrating local store:', storeErr);
    }
  }

  console.log('[Migration] Completed space-sub-teams migration.');
}

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Migration] Fatal error:', err);
    process.exit(1);
  });
