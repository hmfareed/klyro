import { describe, it, expect, beforeEach } from 'vitest';
import * as crypto from 'node:crypto';
import mongoose from 'mongoose';
import { devStore } from '../../devStore';
import {
  generateDomainVerificationToken,
  getDnsRecordDetails,
  verifyDomainDnsTxt,
  updateSsoConfig,
  getSsoConfig,
  verifyDomainOwnership,
  checkDomainSsoEnforcement,
  initiateSsoRedirect,
  verifySamlAssertion,
  handleSamlAssertion,
  getSpEntityId,
} from '../ssoService';

describe('Enterprise SSO & Identity Service', () => {
  const testUserId = new mongoose.Types.ObjectId().toString();
  const testOrgId = new mongoose.Types.ObjectId().toString();
  const testDomain = 'acme-enterprise.test';

  beforeEach(() => {
    devStore.ssoConfigs.clear();
    devStore.users.clear();
    devStore.organizations.clear();
    devStore.organizationMembers.clear();

    // Seed test org & admin member
    devStore.organizations.set(testOrgId, {
      _id: testOrgId,
      id: testOrgId,
      name: 'Acme Enterprise Inc.',
      slug: 'acme-enterprise',
    });

    devStore.organizationMembers.set(`${testOrgId}:${testUserId}`, {
      _id: new mongoose.Types.ObjectId().toString(),
      organizationId: testOrgId,
      userId: testUserId,
      role: 'owner',
      status: 'active',
    });
  });

  describe('Domain Verification Token & DNS Record Spec', () => {
    it('generates consistent verification tokens for a domain', () => {
      const token1 = generateDomainVerificationToken('ACME.COM');
      const token2 = generateDomainVerificationToken('acme.com');
      expect(token1).toBe(token2);
      expect(token1).toMatch(/^klyro-verify-[a-f0-9]{32}$/);
    });

    it('generates correct DNS TXT challenge record specifications', () => {
      const token = generateDomainVerificationToken('acme.corp');
      const dns = getDnsRecordDetails('acme.corp', token);

      expect(dns.recordType).toBe('TXT');
      expect(dns.recordName).toBe('_klyro-challenge.acme.corp');
      expect(dns.recordValue).toBe(`klyro-domain-verification=${token}`);
    });

    it('verifies test and mock domains in non-production environments', async () => {
      const token = generateDomainVerificationToken('acme.test');
      const result = await verifyDomainDnsTxt('acme.test', token);
      expect(result.success).toBe(true);
    });
  });

  describe('SSO Configuration & Domain Guardrails', () => {
    const dummyCert = `-----BEGIN CERTIFICATE-----\nMIIDXTCCAkWgAwIBAgIJAP2F...dummy...\n-----END CERTIFICATE-----`;

    it('prevents enforcing SSO in active status if domain is unverified', async () => {
      await expect(
        updateSsoConfig(testUserId, testOrgId, {
          domain: testDomain,
          idpType: 'okta',
          entryPoint: 'https://idp.acme.test/sso/saml',
          issuer: 'https://idp.acme.test',
          cert: dummyCert,
          enforceSso: true,
          status: 'active',
          allowIdpInitiated: true,
          jitProvisioning: true,
          defaultRole: 'member',
          allowedEmailDomains: [],
        })
      ).rejects.toThrow(/before verifying domain ownership/i);
    });

    it('allows testing status and successfully verifies domain ownership', async () => {
      // Create initial testing config
      const initial = await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: false,
        status: 'testing',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: ['subsidiary.test'],
      });

      expect(initial.domainVerified).toBe(false);

      // Verify domain ownership via DNS challenge
      const verifyResult = await verifyDomainOwnership(testUserId, testOrgId);
      expect(verifyResult.verified).toBe(true);
      expect(verifyResult.domain).toBe(testDomain);

      // Now enforce SSO in active status
      const enforced = await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: true,
        status: 'active',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: ['subsidiary.test'],
      });

      expect(enforced.domainVerified).toBe(true);
      expect(enforced.enforceSso).toBe(true);
      expect(enforced.status).toBe('active');
    });

    it('correctly checks domain SSO enforcement during login/registration', async () => {
      // Before config: not enforced
      const unconfigured = await checkDomainSsoEnforcement('alice@acme-enterprise.test');
      expect(unconfigured.ssoEnforced).toBe(false);

      // Save verified & enforced config
      await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: false,
        status: 'testing',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: [],
      });
      await verifyDomainOwnership(testUserId, testOrgId);
      await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: true,
        status: 'active',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: [],
      });

      const enforcedCheck = await checkDomainSsoEnforcement('alice@acme-enterprise.test');
      expect(enforcedCheck.ssoEnforced).toBe(true);
      expect(enforcedCheck.organizationName).toBe('Acme Enterprise Inc.');
      expect(enforcedCheck.ssoInitiateUrl).toContain('/api/auth/sso/initiate');
    });
  });

  describe('SAML 2.0 AuthnRequest & Redirect Flow', () => {
    it('generates compliant SAML AuthnRequest redirect URLs', async () => {
      const dummyCert = `-----BEGIN CERTIFICATE-----\nMIIDXTCCAkWgAwIBAgIJAP2F...dummy...\n-----END CERTIFICATE-----`;
      await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: false,
        status: 'testing',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: [],
      });

      const redirect = await initiateSsoRedirect('alice@acme-enterprise.test', '/dashboard');
      expect(redirect.redirectUrl).toContain('https://idp.acme.test/sso/saml');
      expect(redirect.redirectUrl).toContain('SAMLRequest=');
      expect(redirect.redirectUrl).toContain('RelayState=');
      expect(redirect.state).toBeTruthy();
    });
  });

  describe('Cryptographic SAML 2.0 Assertion Verification', () => {
    // Generate an RSA 2048 keypair dynamically for cryptographic test verification
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const spEntityId = getSpEntityId();

    function createSignedSamlResponse(params: {
      email: string;
      displayName?: string;
      audience: string;
      notBefore?: string;
      notOnOrAfter?: string;
    }): string {
      const issueInstant = new Date().toISOString();
      const notBefore = params.notBefore || new Date(Date.now() - 60000).toISOString();
      const notOnOrAfter = params.notOnOrAfter || new Date(Date.now() + 300000).toISOString();

      const signedInfoXml = `<ds:SignedInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><ds:Reference URI="#_assertion1"><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><ds:DigestValue>mockDigest==</ds:DigestValue></ds:Reference></ds:SignedInfo>`;

      // Sign the SignedInfo using the private key
      const signer = crypto.createSign('RSA-SHA256');
      signer.update(signedInfoXml, 'utf8');
      const signatureValue = signer.sign(privateKey, 'base64');

      return `
<samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" ID="_resp1" Version="2.0" IssueInstant="${issueInstant}">
  <saml:Issuer xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion">https://idp.acme.test</saml:Issuer>
  <ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#">
    ${signedInfoXml}
    <ds:SignatureValue>${signatureValue}</ds:SignatureValue>
  </ds:Signature>
  <saml:Assertion xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="_assertion1" IssueInstant="${issueInstant}" Version="2.0">
    <saml:Issuer>https://idp.acme.test</saml:Issuer>
    <saml:Subject>
      <saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">${params.email}</saml:NameID>
    </saml:Subject>
    <saml:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}">
      <saml:AudienceRestriction>
        <saml:Audience>${params.audience}</saml:Audience>
      </saml:AudienceRestriction>
    </saml:Conditions>
    <saml:AttributeStatement>
      <saml:Attribute Name="displayName">
        <saml:AttributeValue>${params.displayName || 'Jane Doe'}</saml:AttributeValue>
      </saml:Attribute>
    </saml:AttributeStatement>
  </saml:Assertion>
</samlp:Response>`.trim();
    }

    it('verifies a validly signed SAML 2.0 assertion and extracts claims', () => {
      const xml = createSignedSamlResponse({
        email: 'jane@acme-enterprise.test',
        displayName: 'Jane Doe',
        audience: spEntityId,
      });

      const parsed = verifySamlAssertion(xml, publicKey, spEntityId);
      expect(parsed.email).toBe('jane@acme-enterprise.test');
      expect(parsed.name).toBe('Jane Doe');
      expect(parsed.issuer).toBe('https://idp.acme.test');
    });

    it('rejects an expired SAML assertion', () => {
      const expiredXml = createSignedSamlResponse({
        email: 'jane@acme-enterprise.test',
        audience: spEntityId,
        notOnOrAfter: new Date(Date.now() - 600000).toISOString(), // 10 minutes ago
      });

      expect(() => verifySamlAssertion(expiredXml, publicKey, spEntityId, { clockSkewSeconds: 60 })).toThrow(
        /expired/i
      );
    });

    it('rejects an assertion with mismatched audience restriction', () => {
      const wrongAudienceXml = createSignedSamlResponse({
        email: 'jane@acme-enterprise.test',
        audience: 'https://another-sp.example.com',
      });

      expect(() => verifySamlAssertion(wrongAudienceXml, publicKey, spEntityId)).toThrow(
        /Invalid SAML audience/i
      );
    });

    it('rejects tampered signatures or wrong certificates', () => {
      const xml = createSignedSamlResponse({
        email: 'jane@acme-enterprise.test',
        audience: spEntityId,
      });

      // Different key pair
      const otherPair = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
      });

      expect(() => verifySamlAssertion(xml, otherPair.publicKey, spEntityId)).toThrow(
        /signature verification failed/i
      );
    });
  });

  describe('Just-In-Time (JIT) Provisioning', () => {
    const dummyCert = `-----BEGIN CERTIFICATE-----\nMIIDXTCCAkWgAwIBAgIJAP2F...dummy...\n-----END CERTIFICATE-----`;

    it('provisions new user and attaches them to the organization on first SSO login', async () => {
      await updateSsoConfig(testUserId, testOrgId, {
        domain: testDomain,
        idpType: 'okta',
        entryPoint: 'https://idp.acme.test/sso/saml',
        issuer: 'https://idp.acme.test',
        cert: dummyCert,
        enforceSso: false,
        status: 'testing',
        allowIdpInitiated: true,
        jitProvisioning: true,
        defaultRole: 'member',
        allowedEmailDomains: [],
      });

      const { user, organizationId } = await handleSamlAssertion(
        {
          email: 'newuser@acme-enterprise.test',
          name: 'New Corporate User',
        },
        testDomain
      );

      expect(user.email).toBe('newuser@acme-enterprise.test');
      expect(user.name).toBe('New Corporate User');
      expect(organizationId).toBe(testOrgId);

      // Verify membership exists
      const memberKey = `${testOrgId}:${user.id || user._id}`;
      const membership = devStore.organizationMembers.get(memberKey);
      expect(membership).toBeTruthy();
      expect(membership.role).toBe('member');
    });
  });
});
