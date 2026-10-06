import mongoose from 'mongoose';
import { connectDB, User } from '@klyro/db';
import { isMongoAvailable, devStore, syncDevStoreFromDisk, saveDevStore, toJSON } from '../devStore';
import type { PlanId } from '../userService';

export type BillingPlan = PlanId;
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'incomplete';

export interface BillingState {
  plan: BillingPlan;
  status: SubscriptionStatus;
  currentPeriodEnd: string | null;
  inviteLimit: number | null;
  inviteesUsed: number | null;
}

/** Public billing state for the Settings plan card (no provider ids). */
export async function getBillingState(userId: string): Promise<BillingState> {
  const mongoOk = await isMongoAvailable();
  let sub: any = null;
  if (mongoOk) {
    await connectDB();
    const u = await User.findById(userId).select('subscription accountType').lean();
    sub = (u as any)?.subscription || null;
  } else {
    syncDevStoreFromDisk();
    sub = (devStore.users.get(userId) as any)?.subscription || null;
  }
  const plan: BillingPlan = sub?.plan === 'pro' || sub?.plan === 'team' ? sub.plan : 'free';
  let inviteLimit: number | null = null;
  let inviteesUsed: number | null = null;
  try {
    const { getUserAccountType, countPersonalInvitees, PERSONAL_INVITE_LIMIT } = await import('../userService');
    if ((await getUserAccountType(userId)) === 'personal') {
      inviteLimit = plan === 'free' ? PERSONAL_INVITE_LIMIT : null;
      inviteesUsed = await countPersonalInvitees(userId);
    }
  } catch {
    /* billing card degrades gracefully */
  }
  return {
    plan,
    status: sub?.status || 'active',
    currentPeriodEnd: sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toISOString() : null,
    inviteLimit,
    inviteesUsed,
  };
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/** Applied by the Stripe webhook — the ONLY writer of provider-verified plans. */
export async function applySubscriptionPayment(
  userId: string,
  input: {
    plan: BillingPlan;
    status: SubscriptionStatus;
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    currentPeriodEnd?: Date | null;
  }
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const patch: Record<string, any> = {
      'subscription.plan': input.plan,
      'subscription.status': input.status,
    };
    if (input.stripeCustomerId !== undefined) patch['subscription.stripeCustomerId'] = input.stripeCustomerId;
    if (input.stripeSubscriptionId !== undefined) patch['subscription.stripeSubscriptionId'] = input.stripeSubscriptionId;
    if (input.currentPeriodEnd !== undefined) patch['subscription.currentPeriodEnd'] = input.currentPeriodEnd;
    const user = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true }).lean();
    if (!user) throw new Error('User not found.');
    const { sanitizeUser } = await import('../auth');
    return sanitizeUser(user);
  }
  const user = devStore.users.get(userId) as any;
  if (!user) throw new Error('User not found.');
  user.subscription = {
    plan: input.plan,
    status: input.status,
    stripeCustomerId: input.stripeCustomerId ?? user.subscription?.stripeCustomerId ?? null,
    stripeSubscriptionId: input.stripeSubscriptionId ?? user.subscription?.stripeSubscriptionId ?? null,
    currentPeriodEnd: input.currentPeriodEnd ?? user.subscription?.currentPeriodEnd ?? null,
  };
  user.updatedAt = new Date();
  devStore.users.set(userId, user);
  saveDevStore();
  const { sanitizeUser } = await import('../auth');
  return sanitizeUser(user);
}

/** Looks a user up by Stripe customer id (webhook reconciliation). */
export async function getUserByStripeCustomerId(customerId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const user = await User.findOne({ 'subscription.stripeCustomerId': customerId }).lean();
    return user ? toJSON(user) : null;
  }
  for (const u of devStore.users.values()) {
    if ((u as any)?.subscription?.stripeCustomerId === customerId) return toJSON(u);
  }
  return null;
}
