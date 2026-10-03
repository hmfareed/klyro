import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB, Team } from '@klyro/db';

async function migrate() {
  console.log('[Migration] Starting space-sub-teams migration...');

  // 1. Migrate MongoDB if available
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/klyro';
  let mongoConnected = false;
  try {
    await connectDB();
    mongoConnected = true;
    console.log('[Migration] Connected to MongoDB');
  } catch (err: any) {
    console.log('[Migration] MongoDB not connected or unavailable:', err.message);
  }

  if (mongoConnected) {
    try {
      // Backfill scope: 'organization' on existing teams
      const updateResult = await Team.updateMany(
        { $or: [{ scope: { $exists: false } }, { scope: null }] },
        { $set: { scope: 'organization', projectId: null } }
      );
      console.log(`[Migration] Backfilled scope on ${updateResult.modifiedCount} teams in MongoDB`);

      // Drop legacy indexes if they exist
      const collection = mongoose.connection.collection('teams');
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
          } catch (dropErr: any) {
            console.warn(`[Migration] Failed to drop legacy index ${name}:`, dropErr.message);
          }
        }
      }

      // Sync new indexes defined on schema
      await Team.syncIndexes();
      console.log('[Migration] Synced new Team indexes in MongoDB');
    } catch (dbErr: any) {
      console.error('[Migration] Error during MongoDB migration:', dbErr);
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
        }
      }
    } catch (storeErr: any) {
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
