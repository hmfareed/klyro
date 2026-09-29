# 09 — Setup & Environment

_Add-on._

## 1. Prerequisites

- Node.js LTS (20 or 22) and pnpm
- Docker + Docker Compose (MongoDB replica set, Redis, LiveKit)
- A MongoDB Atlas account (for staging/production)
- Accounts/apps (create as you reach each feature): GitHub App, Vercel integration, Slack app, Figma app, LiveKit (Cloud or self-hosted), Cloudflare R2 (or S3), Resend/Postmark (email)

## 2. Bootstrap

```bash
pnpm dlx create-turbo@latest klyro     # or create the folders from file 08 by hand
cd klyro
pnpm add -w -D typescript eslint prettier vitest
pnpm --filter web add next react react-dom mongoose zod ioredis bullmq socket.io-client
pnpm --filter web add next-auth@beta @auth/mongodb-adapter   # Auth.js v5 (or Clerk/Better Auth)
pnpm --filter web add tailwindcss lucide-react html-to-image @xyflow/react
pnpm --filter realtime add socket.io @socket.io/redis-adapter ioredis jose
pnpm --filter worker add bullmq ioredis mongoose
pnpm --filter web add livekit-server-sdk @livekit/components-react livekit-client
```

Package names change over time; check each package's current docs before pinning versions.

## 3. Local infrastructure (`infrastructure/docker-compose.yml`)

```yaml
services:
  mongo:
    image: mongo:7
    command: ["--replSet", "rs0", "--bind_ip_all", "--port", "27017"]
    ports: ["27017:27017"]
    volumes: [mongo-data:/data/db]
    healthcheck:
      test: >
        echo "try { rs.status() } catch (err) { rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]}) }"
        | mongosh --port 27017 --quiet
      interval: 5s
      timeout: 30s
      retries: 30
  redis:
    image: redis:7
    ports: ["6379:6379"]
  livekit:                       # optional until you build video calls
    image: livekit/livekit-server
    command: ["--dev", "--bind", "0.0.0.0"]
    ports: ["7880:7880", "7881:7881", "7882:7882/udp"]
volumes:
  mongo-data:
```

Local connection string: `mongodb://localhost:27017/klyro?replicaSet=rs0&directConnection=true`.
LiveKit `--dev` mode uses the development key pair `devkey` / `secret`. Never use it outside your machine.

## 4. Environment variables

Create `.env.local` in `apps/web` (and equivalents in `realtime` and `worker`). Commit only `.env.example`.

```bash
# --- Core ---
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/klyro?replicaSet=rs0&directConnection=true
REDIS_URL=redis://localhost:6379

# --- Auth ---
AUTH_SECRET=                      # openssl rand -base64 32
AUTH_GITHUB_ID=                   # OAuth login (separate from the GitHub App)
AUTH_GITHUB_SECRET=
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=

# --- Realtime ---
REALTIME_JWT_SECRET=              # shared by web (sign) and realtime (verify)
NEXT_PUBLIC_REALTIME_URL=http://localhost:4000

# --- Security ---
ENCRYPTION_KEY=                   # 32 bytes base64, for integration tokens (AES-256-GCM)

# --- Integrations ---
GITHUB_APP_ID=
GITHUB_APP_PRIVATE_KEY=           # PEM, use \n for newlines
GITHUB_APP_CLIENT_ID=
GITHUB_APP_CLIENT_SECRET=
GITHUB_WEBHOOK_SECRET=
VERCEL_CLIENT_ID=
VERCEL_CLIENT_SECRET=
FIGMA_CLIENT_ID=
FIGMA_CLIENT_SECRET=
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=
SLACK_SIGNING_SECRET=

# --- Video ---
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret

# --- Storage / email / AI ---
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=klyro-dev
CLOUDINARY_URL=                   # optional, avatars/images
RESEND_API_KEY=
EMAIL_FROM="Klyro <no-reply@klyro.dev>"
ANTHROPIC_API_KEY=                # or your chosen LLM provider

# --- Observability ---
SENTRY_DSN=
```

Validate at boot with Zod (`packages/config/env.ts`) so a missing variable fails fast:

```ts
import { z } from 'zod';
export const env = z.object({
  MONGODB_URI: z.string().url(),
  REDIS_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().min(43),
}).parse(process.env);
```

## 5. MongoDB connection helper (avoid connection storms in Next.js dev)

```ts
// packages/db/src/connect.ts
import mongoose from 'mongoose';
const g = globalThis as any;
g._mongoose ??= { conn: null as typeof mongoose | null, promise: null as Promise<typeof mongoose> | null };

export async function connectDB() {
  if (g._mongoose.conn) return g._mongoose.conn;
  g._mongoose.promise ??= mongoose.connect(process.env.MONGODB_URI!, { maxPoolSize: 10, bufferCommands: false });
  g._mongoose.conn = await g._mongoose.promise;
  return g._mongoose.conn;
}
```

On Vercel (serverless) keep `maxPoolSize` small and use Atlas connection limits/monitoring in mind; many concurrent lambdas can exhaust connections.

## 6. Scripts

```jsonc
// root package.json
{
  "scripts": {
    "dev": "turbo run dev",
    "dev:infra": "docker compose -f infrastructure/docker-compose.yml up -d",
    "db:indexes": "pnpm --filter db run sync-indexes",
    "db:seed": "pnpm --filter db run seed",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck"
  }
}
```

Seed script should create: 1 super admin, 3 users, 1 workspace, 2 projects (1 public, 1 private), tasks across statuses, 1 roadmap, 1 meeting, sample posts. Seed data makes every flow in [12](12-user-flows.md) testable in minutes.

## 7. First-run checklist

1. `pnpm install`
2. `pnpm dev:infra` (wait for the Mongo healthcheck)
3. Copy `.env.example` to `.env.local` and fill core + auth values
4. `pnpm db:indexes && pnpm db:seed`
5. `pnpm dev` and open `http://localhost:3000`
6. Expose webhooks locally with a tunnel (ngrok / Cloudflare Tunnel) when testing GitHub, Vercel or Slack

## 8. Git workflow

- `main` protected; PR + CI (lint, typecheck, unit tests) required.
- Conventional commits with the task key: `feat(KLY-12): add roadmap export`. This doubles as a test of Klyro's own task-linking feature (see [03](03-integration-strategy.md)).
- Preview deployments per PR (Vercel) with a separate Atlas database per preview or a shared staging DB with prefixed collections.
