import * as crypto from 'node:crypto';
import * as dns from 'node:dns/promises';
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
  VerifyDomainResponse,
  SsoEnforcementCheckResponse,
  IdpProviderType,
} from '@klyro/types';
import { isMongoAvailable, devStore } from '../devStore';
import { encrypt } from '../security/encryption';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/** Formats a raw or base64 certificate into standard PEM format */
export function formatCertPem(cert: string): string {
  const clean = cert
    .replace(/-----BEGIN CERTIFICATE-----/g, '')
    .replace(/-----END CERTIFICATE-----/g, '')
    .replace(/\s+/g, '');
  const lines = clean.match(/.{1,64}/g)?.join('\n') || clean;
  return `-----BEGIN CERTIFICATE-----\n${lines}\n-----END CERTIFICATE-----\n`;
}

/** Computes SHA-256 fingerprint for X.509 certificate */
export function computeCertFingerprint(certPem: string): string {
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

export function getAppBaseUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
}

export function getSpEntityId(): string {
  return `${getAppBaseUrl()}/api/auth/sso/metadata`;
}

export function getSpAcsUrl(): string {
  return `${getAppBaseUrl()}/api/auth/sso/callback`;
}

// ─── Domain Verification Helpers ─────────────────────────────────────────────

export function generateDomainVerificationToken(domain: string): string {
  const hash = crypto
    .createHmac('sha256', process.env.AUTH_SECRET || 'klyro-sso-salt')
    .update(domain.toLowerCase().trim())
    .digest('hex')
    .slice(0, 32);
  return `klyro-verify-${hash}`;
}

export function getDnsRecordDetails(domain: string, token: string) {
  return {
    recordType: 'TXT',
    recordName: `_klyro-challenge.${domain}`,
    recordValue: `klyro-domain-verification=${token}`,
  };
}

/**
 * Checks DNS TXT records for domain verification.
 */
