import * as crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  connectDB,
  SsoConfig,
  Organization,
  OrganizationMember,
  User,
} from '@klyro/db';
import type {
  UpdateSsoConfigInput,
  SsoConfigResponse,
  IdpProviderType,
} from '@klyro/types';
import { isMongoAvailable, devStore } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function computeCertFingerprint(certPem: string): string {
  try {
    const clean = certPem
      .replace(/-----BEGIN CERTIFICATE-----/g, '')
      .replace(/-----END CERTIFICATE-----/g, '')
      .replace(/\s+/g, '');
    const buffer = Buffer.from(clean, 'base64');
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    return hash.match(/.{1,2}/g)?.join(':').toUpperCase() || 'UNKNOWN';
  } catch {
    return 'INVALID_CERT';
  }
}

function getAppBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
}

export function getSpEntityId(): string {
  return `${getAppBaseUrl()}/api/auth/sso/metadata`;
}

export function getSpAcsUrl(): string {
  return `${getAppBaseUrl()}/api/auth/sso/callback`;
}

// ─── Authorization helper ─────────────────────────────────────────────────────

async function assertOrgAdminOrOwner(userId: string, organizationId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const mem = await OrganizationMember.findOne({
      organizationId: oid(organizationId),
      userId: oid(userId),
      status: 'active',
      role: { $in: ['owner', 'admin'] },
    }).lean();
    if (!mem) throw new Error('Forbidden: only organization owners and admins can configure SSO.');
  } else {
    let allowed = false;
    for (const m of devStore.organizationMembers.values()) {
      if (
        toId(m.organizationId) === organizationId &&
        toId(m.userId) === userId &&
        m.status === 'active' &&
        (m.role === 'owner' || m.role === 'admin')
      ) {
        allowed = true;
        break;
      }
    }
    if (!allowed) throw new Error('Forbidden: only organization owners and admins can configure SSO.');
  }
}

// ─── Serializer ───────────────────────────────────────────────────────────────

