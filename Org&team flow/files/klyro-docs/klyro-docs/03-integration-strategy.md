# 03 — Integration Strategy & Architecture

_Source: PDF sections 6, 8, 9, 10. Implementation detail for Next.js + MongoDB is marked **(add-on)**._

## 6. Finalized Integration Strategy

Klyro is **integration-first**. External platforms remain the systems of record for their specialized domains, while Klyro stores **references, normalized metadata and project relationships**.

| Category | Priority integrations |
|----------|----------------------|
| Development | GitHub, GitLab, Bitbucket |
| Deployment | Vercel, Netlify, Cloudflare |
| Communication | Slack, Microsoft Teams |
| Design | Figma |
| Project management | Linear, Jira |
| Documentation / files | Notion, Google Drive, Confluence |
| Calendar | Google Calendar, Microsoft Outlook |

## 8. Integration Architecture

- **Provider connectors:** each external service has a dedicated connector.
- **Normalized events:** provider-specific events are converted into Klyro events such as `DEVELOPMENT_CHANGE_REQUEST_OPENED` or `DEPLOYMENT_FAILED`.
- **Webhook gateway:** verify signatures, deduplicate deliveries, persist events and queue processing.
- **Workers:** handle synchronization, notifications, automations, AI context and reconciliation asynchronously.
- **External resource mapping:** map provider resources such as GitHub PRs or Vercel deployments to Klyro entities.

```mermaid
flowchart LR
  GH[GitHub] -- webhook --> GW
  VC[Vercel] -- webhook --> GW
  SL[Slack] -- events --> GW
  FG[Figma] -- webhook --> GW
  GW["Webhook Gateway (Next.js route handler): verify, dedupe, persist"] --> Q[(Redis / BullMQ)]
  Q --> W[Workers: normalize + sync]
  W --> DB[(MongoDB)]
  W --> EV["Klyro events -> automations, notifications, activity, AI context"]
```

## 9. GitHub Decision

GitHub remains the primary code-development integration rather than something Klyro attempts to replace.

- Connect through a **GitHub App** where possible.
- Sync repositories, branches, commits, pull requests, reviews, issues, releases and relevant deployment events.
- Use webhooks for near-real-time updates and periodic reconciliation for consistency.
- Link tasks to PRs using explicit links, task IDs, branch names, commit messages or PR descriptions.
- Show development context inside Klyro while preserving an "Open in GitHub" path.

## 10. Vercel Decision

Vercel is a first-class deployment integration. Klyro should surface deployment status, preview URLs, production status, commit context and task/PR relationships rather than build its own deployment platform.

---

## Implementation detail (add-on)

### Connector interface

```ts
// packages/integrations/src/types.ts
export interface Connector {
  provider: 'github' | 'vercel' | 'figma' | 'slack';
  // OAuth / App install
  getInstallUrl(ctx: { workspaceId: string; projectId?: string; state: string }): string;
  handleCallback(params: Record<string, string>): Promise<ConnectionCredentials>;
  // Inbound
  verifyWebhook(req: { headers: Headers; rawBody: string }): boolean;
  parseWebhook(rawBody: string, headers: Headers): ProviderEvent[];
  normalize(event: ProviderEvent): KlyroEvent[];
  // Outbound / sync
  fullSync(connection: IntegrationConnection): Promise<void>;
  reconcile(connection: IntegrationConnection, since: Date): Promise<void>;
}
```

### Normalized events (starter set)

| Klyro event | GitHub source | Vercel source |
|-------------|---------------|---------------|
| `DEVELOPMENT_CHANGE_REQUEST_OPENED` | `pull_request.opened` | — |
| `DEVELOPMENT_CHANGE_REQUEST_MERGED` | `pull_request.closed` + `merged=true` | — |
| `DEVELOPMENT_REVIEW_SUBMITTED` | `pull_request_review.submitted` | — |
| `DEVELOPMENT_ISSUE_OPENED` | `issues.opened` | — |
| `DEVELOPMENT_RELEASE_PUBLISHED` | `release.published` | — |
| `DEPLOYMENT_STARTED` / `_READY` / `_FAILED` | `deployment_status` | `deployment.created` / `.succeeded` / `.error` |

### Webhook gateway (Next.js route handler)

```ts
// apps/web/app/api/webhooks/[provider]/route.ts
export const runtime = 'nodejs';

export async function POST(req: Request, { params }: { params: { provider: string } }) {
  const rawBody = await req.text();            // raw body needed for signature check
  const connector = getConnector(params.provider);
  if (!connector.verifyWebhook({ headers: req.headers, rawBody })) {
    return new Response('invalid signature', { status: 401 });
  }
  const deliveryId = connector.deliveryId(req.headers);
  // Idempotency: unique index on (provider, deliveryId)
  try {
    await WebhookDelivery.create({ provider: params.provider, deliveryId, rawBody, status: 'received' });
  } catch (e: any) {
    if (e.code === 11000) return new Response('duplicate', { status: 200 });
    throw e;
  }
  await webhookQueue.add('process', { provider: params.provider, deliveryId });
  return new Response('ok', { status: 202 });   // respond fast, work happens in the worker
}
```

Rules:
1. Always respond in under a few seconds; all heavy work is queued.
2. Verify signatures with a timing-safe compare (GitHub: `X-Hub-Signature-256`, HMAC-SHA256).
3. Deduplicate by delivery ID (unique index), and make every worker job idempotent.
4. Persist raw payloads for a short retention window (e.g. 14 days, TTL index) for replay/debugging.

### External resource mapping

Every provider object is mapped to Klyro entities through one collection, `externalResources`:

```ts
{
  workspaceId, projectId,
  provider: 'github', type: 'pull_request',
  externalId: '123456789',            // provider's id
  url: 'https://github.com/org/repo/pull/42',
  title: 'Add login page', state: 'open',
  meta: { number: 42, branch: 'feat/KLY-12-login', author: 'octocat', merged: false },
  links: [{ entityType: 'task', entityId: ObjectId('...'), via: 'branch_name' }],
  lastSyncedAt
}
```

Task linking priority (from the PDF): explicit link → task key in title/PR description (`KLY-12`) → branch name → commit message.

### Reconciliation

Webhooks can be dropped. A scheduled BullMQ job (every 15 min for active projects, daily for all) calls `connector.reconcile(connection, since)` and repairs drift. Log every repair so you can measure webhook reliability.

### Token storage

Provider tokens are encrypted at rest (AES-256-GCM, key in `ENCRYPTION_KEY`), never returned to the client, and never logged. Prefer GitHub App installation tokens (short-lived, generated on demand) over stored personal tokens.
