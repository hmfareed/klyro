import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB, WebhookSubscription, WebhookDelivery, OrganizationMember } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import {
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookSubscriptionResponse,
  WebhookDeliveryResponse,
  WebhookStatus,
  WebhookDeliveryStatus,
} from '@klyro/types';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function maskSecret(secret: string): string {
  if (!secret) return '';
  const suffix = secret.slice(-4);
  return `whsec_••••••••${suffix}`;
}

function mapSubscriptionDoc(doc: any): WebhookSubscriptionResponse {
  const d = toJSON(doc);
  return {
    id: toId(d._id || d.id),
    organizationId: toId(d.organizationId),
    workspaceId: d.workspaceId ? toId(d.workspaceId) : undefined,
    name: d.name,
    url: d.url,
    secret: d.secret,
    secretPreview: maskSecret(d.secret),
    events: Array.isArray(d.events) ? d.events : [],
    status: d.status || 'active',
    consecutiveFailures: typeof d.consecutiveFailures === 'number' ? d.consecutiveFailures : 0,
    lastDeliveredAt: d.lastDeliveredAt ? new Date(d.lastDeliveredAt).toISOString() : undefined,
    createdBy: toId(d.createdBy),
    createdAt: new Date(d.createdAt || Date.now()).toISOString(),
    updatedAt: new Date(d.updatedAt || Date.now()).toISOString(),
  };
}

function mapDeliveryDoc(doc: any): WebhookDeliveryResponse {
  const d = toJSON(doc);
  return {
    id: toId(d._id || d.id),
    subscriptionId: toId(d.subscriptionId),
    organizationId: toId(d.organizationId),
    event: d.event,
    payload: d.payload,
    statusCode: d.statusCode ?? undefined,
    durationMs: d.durationMs ?? undefined,
    attempt: d.attempt || 1,
    maxAttempts: d.maxAttempts || 5,
    status: d.status || 'pending',
    responseBody: d.responseBody ?? undefined,
    error: d.error ?? undefined,
    nextRetryAt: d.nextRetryAt ? new Date(d.nextRetryAt).toISOString() : undefined,
    createdAt: new Date(d.createdAt || Date.now()).toISOString(),
  };
}

export function generateWebhookSecret(): string {
  return 'whsec_' + crypto.randomBytes(24).toString('hex');
}

export function computeWebhookSignature(secret: string, payloadString: string): string {
  return crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
}

export async function assertOrgAdminOrOwner(userId: string, organizationId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const membership = await OrganizationMember.findOne({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
      role: { $in: ['owner', 'admin'] },
    }).lean();

    if (!membership) {
      throw new Error('Forbidden: only organization owners and admins can manage webhooks.');
    }
  } else {
    let isPermitted = false;
    for (const [, m] of devStore.organizationMembers.entries()) {
      if (
        toId(m.organizationId) === organizationId &&
        toId(m.userId) === userId &&
        (m.role === 'owner' || m.role === 'admin')
      ) {
        isPermitted = true;
        break;
      }
    }
    if (!isPermitted && devStore.organizationMembers.size > 0) {
      throw new Error('Forbidden: only organization owners and admins can manage webhooks.');
    }
  }
}