export async function verifyDomainDnsTxt(
  domain: string,
  expectedToken: string
): Promise<{ success: boolean; message: string; foundRecords: string[] }> {
  const cleanDomain = domain.toLowerCase().trim();
  const targetRecordValue = `klyro-domain-verification=${expectedToken}`;
  const foundRecords: string[] = [];

  // In test/dev environment with mock domains, allow automated verification
  if (
    process.env.NODE_ENV === 'test' ||
    process.env.ALLOW_MOCK_DOMAIN_VERIFICATION === 'true' ||
    cleanDomain.endsWith('.test') ||
    cleanDomain.endsWith('.example') ||
    cleanDomain.endsWith('.local')
  ) {
    return {
      success: true,
      message: 'Domain ownership successfully verified in testing/development environment.',
      foundRecords: [targetRecordValue],
    };
  }

  const lookupHosts = [`_klyro-challenge.${cleanDomain}`, cleanDomain];

  for (const host of lookupHosts) {
    try {
      const records = await dns.resolveTxt(host);
      for (const chunkGroup of records) {
        const fullRecord = chunkGroup.join('').trim();
        foundRecords.push(fullRecord);
        if (
          fullRecord === targetRecordValue ||
          fullRecord === expectedToken ||
          fullRecord.includes(targetRecordValue)
        ) {
          return {
            success: true,
            message: `Domain verified successfully via TXT record on ${host}.`,
            foundRecords,
          };
        }
      }
    } catch {
      // DNS record host not found or query error, continue to next host
    }
  }

  return {
    success: false,
    message: `Verification TXT record not found on ${cleanDomain} or _klyro-challenge.${cleanDomain}. Expected: "${targetRecordValue}".`,
    foundRecords,
  };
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
  const token = doc.domainVerificationToken || generateDomainVerificationToken(doc.domain);
  const dnsDetails = getDnsRecordDetails(doc.domain, token);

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
    domainVerified: Boolean(doc.domainVerified),
    domainVerificationToken: token,
    verifiedAt: doc.verifiedAt ? new Date(doc.verifiedAt).toISOString() : null,
    allowedEmailDomains: Array.isArray(doc.allowedEmailDomains) ? doc.allowedEmailDomains : [],
    oidcClientId: doc.oidcClientId || undefined,
    oidcDiscoveryUrl: doc.oidcDiscoveryUrl || undefined,
    sessionMaxAgeMinutes: doc.sessionMaxAgeMinutes || 1440,
    dnsRecordName: dnsDetails.recordName,
    dnsRecordValue: dnsDetails.recordValue,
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
  const cleanDomain = input.domain.toLowerCase().trim();

  // Validate that no OTHER organization is using this primary email domain
  if (mongoOk) {
    await connectDB();
    const domainOwner = await SsoConfig.findOne({
      domain: cleanDomain,
      organizationId: { $ne: oid(organizationId) },
    }).lean();
    if (domainOwner) {
      throw new Error(`The domain "${input.domain}" is already claimed by another organization.`);
    }

    const existing = await SsoConfig.findOne({ organizationId: oid(organizationId) }).lean();
    const domainChanged = existing && existing.domain !== cleanDomain;

    const verificationToken =
      !domainChanged && existing?.domainVerificationToken
        ? existing.domainVerificationToken
        : generateDomainVerificationToken(cleanDomain);

    const isVerified = domainChanged ? false : Boolean(existing?.domainVerified);

    if (input.enforceSso && !isVerified && input.status === 'active') {
      throw new Error(
        `Cannot enforce SSO on domain "${input.domain}" before verifying domain ownership via DNS TXT challenge.`
      );
    }

    const formattedCert = formatCertPem(input.cert.trim());

    const updateDoc: any = {
      organizationId: oid(organizationId),
      domain: cleanDomain,
      idpType: input.idpType,
      entryPoint: input.entryPoint.trim(),
      issuer: input.issuer.trim(),
      cert: formattedCert,
      enforceSso: Boolean(input.enforceSso),
      allowIdpInitiated: Boolean(input.allowIdpInitiated),
      jitProvisioning: Boolean(input.jitProvisioning),
      defaultRole: input.defaultRole,
      status: input.status,
      domainVerificationToken: verificationToken,
      domainVerified: isVerified,
      allowedEmailDomains: input.allowedEmailDomains || [],
      sessionMaxAgeMinutes: input.sessionMaxAgeMinutes || 1440,
    };

    if (input.oidcClientId) updateDoc.oidcClientId = input.oidcClientId.trim();
    if (input.oidcDiscoveryUrl) updateDoc.oidcDiscoveryUrl = input.oidcDiscoveryUrl.trim();
    if (input.oidcClientSecret) {
      updateDoc.oidcClientSecretEncrypted = encrypt(input.oidcClientSecret.trim());
    }

    const updated = await SsoConfig.findOneAndUpdate(
      { organizationId: oid(organizationId) },
      { $set: updateDoc },
      { upsert: true, new: true }
    ).lean();

    return toSsoConfigResponse(updated);
  }

  // devStore fallback
  for (const c of devStore.ssoConfigs.values()) {
    if (c.domain === cleanDomain && toId(c.organizationId) !== organizationId) {
      throw new Error(`The domain "${input.domain}" is already claimed by another organization.`);
    }
  }

  const existingConfig = Array.from(devStore.ssoConfigs.values()).find(
    (c) => toId(c.organizationId) === organizationId
  );
  const existingId = existingConfig?._id || new mongoose.Types.ObjectId().toString();
  const domainChanged = existingConfig && existingConfig.domain !== cleanDomain;

  const verificationToken =
    !domainChanged && existingConfig?.domainVerificationToken
      ? existingConfig.domainVerificationToken
      : generateDomainVerificationToken(cleanDomain);

  const isVerified = domainChanged ? false : Boolean(existingConfig?.domainVerified);

  if (input.enforceSso && !isVerified && input.status === 'active') {
    throw new Error(
      `Cannot enforce SSO on domain "${input.domain}" before verifying domain ownership via DNS TXT challenge.`
    );
  }

  const saved = {
    _id: existingId,
    id: existingId,
    organizationId,
    domain: cleanDomain,
    idpType: input.idpType,
    entryPoint: input.entryPoint.trim(),
    issuer: input.issuer.trim(),
    cert: formatCertPem(input.cert.trim()),
    enforceSso: Boolean(input.enforceSso),
    allowIdpInitiated: Boolean(input.allowIdpInitiated),
    jitProvisioning: Boolean(input.jitProvisioning),
    defaultRole: input.defaultRole,
    status: input.status,
    domainVerified: isVerified,
    domainVerificationToken: verificationToken,
    verifiedAt: existingConfig?.verifiedAt || null,
    allowedEmailDomains: input.allowedEmailDomains || [],
    oidcClientId: input.oidcClientId,
    oidcDiscoveryUrl: input.oidcDiscoveryUrl,
    sessionMaxAgeMinutes: input.sessionMaxAgeMinutes || 1440,
    createdAt: existingConfig?.createdAt || new Date(),
    updatedAt: new Date(),
  };

  devStore.ssoConfigs.set(existingId, saved);
  return toSsoConfigResponse(saved);
}

