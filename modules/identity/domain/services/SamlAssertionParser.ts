/**
 * SAML Assertion Parser
 *
 * Parses and cryptographically verifies SAML 2.0 responses/assertions:
 * - Rejects XML DTD/ENTITY declarations (XXE defense)
 * - Verifies XML Digital Signature (<ds:Signature>) against the pinned IdP X.509 certificate
 * - Verifies SHA-256/384/512 digest over the referenced element (anti-tampering & anti-XSW)
 * - Extracts all user claims exclusively from the verified signed <Assertion> element
 * - Strictly enforces Issuer, Status, Conditions NotBefore/NotOnOrAfter attributes,
 *   AudienceRestriction, Recipient/Destination, and assertion ID replay protection
 */

import crypto from 'crypto';
import { SamlAssertionError } from '../../domain/errors/SsoErrors';
import { SamlProvider, SamlAttributeMapping } from '../../domain/entities/SamlProvider';

export interface SamlAssertionResult {
  assertionId?: string;
  nameId: string;
  nameIdFormat: string;
  attributes: Record<string, string>;
  issuer: string;
  notBefore: Date;
  notOnOrAfter: Date;
  sessionIndex?: string;
}

export interface SamlUserInfo {
  email: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  externalId: string;
  rawAttributes: Record<string, string>;
}

const ALLOWED_SIGNATURE_ALGORITHMS: Record<string, string> = {
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256': 'RSA-SHA256',
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha384': 'RSA-SHA384',
  'http://www.w3.org/2001/04/xmldsig-more#rsa-sha512': 'RSA-SHA512',
  'http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256': 'SHA256',
  'http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha384': 'SHA384',
  'http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha512': 'SHA512',
};

const ALLOWED_DIGEST_ALGORITHMS: Record<string, string> = {
  'http://www.w3.org/2001/04/xmlenc#sha256': 'sha256',
  'http://www.w3.org/2001/04/xmldsig-more#sha384': 'sha384',
  'http://www.w3.org/2001/04/xmlenc#sha512': 'sha512',
};

const SAML_STATUS_SUCCESS = 'urn:oasis:names:tc:SAML:2.0:status:Success';
const CLOCK_SKEW_MS = 60_000; // 1 minute clock skew tolerance
const MAX_REPLAY_CACHE_SIZE = 10_000;

export class SamlAssertionParser {
  /** Bounded replay cache mapping assertion ID -> expiry epoch ms */
  private readonly seenAssertionIds = new Map<string, number>();

  /**
   * Decode, cryptographically verify, and parse a base64-encoded SAML 2.0 response.
   */
  parse(samlResponse: string, provider: SamlProvider): SamlAssertionResult {
    const xml = this.decodeBase64Xml(samlResponse);

    // 1. Reject DTD / external entity declarations (XXE)
    if (/<!DOCTYPE\b|<!ENTITY\b/i.test(xml)) {
      throw new SamlAssertionError('XML DTD and entity declarations are not permitted');
    }

    // 2. Verify SAML Response status & destination (when wrapped in a Response)
    this.validateResponseEnvelope(xml, provider);

    // 3. Cryptographically verify the XML Digital Signature against the pinned IdP certificate
    //    and return ONLY the verified signed <Assertion> element (anti-XSW).
    const signedAssertionXml = this.verifySignatureAndExtractAssertion(xml, provider.certificate);

    // 4. Parse claims strictly from the verified signed assertion
    const assertionId = this.extractTagAttribute(signedAssertionXml, 'Assertion', 'ID');
    const nameId = this.extractValue(signedAssertionXml, 'NameID');
    if (!nameId) throw new SamlAssertionError('NameID not found in assertion');

    const nameIdFormat = this.extractTagAttribute(signedAssertionXml, 'NameID', 'Format') || 'unspecified';
    const issuer = this.extractValue(signedAssertionXml, 'Issuer') || '';
    const sessionIndex = this.extractTagAttribute(signedAssertionXml, 'AuthnStatement', 'SessionIndex');

    // 5. Strict Issuer validation
    if (!issuer || issuer !== provider.entityId) {
      throw new SamlAssertionError('SAML issuer mismatch');
    }

    // 6. Strict Conditions NotBefore / NotOnOrAfter attribute validation
    const { notBefore, notOnOrAfter } = this.validateTimeConditions(signedAssertionXml);

    // 7. AudienceRestriction & Recipient validation
    this.validateAudienceAndRecipient(signedAssertionXml, provider);

    // 8. Assertion replay protection
    if (assertionId) {
      this.checkAndRecordReplay(assertionId, notOnOrAfter.getTime() + CLOCK_SKEW_MS);
    }

    const attributes = this.extractAttributes(signedAssertionXml);

    return {
      assertionId,
      nameId,
      nameIdFormat,
      attributes,
      issuer,
      notBefore,
      notOnOrAfter,
      sessionIndex,
    };
  }