export async function createWebhookSubscription(
  organizationId: string,
  userId: string,
  input: CreateWebhookInput
): Promise<WebhookSubscriptionResponse> {
  const secret = input.secret?.trim() || generateWebhookSecret();
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const sub = await WebhookSubscription.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      workspaceId: input.workspaceId ? new mongoose.Types.ObjectId(input.workspaceId) : null,
      name: input.name.trim(),
      url: input.url.trim(),
      secret,
      events: input.events,
      status: 'active',
      consecutiveFailures: 0,
      createdBy: new mongoose.Types.ObjectId(userId),
    });
    return mapSubscriptionDoc(sub);
  } else {
    const id = `wh-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const sub = {
      _id: id,
      id,
      organizationId,
      workspaceId: input.workspaceId || null,
      name: input.name.trim(),
      url: input.url.trim(),
      secret,
      events: input.events,
      status: 'active' as WebhookStatus,
      consecutiveFailures: 0,
      lastDeliveredAt: null,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };
    devStore.webhooks.set(id, sub);
    return mapSubscriptionDoc(sub);
  }
}

export async function getOrgWebhooks(
  organizationId: string
): Promise<WebhookSubscriptionResponse[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const list = await WebhookSubscription.find({
      organizationId: new mongoose.Types.ObjectId(organizationId),
    })
      .sort({ createdAt: -1 })
      .lean();
    return list.map(mapSubscriptionDoc);
  } else {
    const result: WebhookSubscriptionResponse[] = [];
    for (const [, w] of devStore.webhooks.entries()) {
      if (toId(w.organizationId) === organizationId) {
        result.push(mapSubscriptionDoc(w));
      }
    }
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result;
  }
}

export async function getWebhookById(
  webhookId: string
): Promise<WebhookSubscriptionResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sub = await WebhookSubscription.findById(webhookId).lean();
    if (!sub) throw new Error('Webhook subscription not found');
    return mapSubscriptionDoc(sub);
  } else {
    const sub = devStore.webhooks.get(webhookId);
    if (!sub) throw new Error('Webhook subscription not found');
    return mapSubscriptionDoc(sub);
  }
}

export async function updateWebhook(
  webhookId: string,
  userId: string,
  input: UpdateWebhookInput
): Promise<WebhookSubscriptionResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sub = await WebhookSubscription.findById(webhookId);
    if (!sub) throw new Error('Webhook subscription not found');

    if (input.name !== undefined) sub.name = input.name.trim();
    if (input.url !== undefined) sub.url = input.url.trim();
    if (input.secret !== undefined) sub.secret = input.secret.trim();
    if (input.events !== undefined) sub.events = input.events;
    if (input.status !== undefined) {
      sub.status = input.status;
      if (input.status === 'active') sub.consecutiveFailures = 0;
    }

    await sub.save();
    return mapSubscriptionDoc(sub);
  } else {
    const sub = devStore.webhooks.get(webhookId);
    if (!sub) throw new Error('Webhook subscription not found');

    if (input.name !== undefined) sub.name = input.name.trim();
    if (input.url !== undefined) sub.url = input.url.trim();
    if (input.secret !== undefined) sub.secret = input.secret.trim();
    if (input.events !== undefined) sub.events = input.events;
    if (input.status !== undefined) {
      sub.status = input.status;
      if (input.status === 'active') sub.consecutiveFailures = 0;
    }
    sub.updatedAt = new Date();

    devStore.webhooks.set(webhookId, sub);
    return mapSubscriptionDoc(sub);
  }
}

export async function deleteWebhook(
  webhookId: string,
  userId: string
): Promise<{ success: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await WebhookDelivery.deleteMany({ subscriptionId: new mongoose.Types.ObjectId(webhookId) });
    await WebhookSubscription.findByIdAndDelete(webhookId);
    return { success: true };
  } else {
    devStore.webhooks.delete(webhookId);
    for (const [id, d] of devStore.webhookDeliveries.entries()) {
      if (toId(d.subscriptionId) === webhookId) {
        devStore.webhookDeliveries.delete(id);
      }
    }
    return { success: true };
  }
}

export async function getWebhookDeliveries(
  webhookId: string,
  limit = 50
): Promise<WebhookDeliveryResponse[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const list = await WebhookDelivery.find({
      subscriptionId: new mongoose.Types.ObjectId(webhookId),
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return list.map(mapDeliveryDoc);
  } else {
    const result: WebhookDeliveryResponse[] = [];
    for (const [, d] of devStore.webhookDeliveries.entries()) {
      if (toId(d.subscriptionId) === webhookId) {
        result.push(mapDeliveryDoc(d));
      }
    }
    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result.slice(0, limit);
  }
}

export async function executeWebhookDelivery(
  subscription: any,
  event: string,
  payload: any,
  attempt = 1
): Promise<WebhookDeliveryResponse> {
  const subId = toId(subscription._id || subscription.id);
  const orgId = toId(subscription.organizationId);
  const deliveryId = `del-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const startTime = Date.now();

  const payloadString = JSON.stringify({
    id: deliveryId,
    event,
    createdAt: new Date().toISOString(),
    data: payload,
  });

  const signature = computeWebhookSignature(subscription.secret, payloadString);

  let statusCode: number | null = null;
  let responseBody: string | null = null;
  let deliveryError: string | null = null;
  let deliveryStatus: WebhookDeliveryStatus = 'pending';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

    const res = await fetch(subscription.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Klyro-Event': event,
        'X-Klyro-Delivery': deliveryId,
        'X-Klyro-Signature': `sha256=${signature}`,
        'User-Agent': 'Klyro-Webhooks/1.0',
      },
      body: payloadString,
      signal: controller.signal,
    });
    clearTimeout(timeout);

    statusCode = res.status;
    const text = await res.text();
    responseBody = text.slice(0, 1000); // Keep first 1KB

    if (res.ok) {
      deliveryStatus = 'success';
    } else {
      deliveryStatus = attempt < 5 ? 'retrying' : 'failed';
      deliveryError = `HTTP ${res.status}: ${text.slice(0, 200)}`;
    }
  } catch (err: any) {
    deliveryStatus = attempt < 5 ? 'retrying' : 'failed';
    deliveryError = err.message || 'Network request failed';
  }

  const durationMs = Date.now() - startTime;
  const nextRetryAt =
    deliveryStatus === 'retrying' ? new Date(Date.now() + Math.pow(2, attempt) * 10000) : null;

  // Persist delivery record & update subscription metrics
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const delivery = await WebhookDelivery.create({
      subscriptionId: new mongoose.Types.ObjectId(subId),
      organizationId: new mongoose.Types.ObjectId(orgId),
      event,
      payload,
      statusCode,
      durationMs,
      attempt,
      maxAttempts: 5,
      status: deliveryStatus,
      responseBody,
      error: deliveryError,
      nextRetryAt,
    });

    // Update subscription consecutive failures
    if (deliveryStatus === 'success') {
      await WebhookSubscription.findByIdAndUpdate(subId, {
        $set: { consecutiveFailures: 0, lastDeliveredAt: new Date() },
      });
    } else {
      const updatedSub = await WebhookSubscription.findByIdAndUpdate(
        subId,
        { $inc: { consecutiveFailures: 1 } },
        { new: true }
      );
      if (updatedSub && updatedSub.consecutiveFailures >= 10 && updatedSub.status === 'active') {
        updatedSub.status = 'failing';
        await updatedSub.save();
      }
    }

    return mapDeliveryDoc(delivery);
  } else {
    const deliveryObj = {
      _id: deliveryId,
      id: deliveryId,
      subscriptionId: subId,
      organizationId: orgId,
      event,
      payload,
      statusCode,
      durationMs,
      attempt,
      maxAttempts: 5,
      status: deliveryStatus,
      responseBody,
      error: deliveryError,
      nextRetryAt,
      createdAt: new Date(),
    };

    devStore.webhookDeliveries.set(deliveryId, deliveryObj);

    // Update dev store subscription
    const sub = devStore.webhooks.get(subId);
    if (sub) {
      if (deliveryStatus === 'success') {
        sub.consecutiveFailures = 0;
        sub.lastDeliveredAt = new Date();
      } else {
        sub.consecutiveFailures = (sub.consecutiveFailures || 0) + 1;
        if (sub.consecutiveFailures >= 10 && sub.status === 'active') {
          sub.status = 'failing';
        }
      }
      devStore.webhooks.set(subId, sub);
    }

    return mapDeliveryDoc(deliveryObj);
  }
}

