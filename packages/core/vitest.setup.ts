import fs from 'node:fs';
import { beforeAll, afterAll, beforeEach } from 'vitest';
import { getLocalStorePath, devStore } from './src/devStore';

// Force the offline dev-store path: nothing here may touch a real database.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:9/klyro-test';

const storePath = getLocalStorePath();
let stashed: string | null = null;

export function resetDevStore() {
  for (const v of Object.values(devStore) as any[]) {
    if (v instanceof Map) v.clear();
    else if (Array.isArray(v)) v.length = 0;
  }
}

beforeAll(() => {
  try {
    if (fs.existsSync(storePath)) {
      stashed = fs.readFileSync(storePath, 'utf8');
      fs.rmSync(storePath, { force: true });
    }
  } catch {
    /* best-effort stash/cleanup */
  }
  resetDevStore();
});

beforeEach(() => {
  resetDevStore();
});

afterAll(() => {
  resetDevStore();
  try {
    if (stashed !== null) fs.writeFileSync(storePath, stashed, 'utf8');
    else if (fs.existsSync(storePath)) fs.rmSync(storePath);
  } catch {
    /* best-effort restore */
  }
});