  /**
   * Map SAML assertion attributes to user info using the provider's attribute mapping.
   */
  mapToUserInfo(assertion: SamlAssertionResult, mapping: SamlAttributeMapping): SamlUserInfo {
    const attrs = assertion.attributes;

    const email = attrs[mapping.email] || assertion.nameId;
    if (!email) throw new SamlAssertionError('Email not found in SAML assertion');

    return {
      email,
      firstName: attrs[mapping.firstName],
      lastName: attrs[mapping.lastName],
      displayName: attrs[mapping.displayName],
      externalId: assertion.nameId,
      rawAttributes: attrs,
    };
  }

  /**
   * Generate a SAML AuthnRequest XML for redirect binding.
   */
  generateAuthnRequest(provider: SamlProvider, requestId: string): string {
    const issueInstant = new Date().toISOString();
    const assertionConsumerServiceUrl = provider.acsUrl;
    const entityId = provider.spEntityId;

    return `<samlp:AuthnRequest xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="${requestId}" Version="2.0" IssueInstant="${issueInstant}" Destination="${provider.ssoUrl}" AssertionConsumerServiceURL="${assertionConsumerServiceUrl}" ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:${provider.binding === 'post' ? 'HTTP-POST' : 'HTTP-Redirect'}"><saml:Issuer>${entityId}</saml:Issuer><samlp:NameIDPolicy Format="urn:oasis:names:tc:SAML:1.1:nameid-format:${provider.nameIdFormat}" AllowCreate="true"/></samlp:AuthnRequest>`;
  }

  /**
   * Create a redirect URL for SAML SSO with the AuthnRequest as a query parameter.
   */
  createRedirectUrl(provider: SamlProvider, requestId: string): string {
    const request = this.generateAuthnRequest(provider, requestId);
    const encoded = Buffer.from(request).toString('base64');
    const separator = provider.ssoUrl.includes('?') ? '&' : '?';
    return `${provider.ssoUrl}${separator}SAMLRequest=${encodeURIComponent(encoded)}`;
  }

  private decodeBase64Xml(samlResponse: string): string {
    const cleaned = samlResponse.replace(/\s+/g, '');
    if (!cleaned || cleaned.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
      throw new SamlAssertionError('Invalid base64 encoding');
    }
    const xml = Buffer.from(cleaned, 'base64').toString('utf-8').replace(/\r\n/g, '\n');
    if (!xml.includes('<saml:Assertion') && !xml.includes('<Assertion')) {
      throw new SamlAssertionError('No SAML assertion found in response');
    }
    return xml;
  }

  private validateResponseEnvelope(xml: string, provider: SamlProvider): void {
    const statusValue = this.extractTagAttribute(xml, 'StatusCode', 'Value');
    if (statusValue && statusValue !== SAML_STATUS_SUCCESS) {
      throw new SamlAssertionError(`SAML response status is not Success (${statusValue})`);
    }

    const destination = this.extractTagAttribute(xml, 'Response', 'Destination');
    if (destination && destination !== provider.acsUrl) {
      throw new SamlAssertionError('SAML Response Destination does not match ACS URL');
    }
  }

  private resolveXmlSignatureAlgorithms(signedInfoXml: string): { sigAlgorithm: string; digestAlgorithm: string } {
    const sigMethodUri = this.extractTagAttribute(signedInfoXml, 'SignatureMethod', 'Algorithm');
    const sigAlgorithm = sigMethodUri ? ALLOWED_SIGNATURE_ALGORITHMS[sigMethodUri] : undefined;
    if (!sigAlgorithm) throw new SamlAssertionError(`Unsupported or missing XML signature algorithm: ${sigMethodUri ?? 'none'}`);

    const digestMethodUri = this.extractTagAttribute(signedInfoXml, 'DigestMethod', 'Algorithm');
    const digestAlgorithm = digestMethodUri ? ALLOWED_DIGEST_ALGORITHMS[digestMethodUri] : undefined;
    if (!digestAlgorithm) throw new SamlAssertionError(`Unsupported or missing XML digest algorithm: ${digestMethodUri ?? 'none'}`);

    return { sigAlgorithm, digestAlgorithm };
  }