export async function dispatchWebhookEvent(
  event: string,
  payload: any,
  organizationId?: string,
  workspaceId?: string
): Promise<{ dispatchedCount: number }> {
  const mongoOk = await isMongoAvailable();
  let subscriptions: any[] = [];

  if (mongoOk) {
    await connectDB();
    const filter: any = { status: { $ne: 'inactive' } };
    if (organizationId) {
      filter.organizationId = new mongoose.Types.ObjectId(organizationId);
    }
    subscriptions = await WebhookSubscription.find(filter).lean();
  } else {
    for (const [, s] of devStore.webhooks.entries()) {
      if (s.status !== 'inactive') {
        if (!organizationId || toId(s.organizationId) === organizationId) {
          subscriptions.push(s);
        }
      }
    }
  }

  // Filter subscriptions matching the event
  const matchingSubs = subscriptions.filter((s) => {
    const events: string[] = Array.isArray(s.events) ? s.events : [];
    if (events.includes('*')) return true;
    if (events.includes(event)) return true;
    const [prefix] = event.split('.');
    if (events.includes(`${prefix}.*`)) return true;
    return false;
  });

  // Dispatch asynchronously without blocking caller
  for (const sub of matchingSubs) {
    executeWebhookDelivery(sub, event, payload, 1).catch((err) => {
      console.error(`[webhook] Failed to dispatch ${event} to ${sub.url}:`, err);
    });
  }

  return { dispatchedCount: matchingSubs.length };
}

export async function redeliverWebhook(
  deliveryId: string,
  userId: string
): Promise<WebhookDeliveryResponse> {
  const mongoOk = await isMongoAvailable();
  let delivery: any = null;

  if (mongoOk) {
    await connectDB();
    delivery = await WebhookDelivery.findById(deliveryId).lean();
  } else {
    delivery = devStore.webhookDeliveries.get(deliveryId);
  }

  if (!delivery) throw new Error('Delivery not found');

  const sub = await getWebhookById(toId(delivery.subscriptionId));
  return executeWebhookDelivery(sub, delivery.event, delivery.payload, (delivery.attempt || 1) + 1);
}

export async function testWebhook(
  webhookId: string,
  userId: string
): Promise<WebhookDeliveryResponse> {
  const sub = await getWebhookById(webhookId);
  return executeWebhookDelivery(
    sub,
    'webhook.ping',
    {
      message: 'Klyro test webhook ping',
      timestamp: new Date().toISOString(),
      testedBy: userId,
    },
    1
  );
}
