import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { connectDB, Project, Team, Organization } from '@klyro/db';

/**
 * Backfills missing organization linkage on spaces (projects) so the
 * Personal-vs-Organization split is airtight:
 *
 * 1. An org space (owned by / contributing to an organization team) that was
 *    saved WITHOUT organizationId is stamped with its team's organizationId.
 *    Without this, org spaces leak into the Personal context (which lists
 *    only spaces with zero org linkage).
 * 2. A space pointing at a deleted / missing organization has the dangling
 *    organizationId cleared, so it falls back to Personal instead of being
 *    invisible everywhere.
 *
 * Usage:
 *   Dry run (default):  pnpm exec tsx scripts/migrations/2026-10-project-org-linkage.ts
 *   Apply:              pnpm exec tsx scripts/migrations/2026-10-project-org-linkage.ts --apply
 */

const APPLY = process.argv.includes('--apply');

function toId(v: any): string | null {
  if (!v) return null;
  if (typeof v === 'string') return v.trim() || null;
  const id = v.id || v._id;
  return id ? String(id) : null;
}

async function migrate() {
  console.log('[Migration] Starting project-org-linkage repair...');
  console.log(`[Migration] Mode: ${APPLY ? 'APPLY (writes changes)' : 'DRY RUN (no writes — pass --apply to fix)'}`);

  // 1. MongoDB if available
  let mongoConnected = false;
  try {
    await connectDB();
    mongoConnected = true;
    console.log('[Migration] Connected to MongoDB');
  } catch (err: any) {
    console.log('[Migration] MongoDB unavailable:', err.message);
  }

  if (mongoConnected) {
    try {
      const orphans = await Project.find({
        $or: [{ organizationId: { $exists: false } }, { organizationId: null }],
      }).lean();
      console.log(`[Migration] MongoDB: ${orphans.length} space(s) without organizationId`);

      let stamped = 0;
      const orgTouched = new Set<string>();
      for (const p of orphans as any[]) {
        const teamIds = [p.ownerTeamId, p.teamId, ...(p.contributingTeamIds || [])]
          .map(toId)
          .filter(Boolean) as string[];
        let inherited: string | null = null;
        for (const tid of teamIds) {
          if (!mongoose.Types.ObjectId.isValid(tid)) continue;
          const team: any = await Team.findOne({
            _id: new mongoose.Types.ObjectId(tid),
            deletedAt: null,
          }).lean();
          const oid = toId(team?.organizationId);
          if (oid) {
            inherited = oid;
            break;
          }
        }
        if (inherited && mongoose.Types.ObjectId.isValid(inherited)) {
          console.log(
            `[Migration] ${APPLY ? 'STAMP' : 'WOULD STAMP'} "${p.name}" (${p.key}) -> org ${inherited}`
          );
          if (APPLY) {
            await Project.updateOne(
              { _id: p._id },
              { $set: { organizationId: new mongoose.Types.ObjectId(inherited) } }
            );
            orgTouched.add(inherited);
            stamped++;
          }
        } else {
          console.log(
            `[Migration] SKIP "${p.name}" (${p.key}): no live organization team found — stays Personal`
          );
        }
      }

      // Dangling links: organizationId points at a deleted/missing org.
      const linked = await Project.find({
        organizationId: { $ne: null, $exists: true },
      })
        .select('_id name key organizationId')
        .lean();
      let cleared = 0;
      for (const p of linked as any[]) {
        const oid = toId(p.organizationId);
        const org: any =
          oid && mongoose.Types.ObjectId.isValid(oid)
            ? await Organization.findOne({
                _id: new mongoose.Types.ObjectId(oid),
                deletedAt: null,
              }).lean()
            : null;
        if (!org) {
          console.log(
            `[Migration] ${APPLY ? 'CLEAR' : 'WOULD CLEAR'} dangling org ${oid} on "${p.name}" (${p.key}) -> falls back to Personal`
          );
          if (APPLY) {
            await Project.updateOne({ _id: (p as any)._id }, { $unset: { organizationId: '' } });
            cleared++;
          }
        }
      }

      // Refresh org project counters for stamped orgs.
      for (const oid of orgTouched) {
        const count = await Project.countDocuments({
          organizationId: new mongoose.Types.ObjectId(oid),
        });
        await Organization.updateOne(
          { _id: new mongoose.Types.ObjectId(oid) },
          { $set: { 'counters.projects': count } }
        );
      }

      console.log(
        `[Migration] MongoDB done: ${stamped} stamped, ${cleared} dangling cleared.`
      );
    } catch (dbErr: any) {
      console.error('[Migration] Error during MongoDB repair:', dbErr.message);
    }
  }

  // 2. Local dev store if present
  const storePath = path.join(process.cwd(), '.klyro-local-store.json');
  if (fs.existsSync(storePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      const teamsById = new Map<string, any>();
      if (Array.isArray(raw.teams)) {
        for (const entry of raw.teams) teamsById.set(String(entry[0]), entry[1]);
      }
      const orgsById = new Map<string, any>();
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
              .filter(Boolean) as string[];
            let inherited: string | null = null;
            for (const tid of teamIds) {
              const t = teamsById.get(String(tid));
              const oid = toId(t?.organizationId);
              if (oid && !t?.deletedAt) {
                inherited = oid;
                break;
              }
            }
            if (inherited) {
              console.log(
                `[Migration] ${APPLY ? 'STAMP' : 'WOULD STAMP'} "${p.name}" (${p.key}) -> org ${inherited} (dev store)`
              );
              if (APPLY) {
                p.organizationId = inherited;
                changed++;
              }
            }
          } else {
            const oid = toId(p.organizationId);
            const org = oid ? orgsById.get(String(oid)) : null;
            if (!org || org.deletedAt) {
              console.log(
                `[Migration] ${APPLY ? 'CLEAR' : 'WOULD CLEAR'} dangling org ${oid} on "${p.name}" (${p.key}) (dev store)`
              );
              if (APPLY) {
                delete p.organizationId;
                changed++;
              }
            }
          }
        }
        if (changed > 0 && APPLY) {
          fs.writeFileSync(storePath, JSON.stringify(raw, null, 2), 'utf8');
          console.log(`[Migration] Wrote ${changed} project fix(es) to local dev store`);
        }
      }
    } catch (storeErr: any) {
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