  private parseSignatureMetadata(xml: string): {
    signatureBlock: string;
    signedInfoXml: string;
    sigAlgorithm: string;
    digestAlgorithm: string;
    targetId: string;
    digestValueB64: string;
    signatureValueB64: string;
  } {
    // Reject multiple signatures (prevents signature-wrapping ambiguity)
    const signatureMatches = [...xml.matchAll(/<(?:ds:)?Signature\b[^>]*>[\s\S]*?<\/(?:ds:)?Signature>/g)];
    if (signatureMatches.length !== 1) {
      throw new SamlAssertionError(
        signatureMatches.length === 0 ? 'Missing XML signature in SAML response' : 'Multiple XML signatures are not supported',
      );
    }

    const signatureBlock = signatureMatches[0][0];
    const signedInfoMatch = signatureBlock.match(/<(?:ds:)?SignedInfo\b[^>]*>[\s\S]*?<\/(?:ds:)?SignedInfo>/);
    if (!signedInfoMatch) throw new SamlAssertionError('Missing SignedInfo in XML signature');
    const signedInfoXml = signedInfoMatch[0];

    const { sigAlgorithm, digestAlgorithm } = this.resolveXmlSignatureAlgorithms(signedInfoXml);

    const referenceUri = this.extractTagAttribute(signedInfoXml, 'Reference', 'URI') ?? '';
    if (!referenceUri.startsWith('#') || referenceUri.length < 2) {
      throw new SamlAssertionError('XML signature Reference URI must target a specific element ID');
    }

    const digestValueB64 = this.extractValue(signedInfoXml, 'DigestValue')?.replace(/\s+/g, '');
    const signatureValueB64 = this.extractValue(signatureBlock, 'SignatureValue')?.replace(/\s+/g, '');
    if (!digestValueB64 || !signatureValueB64) {
      throw new SamlAssertionError('Missing DigestValue or SignatureValue in XML signature');
    }

    return {
      signatureBlock,
      signedInfoXml,
      sigAlgorithm,
      digestAlgorithm,
      targetId: referenceUri.slice(1),
      digestValueB64,
      signatureValueB64,
    };
  }

  private verifySignatureAndExtractAssertion(xml: string, certificatePem: string): string {
    let cert: crypto.X509Certificate;
    try {
      cert = new crypto.X509Certificate(certificatePem);
    } catch {
      throw new SamlAssertionError('Invalid IdP X.509 certificate configuration');
    }

    const meta = this.parseSignatureMetadata(xml);

    // Ensure the referenced ID is unique across the entire XML document (anti-XSW)
    const idOccurrences = [...xml.matchAll(new RegExp(`\\bID="${this.escapeRegex(meta.targetId)}"`, 'g'))];
    if (idOccurrences.length !== 1) {
      throw new SamlAssertionError('Referenced SAML element ID must appear exactly once');
    }

    // Locate the signed element — must be either the <Assertion> or root <Response>
    const signedElement = this.extractElementById(xml, meta.targetId);
    if (!signedElement) {
      throw new SamlAssertionError('Referenced element ID not found on Response or Assertion');
    }

    // Verify digest of the signed element (with its enveloped <Signature> stripped)
    const elementWithoutSignature = signedElement.replace(meta.signatureBlock, '');
    const computedDigest = crypto.createHash(meta.digestAlgorithm).update(elementWithoutSignature, 'utf8').digest();
    const expectedDigest = Buffer.from(meta.digestValueB64, 'base64');
    if (computedDigest.length !== expectedDigest.length || !crypto.timingSafeEqual(computedDigest, expectedDigest)) {
      throw new SamlAssertionError('SAML XML digest verification failed');
    }

    // Verify cryptographic signature over <SignedInfo> using the pinned IdP certificate public key
    const verifier = crypto.createVerify(meta.sigAlgorithm);
    verifier.update(meta.signedInfoXml, 'utf8');
    if (!verifier.verify(cert.publicKey, Buffer.from(meta.signatureValueB64, 'base64'))) {
      throw new SamlAssertionError('SAML XML signature verification failed');
    }

    // Anti-XSW: require exactly ONE <Assertion> inside the verified signed element
    const assertionsInSigned = [...elementWithoutSignature.matchAll(/<(?:saml:)?Assertion\b[^>]*>[\s\S]*?<\/(?:saml:)?Assertion>/g)];
    if (assertionsInSigned.length !== 1) {
      throw new SamlAssertionError('Signed SAML payload must contain exactly one Assertion');
    }

    return assertionsInSigned[0][0];
  }