function toSsoConfigResponse(doc: any): SsoConfigResponse {
  return {
    id: toId(doc._id || doc.id),
    organizationId: toId(doc.organizationId),
    domain: doc.domain,
    idpType: doc.idpType as IdpProviderType,
    entryPoint: doc.entryPoint,
    issuer: doc.issuer,
    certFingerprint: doc.cert ? computeCertFingerprint(doc.cert) : undefined,
    enforceSso: Boolean(doc.enforceSso),
    allowIdpInitiated: Boolean(doc.allowIdpInitiated ?? true),
    jitProvisioning: Boolean(doc.jitProvisioning ?? true),
    defaultRole: doc.defaultRole || 'member',
    status: doc.status || 'testing',
    spEntityId: getSpEntityId(),
    spAcsUrl: getSpAcsUrl(),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

// ─── Configuration CRUD ───────────────────────────────────────────────────────

/**
 * Gets the SSO / SAML configuration for an organization.
 */
export async function getSsoConfig(
  userId: string,
  organizationId: string
): Promise<SsoConfigResponse | null> {
  await assertOrgAdminOrOwner(userId, organizationId);
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const config = await SsoConfig.findOne({ organizationId: oid(organizationId) }).lean();
    return config ? toSsoConfigResponse(config) : null;
  }

  for (const c of devStore.ssoConfigs.values()) {
    if (toId(c.organizationId) === organizationId) {
      return toSsoConfigResponse(c);
    }
  }
  return null;
}

/**
 * Creates or updates the SSO / SAML configuration for an organization.
 */
export async function updateSsoConfig(
  userId: string,
  organizationId: string,
  input: UpdateSsoConfigInput
): Promise<SsoConfigResponse> {
  await assertOrgAdminOrOwner(userId, organizationId);
  const mongoOk = await isMongoAvailable();

  // Validate that no OTHER organization is using this email domain
  if (mongoOk) {
    await connectDB();
    const domainOwner = await SsoConfig.findOne({
      domain: input.domain.toLowerCase().trim(),
      organizationId: { $ne: oid(organizationId) },
    }).lean();
    if (domainOwner) {
      throw new Error(`The domain "${input.domain}" is already claimed by another organization.`);
    }

    const updated = await SsoConfig.findOneAndUpdate(
      { organizationId: oid(organizationId) },
      {
        $set: {
          organizationId: oid(organizationId),
          domain: input.domain.toLowerCase().trim(),
          idpType: input.idpType,
          entryPoint: input.entryPoint.trim(),
          issuer: input.issuer.trim(),
          cert: input.cert.trim(),
          enforceSso: Boolean(input.enforceSso),
          allowIdpInitiated: Boolean(input.allowIdpInitiated),
          jitProvisioning: Boolean(input.jitProvisioning),
          defaultRole: input.defaultRole,
          status: input.status,
        },
      },
      { upsert: true, new: true }
    ).lean();

    return toSsoConfigResponse(updated);
  }

  // devStore fallback
  for (const c of devStore.ssoConfigs.values()) {
    if (c.domain === input.domain.toLowerCase().trim() && toId(c.organizationId) !== organizationId) {
      throw new Error(`The domain "${input.domain}" is already claimed by another organization.`);
    }
  }

  const existingId = Array.from(devStore.ssoConfigs.values()).find(
    (c) => toId(c.organizationId) === organizationId
  )?._id || new mongoose.Types.ObjectId().toString();

  const saved = {
    _id: existingId,
    id: existingId,
    organizationId,
    domain: input.domain.toLowerCase().trim(),
    idpType: input.idpType,
    entryPoint: input.entryPoint.trim(),
    issuer: input.issuer.trim(),
    cert: input.cert.trim(),
    enforceSso: Boolean(input.enforceSso),
    allowIdpInitiated: Boolean(input.allowIdpInitiated),
    jitProvisioning: Boolean(input.jitProvisioning),
    defaultRole: input.defaultRole,
    status: input.status,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.ssoConfigs.set(existingId, saved);
  return toSsoConfigResponse(saved);
}

// ─── SSO Authentication Flow ──────────────────────────────────────────────────

/**
 * Finds an active/testing SSO configuration by user email or domain name.
 */
export async function findSsoConfigByEmailOrDomain(
  emailOrDomain: string
): Promise<SsoConfigResponse | null> {
  const clean = emailOrDomain.toLowerCase().trim();
  const domain = clean.includes('@') ? clean.split('@')[1] : clean;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const config = await SsoConfig.findOne({
      domain,
      status: { $in: ['active', 'testing'] },
    }).lean();
    return config ? toSsoConfigResponse(config) : null;
  }

  for (const c of devStore.ssoConfigs.values()) {
    if (c.domain === domain && (c.status === 'active' || c.status === 'testing')) {
      return toSsoConfigResponse(c);
    }
  }
  return null;
}

/**
 * Initiates the SAML SSO flow by generating the RelayState and redirect URL.
 */
export async function initiateSsoRedirect(
  emailOrDomain: string,
  redirectUrl: string = '/workspace'
): Promise<{ redirectUrl: string; state: string; config: SsoConfigResponse }> {
  const config = await findSsoConfigByEmailOrDomain(emailOrDomain);
  if (!config) {
    throw new Error('No Single Sign-On (SSO) configuration found for this domain.');
  }

  // Generate a cryptographically random state token
  const state = crypto.randomBytes(24).toString('hex');
  const targetAcs = getSpAcsUrl();
  const spEntityId = getSpEntityId();

  // Construct standard SAML AuthnRequest parameters
  const samlRequestXml = `
<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"
  ID="_${crypto.randomUUID()}"
  Version="2.0"
  IssueInstant="${new Date().toISOString()}"
  Destination="${config.entryPoint}"
  AssertionConsumerServiceURL="${targetAcs}">
  <saml:Issuer xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion">${spEntityId}</saml:Issuer>
</samlp:AuthnRequest>`.trim();

  const deflated = Buffer.from(samlRequestXml, 'utf8').toString('base64');

  const ssoUrl = new URL(config.entryPoint);
  ssoUrl.searchParams.set('SAMLRequest', deflated);
  ssoUrl.searchParams.set('RelayState', `${state}:${encodeURIComponent(redirectUrl)}`);

  return {
    redirectUrl: ssoUrl.toString(),
    state,
    config,
  };
}

export interface SsoUserPayload {
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
}

/**
 * Handles incoming SAML assertion callback (ACS endpoint).
 * Verifies domain, JIT-provisions the user if needed, and links to organization.
 */
export async function handleSamlAssertion(
  payload: SsoUserPayload,
  domain: string
): Promise<{ user: any; organizationId: string }> {
  const email = payload.email.toLowerCase().trim();
  const config = await findSsoConfigByEmailOrDomain(domain);
  if (!config) {
    throw new Error(`SSO configuration not found for domain "${domain}".`);
  }

  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    let user = await User.findOne({ email });

    if (!user) {
      if (!config.jitProvisioning) {
        throw new Error('Just-in-time account provisioning is disabled for this organization. Please contact your IT administrator.');
      }

      // Generate a clean username from email
      const baseUsername = email.split('@')[0].replace(/[^a-z0-9_-]/gi, '').toLowerCase();
      let username = baseUsername;
      let counter = 1;
      while (await User.findOne({ username })) {
        username = `${baseUsername}${counter++}`;
      }

      user = await User.create({
        email,
        username,
        name: payload.name || `${payload.firstName || ''} ${payload.lastName || ''}`.trim() || baseUsername,
        emailVerifiedAt: new Date(),
        onboardingCompleted: true,
        tokenVersion: 1,
        platformRole: 'user',
        status: 'active',
      });
    }

    // Ensure member of the organization
    const existingMember = await OrganizationMember.findOne({
      organizationId: oid(config.organizationId),
      userId: user._id,
    });

    if (!existingMember) {
      await OrganizationMember.create({
        organizationId: oid(config.organizationId),
        userId: user._id,
        role: config.defaultRole || 'member',
        status: 'active',
        joinedAt: new Date(),
      });
    }

    return {
      user: user.toObject(),
      organizationId: config.organizationId,
    };
  }

  // devStore fallback
  let user: any = Array.from(devStore.users.values()).find((u) => u.email === email);
  if (!user) {
    const id = new mongoose.Types.ObjectId().toString();
    const baseUsername = email.split('@')[0].replace(/[^a-z0-9_-]/gi, '').toLowerCase();
    user = {
      _id: id,
      id,
      email,
      username: baseUsername,
      name: payload.name || baseUsername,
      emailVerifiedAt: new Date(),
      onboardingCompleted: true,
      tokenVersion: 1,
      platformRole: 'user',
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.users.set(id, user);
  }

  return {
    user,
    organizationId: config.organizationId,
  };
}