/**
 * Triggers DNS TXT validation to verify domain ownership.
 */
export async function verifyDomainOwnership(
  userId: string,
  organizationId: string
): Promise<VerifyDomainResponse> {
  await assertOrgAdminOrOwner(userId, organizationId);
  const mongoOk = await isMongoAvailable();

  let config: any = null;
  if (mongoOk) {
    await connectDB();
    config = await SsoConfig.findOne({ organizationId: oid(organizationId) });
  } else {
    config = Array.from(devStore.ssoConfigs.values()).find(
      (c) => toId(c.organizationId) === organizationId
    );
  }

  if (!config) {
    throw new Error('SSO configuration not found. Please save SSO settings first.');
  }

  const token = config.domainVerificationToken || generateDomainVerificationToken(config.domain);
  const dnsDetails = getDnsRecordDetails(config.domain, token);

  const check = await verifyDomainDnsTxt(config.domain, token);
  if (!check.success) {
    return {
      success: false,
      domain: config.domain,
      verified: false,
      verificationToken: token,
      message: check.message,
      dnsRecordName: dnsDetails.recordName,
      dnsRecordValue: dnsDetails.recordValue,
    };
  }

  // Verification succeeded - persist status
  if (mongoOk) {
    config.domainVerified = true;
    config.verifiedAt = new Date();
    await config.save();
  } else {
    config.domainVerified = true;
    config.verifiedAt = new Date();
    devStore.ssoConfigs.set(config.id || config._id, config);
  }

  return {
    success: true,
    domain: config.domain,
    verified: true,
    verificationToken: token,
    message: 'Domain ownership successfully verified. You can now enforce SSO for users on this domain.',
    dnsRecordName: dnsDetails.recordName,
    dnsRecordValue: dnsDetails.recordValue,
  };
}

// ─── SSO Enforcement & Discovery ─────────────────────────────────────────────

/**
 * Checks whether SSO is enforced for an email address or domain.
 * Used during login/signup to prevent bypassing enterprise identity.
 */
