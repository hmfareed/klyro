export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getSpEntityId, getSpAcsUrl } from '@klyro/core';

/**
 * GET /api/auth/sso/metadata
 * Returns Klyro Service Provider SAML 2.0 metadata XML.
 * IT administrators can upload this file into Okta, Azure AD, or Google Workspace.
 */
export async function GET() {
  const entityId = getSpEntityId();
  const acsUrl = getSpAcsUrl();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata"
  entityID="${entityId}">
  <md:SPSSODescriptor AuthnRequestsSigned="false" WantAssertionsSigned="true"
    protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService
      Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
      Location="${acsUrl}"
      index="1"
      isDefault="true" />
  </md:SPSSODescriptor>
  <md:Organization>
    <md:OrganizationName xml:lang="en">Klyro Developer Platform</md:OrganizationName>
    <md:OrganizationDisplayName xml:lang="en">Klyro</md:OrganizationDisplayName>
    <md:OrganizationURL xml:lang="en">https://klyro.dev</md:OrganizationURL>
  </md:Organization>
</md:EntityDescriptor>`.trim();

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/samlmetadata+xml',
      'Content-Disposition': 'inline; filename="klyro-sp-metadata.xml"',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