  private extractElementById(xml: string, id: string): string | null {
    const escaped = this.escapeRegex(id);
    for (const tag of ['saml:Assertion', 'Assertion', 'samlp:Response', 'Response']) {
      const pattern = new RegExp(`<${tag}\\b[^>]*\\bID="${escaped}"[^>]*>[\\s\\S]*?<\\/${tag}>`);
      const match = xml.match(pattern);
      if (match) return match[0];
    }
    return null;
  }

  private validateTimeConditions(assertionXml: string): { notBefore: Date; notOnOrAfter: Date } {
    const notBeforeRaw = this.extractTagAttribute(assertionXml, 'Conditions', 'NotBefore');
    const notOnOrAfterRaw = this.extractTagAttribute(assertionXml, 'Conditions', 'NotOnOrAfter');

    if (!notOnOrAfterRaw) {
      throw new SamlAssertionError('SAML Conditions NotOnOrAfter attribute is required');
    }

    const notOnOrAfter = new Date(notOnOrAfterRaw);
    if (Number.isNaN(notOnOrAfter.getTime())) {
      throw new SamlAssertionError('Invalid NotOnOrAfter timestamp in SAML Conditions');
    }

    const notBefore = notBeforeRaw ? new Date(notBeforeRaw) : new Date(0);
    if (notBeforeRaw && Number.isNaN(notBefore.getTime())) {
      throw new SamlAssertionError('Invalid NotBefore timestamp in SAML Conditions');
    }

    const nowMs = Date.now();
    if (notBefore.getTime() > nowMs + CLOCK_SKEW_MS) {
      throw new SamlAssertionError('Assertion not yet valid');
    }
    if (notOnOrAfter.getTime() <= nowMs - CLOCK_SKEW_MS) {
      throw new SamlAssertionError('Assertion has expired');
    }

    return { notBefore, notOnOrAfter };
  }

  private validateAudienceAndRecipient(assertionXml: string, provider: SamlProvider): void {
    const audience = this.extractValue(assertionXml, 'Audience');
    if (audience && audience !== provider.spEntityId) {
      throw new SamlAssertionError('SAML Audience does not match SP entity ID');
    }

    const recipient = this.extractTagAttribute(assertionXml, 'SubjectConfirmationData', 'Recipient');
    if (recipient && recipient !== provider.acsUrl) {
      throw new SamlAssertionError('SAML SubjectConfirmationData Recipient does not match ACS URL');
    }
  }

  private checkAndRecordReplay(assertionId: string, expiresAtMs: number): void {
    const now = Date.now();
    for (const [id, exp] of this.seenAssertionIds) {
      if (exp <= now) {
        this.seenAssertionIds.delete(id);
      }
    }

    if (this.seenAssertionIds.has(assertionId)) {
      throw new SamlAssertionError('SAML assertion replay detected');
    }

    if (this.seenAssertionIds.size >= MAX_REPLAY_CACHE_SIZE) {
      const oldestKey = this.seenAssertionIds.keys().next().value;
      if (oldestKey) this.seenAssertionIds.delete(oldestKey);
    }

    this.seenAssertionIds.set(assertionId, expiresAtMs);
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private extractValue(xml: string, tag: string): string | undefined {
    const patterns = [
      new RegExp(`<(?:saml:|samlp:|ds:)?${tag}\\b[^>]*>([^<]+)<\\/(?:saml:|samlp:|ds:)?${tag}>`, 'i'),
    ];
    for (const pattern of patterns) {
      const match = xml.match(pattern);
      if (match?.[1]) return match[1].trim();
    }
    return undefined;
  }

  private extractTagAttribute(xml: string, tag: string, attr: string): string | undefined {
    const pattern = new RegExp(`<(?:saml:|samlp:|ds:)?${tag}\\b[^>]*\\s${attr}="([^"]+)"`, 'i');
    const match = xml.match(pattern);
    return match?.[1];
  }

  private extractAttributes(xml: string): Record<string, string> {
    const attributes: Record<string, string> = {};
    // Match <saml:Attribute Name="..."><saml:AttributeValue>...</saml:AttributeValue></saml:Attribute>
    const pattern = /<(?:saml:)?Attribute\s+Name="([^"]+)"[^>]*>([\s\S]*?)<\/(?:saml:)?Attribute>/gi;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(xml)) !== null) {
      const name = match[1];
      const valueMatch = match[2].match(/<(?:saml:)?AttributeValue[^>]*>([^<]+)<\/(?:saml:)?AttributeValue>/i);
      if (valueMatch?.[1]) {
        attributes[name] = valueMatch[1].trim();
      }
    }
    return attributes;
  }
}