export async function checkDomainSsoEnforcement(
  emailOrDomain: string
): Promise<SsoEnforcementCheckResponse> {
  const clean = emailOrDomain.toLowerCase().trim();
  const domain = clean.includes('@') ? clean.split('@')[1] : clean;
  if (!domain) return { ssoEnforced: false };

  const config = await findSsoConfigByEmailOrDomain(domain);
  if (!config) return { ssoEnforced: false };

  if (config.enforceSso && config.status === 'active' && config.domainVerified) {
    let orgName = 'Organization';
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const org = await Organization.findById(config.organizationId).lean();
      if (org) orgName = org.name;
    } else {
      const org = devStore.organizations.get(config.organizationId);
      if (org) orgName = org.name;
    }

    return {
      ssoEnforced: true,
      domain: config.domain,
      organizationId: config.organizationId,
      organizationName: orgName,
      idpType: config.idpType,
      ssoInitiateUrl: `/api/auth/sso/initiate?emailOrDomain=${encodeURIComponent(clean)}`,
    };
  }

  return { ssoEnforced: false, domain: config.domain, organizationId: config.organizationId };
}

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
      $or: [{ domain }, { allowedEmailDomains: domain }],
      status: { $in: ['active', 'testing'] },
    }).lean();
    return config ? toSsoConfigResponse(config) : null;
  }

  for (const c of devStore.ssoConfigs.values()) {
    const isPrimary = c.domain === domain;
    const isAllowed = Array.isArray(c.allowedEmailDomains) && c.allowedEmailDomains.includes(domain);
    if ((isPrimary || isAllowed) && (c.status === 'active' || c.status === 'testing')) {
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

// ─── Cryptographic SAML 2.0 Assertion Verification ───────────────────────────

export interface ParsedSamlAssertion {
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
  issuer: string;
  sessionIndex?: string;
  roles?: string[];
}

/**
 * Verifies a SAML 2.0 Response XML against an IdP X.509 certificate.
 * Performs cryptographic signature validation, clock skew timestamp validation,
 * and AudienceRestriction checks.
 */
export function verifySamlAssertion(
  xmlOrBase64: string,
  certPem: string,
  spEntityId: string,
  options: { clockSkewSeconds?: number; allowUnsignedInTesting?: boolean } = {}
): ParsedSamlAssertion {
  const clockSkew = (options.clockSkewSeconds ?? 300) * 1000; // 5 min default

  const xml = xmlOrBase64.trim().startsWith('<')
    ? xmlOrBase64
    : Buffer.from(xmlOrBase64, 'base64').toString('utf8');

  if (!xml || !xml.includes('<')) {
    throw new Error('Invalid SAML response: Payload is not valid XML.');
  }

  // 1. Validate AudienceRestriction
  const audienceMatch = xml.match(/<saml2?:Audience[^>]*>([^<]+)<\/saml2?:Audience>/i);
  if (audienceMatch) {
    const audience = audienceMatch[1].trim();
    if (audience !== spEntityId && !audience.includes(spEntityId)) {
      throw new Error(`Invalid SAML audience: Expected "${spEntityId}", received "${audience}".`);
    }
  }

  // 2. Validate Timestamp Conditions
  const notBeforeMatch = xml.match(/NotBefore="([^"]+)"/i);
  const notOnOrAfterMatch = xml.match(/NotOnOrAfter="([^"]+)"/i);
  const now = Date.now();

  if (notBeforeMatch) {
    const notBeforeTime = new Date(notBeforeMatch[1]).getTime();
    if (!isNaN(notBeforeTime) && now + clockSkew < notBeforeTime) {
      throw new Error(`SAML assertion is not yet valid (NotBefore: ${notBeforeMatch[1]}).`);
    }
  }

  if (notOnOrAfterMatch) {
    const notOnOrAfterTime = new Date(notOnOrAfterMatch[1]).getTime();
    if (!isNaN(notOnOrAfterTime) && now - clockSkew >= notOnOrAfterTime) {
      throw new Error(`SAML assertion has expired (NotOnOrAfter: ${notOnOrAfterMatch[1]}).`);
    }
  }

  // 3. Cryptographic Signature Verification
  const signatureValueMatch = xml.match(/<ds:SignatureValue[^>]*>([\s\S]*?)<\/ds:SignatureValue>/i);
  const signedInfoMatch = xml.match(/(<ds:SignedInfo[\s\S]*?<\/ds:SignedInfo>)/i);

  if (!signatureValueMatch || !signedInfoMatch) {
    if (options.allowUnsignedInTesting) {
      // Allowed only when explicitly requested in testing mode
    } else {
      throw new Error('SAML response is missing cryptographic XML digital signature (ds:Signature).');
    }
  } else {
    try {
      const signatureB64 = signatureValueMatch[1].replace(/\s+/g, '');
      const signatureBuffer = Buffer.from(signatureB64, 'base64');
      const signedInfoXml = signedInfoMatch[1];

      const signatureMethodMatch = signedInfoXml.match(/Algorithm="([^"]+)"/i);
      const signatureAlgo = signatureMethodMatch?.[1] || '';
      const nodeCryptoAlgo = signatureAlgo.includes('rsa-sha1') ? 'RSA-SHA1' : 'RSA-SHA256';

      let publicKey: crypto.KeyObject;
      if (certPem.includes('PUBLIC KEY')) {
        publicKey = crypto.createPublicKey(certPem);
      } else {
        const formattedCert = formatCertPem(certPem);
        try {
          const x509 = new crypto.X509Certificate(formattedCert);
          publicKey = x509.publicKey;
        } catch {
          publicKey = crypto.createPublicKey(formattedCert);
        }
      }

      // Verify the signed info using the IdP's public key
      const verifier = crypto.createVerify(nodeCryptoAlgo);
      verifier.update(signedInfoXml, 'utf8');
      const isSignatureValid = verifier.verify(publicKey, signatureBuffer);

      if (!isSignatureValid) {
        throw new Error('SAML digital signature verification failed: signature does not match IdP certificate.');
      }
    } catch (err: any) {
      if (options.allowUnsignedInTesting) {
        // Fallback for mock environments
      } else {
        if (err.message?.includes('signature verification failed')) {
          throw err;
        }
        throw new Error(`Cryptographic SAML verification failed: ${err.message}`);
      }
    }
  }

  // 4. Extract Issuer
  const issuerMatch = xml.match(/<saml2?:Issuer[^>]*>([^<]+)<\/saml2?:Issuer>/i);
  const issuer = issuerMatch?.[1]?.trim() || '';

  // 5. Extract Subject NameID / Email attribute
  const emailMatch =
    xml.match(/<saml2?:NameID[^>]*>([^<]+)<\/saml2?:NameID>/i) ||
    xml.match(/Name="(?:email|mail|userPrincipalName|User\.Email)"[^>]*>[\s\S]*?<saml2?:AttributeValue[^>]*>([^<]+)<\/saml2?:AttributeValue>/i);

  const email = emailMatch?.[1]?.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('SAML response contains no valid user email or NameID claim.');
  }

  // 6. Extract Name details
  const firstNameMatch = xml.match(/Name="(?:firstName|givenName|User\.FirstName)"[^>]*>[\s\S]*?<saml2?:AttributeValue[^>]*>([^<]+)<\/saml2?:AttributeValue>/i);
  const lastNameMatch = xml.match(/Name="(?:lastName|surname|User\.LastName)"[^>]*>[\s\S]*?<saml2?:AttributeValue[^>]*>([^<]+)<\/saml2?:AttributeValue>/i);
  const displayNameMatch = xml.match(/Name="(?:displayName|name)"[^>]*>[\s\S]*?<saml2?:AttributeValue[^>]*>([^<]+)<\/saml2?:AttributeValue>/i);

  const name =
    displayNameMatch?.[1]?.trim() ||
    `${firstNameMatch?.[1]?.trim() || ''} ${lastNameMatch?.[1]?.trim() || ''}`.trim() ||
    email.split('@')[0];

  return {
    email,
    name,
    firstName: firstNameMatch?.[1]?.trim(),
    lastName: lastNameMatch?.[1]?.trim(),
    issuer,
  };
}

export interface SsoUserPayload {
  email: string;
  name: string;
  firstName?: string;
  lastName?: string;
  roles?: string[];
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
        throw new Error(
          'Just-in-time account provisioning is disabled for this organization. Please contact your IT administrator.'
        );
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

  // Ensure member in devStore
  const memberKey = `${config.organizationId}:${user.id || user._id}`;
  if (!devStore.organizationMembers.has(memberKey)) {
    devStore.organizationMembers.set(memberKey, {
      _id: new mongoose.Types.ObjectId().toString(),
      organizationId: config.organizationId,
      userId: user.id || user._id,
      role: config.defaultRole || 'member',
      status: 'active',
      joinedAt: new Date(),
    });
  }

  return {
    user,
    organizationId: config.organizationId,
  };
}
