import crypto from 'crypto';
import { SamlAssertionParser } from './SamlAssertionParser';
import { SamlProvider } from '../entities/SamlProvider';
import { SamlAssertionError } from '../errors/SsoErrors';

/** Minimal ASN.1 DER encoder to build a real self-signed X.509 cert for tests. */
function derLen(length: number): Buffer {
  if (length < 128) return Buffer.from([length]);
  const bytes: number[] = [];
  let n = length;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}
function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
}
function createTestCertAndKey(): { certPem: string; privateKey: crypto.KeyObject } {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const spki = publicKey.export({ type: 'spki', format: 'der' });
  // OID 1.2.840.113549.1.1.11 (sha256WithRSAEncryption) + NULL
  const sigAlg = derTag(0x30, Buffer.from([0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x0b, 0x05, 0x00]));
  // CN=TestIdP
  const cnAttr = derTag(0x30, Buffer.concat([Buffer.from([0x06, 0x03, 0x55, 0x04, 0x03]), derTag(0x0c, Buffer.from('TestIdP'))]));
  const name = derTag(0x30, derTag(0x31, cnAttr));
  const validity = derTag(0x30, Buffer.concat([derTag(0x17, Buffer.from('200101000000Z')), derTag(0x17, Buffer.from('491231235959Z'))]));
  const serial = derTag(0x02, Buffer.from([0x01]));
  const tbs = derTag(0x30, Buffer.concat([serial, sigAlg, name, validity, name, spki]));
  const sig = crypto.createSign('RSA-SHA256').update(tbs).sign(privateKey);
  const certDer = derTag(0x30, Buffer.concat([tbs, sigAlg, derTag(0x03, Buffer.concat([Buffer.from([0x00]), sig]))]));
  const b64 = certDer
    .toString('base64')
    .match(/.{1,64}/g)!
    .join('\n');
  return {
    certPem: `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----`,
    privateKey,
  };
}

function buildSignedSamlResponse(options: {
  privateKey: crypto.KeyObject;
  assertionId?: string;
  issuer?: string;
  nameId?: string;
  notBefore?: string;
  notOnOrAfter?: string;
  audience?: string;
  recipient?: string;
  destination?: string;
  includeEmailAttr?: boolean;
  includeSignature?: boolean;
  extraUnsignedAssertion?: boolean;
}): string {
  const assertionId = options.assertionId ?? `assert-${crypto.randomBytes(8).toString('hex')}`;
  const issuer = options.issuer ?? 'https://idp.example.com';
  const nameId = options.nameId ?? 'user@example.com';
  const notBefore = options.notBefore ?? '2020-01-01T00:00:00Z';
  const notOnOrAfter = options.notOnOrAfter ?? '2099-12-31T23:59:59Z';
  const audience = options.audience ?? 'https://sp.example.com';
  const recipient = options.recipient ?? 'https://sp.example.com/acs';
  const destination = options.destination ?? 'https://sp.example.com/acs';
  const includeEmailAttr = options.includeEmailAttr ?? true;

  const emailAttrXml = includeEmailAttr
    ? `<saml:Attribute Name="email"><saml:AttributeValue>${nameId}</saml:AttributeValue></saml:Attribute>`
    : '';

  const assertionWithoutSig = `<saml:Assertion ID="${assertionId}" Version="2.0"><saml:Issuer>${issuer}</saml:Issuer><saml:Subject><saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">${nameId}</saml:NameID><saml:SubjectConfirmation><saml:SubjectConfirmationData Recipient="${recipient}"/></saml:SubjectConfirmation></saml:Subject><saml:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}"><saml:AudienceRestriction><saml:Audience>${audience}</saml:Audience></saml:AudienceRestriction></saml:Conditions><saml:AuthnStatement SessionIndex="session-123"><saml:AuthnContext><saml:AuthnContextClassRef>urn:oasis:names:tc:SAML:2.0:ac:classes:PasswordProtectedTransport</saml:AuthnContextClassRef></saml:AuthnContext></saml:AuthnStatement><saml:AttributeStatement>${emailAttrXml}<saml:Attribute Name="givenName"><saml:AttributeValue>John</saml:AttributeValue></saml:Attribute><saml:Attribute Name="surname"><saml:AttributeValue>Doe</saml:AttributeValue></saml:Attribute><saml:Attribute Name="displayName"><saml:AttributeValue>John Doe</saml:AttributeValue></saml:Attribute></saml:AttributeStatement></saml:Assertion>`;

  let assertionXml = assertionWithoutSig;
  if (options.includeSignature !== false) {
    const digest = crypto.createHash('sha256').update(assertionWithoutSig, 'utf8').digest('base64');
    const signedInfo = `<ds:SignedInfo xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><ds:Reference URI="#${assertionId}"><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><ds:DigestValue>${digest}</ds:DigestValue></ds:Reference></ds:SignedInfo>`;
    const sigValue = crypto.createSign('RSA-SHA256').update(signedInfo, 'utf8').sign(options.privateKey, 'base64');
    const sigBlock = `<ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#">${signedInfo}<ds:SignatureValue>${sigValue}</ds:SignatureValue></ds:Signature>`;
    assertionXml = assertionWithoutSig.replace('</saml:Issuer>', `</saml:Issuer>${sigBlock}`);
  }

  const xswAssertion = options.extraUnsignedAssertion
    ? `<saml:Assertion ID="evil-assertion"><saml:Issuer>${issuer}</saml:Issuer><saml:Subject><saml:NameID>admin@victim.com</saml:NameID></saml:Subject><saml:Conditions NotBefore="${notBefore}" NotOnOrAfter="${notOnOrAfter}"/></saml:Assertion>`
    : '';

  const xml = `<?xml version="1.0"?><samlp:Response xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol" xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion" ID="resp-1" Destination="${destination}"><saml:Issuer>${issuer}</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status>${xswAssertion}${assertionXml}</samlp:Response>`;

  return Buffer.from(xml, 'utf8').toString('base64');
}

describe('SamlAssertionParser (AUTH-03)', () => {
  const { certPem, privateKey } = createTestCertAndKey();
  const { privateKey: attackerKey } = createTestCertAndKey();

  const provider = SamlProvider.create({
    providerId: 'p-1',
    organizationId: 'org-1',
    name: 'Test IdP',
    entityId: 'https://idp.example.com',
    ssoUrl: 'https://idp.example.com/sso',
    certificate: certPem,
    spEntityId: 'https://sp.example.com',
    acsUrl: 'https://sp.example.com/acs',
  });

  let parser: SamlAssertionParser;

  beforeEach(() => {
    parser = new SamlAssertionParser();
  });

  describe('parse', () => {
    it('should parse and verify a validly signed SAML response', () => {
      const samlBase64 = buildSignedSamlResponse({ privateKey });
      const result = parser.parse(samlBase64, provider);
      expect(result.nameId).toBe('user@example.com');
      expect(result.nameIdFormat).toBe('urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress');
      expect(result.issuer).toBe('https://idp.example.com');
      expect(result.attributes.email).toBe('user@example.com');
      expect(result.attributes.givenName).toBe('John');
      expect(result.attributes.surname).toBe('Doe');
      expect(result.attributes.displayName).toBe('John Doe');
      expect(result.sessionIndex).toBe('session-123');
    });

    it('should reject an unsigned SAML response', () => {
      const unsignedB64 = buildSignedSamlResponse({ privateKey, includeSignature: false });
      expect(() => parser.parse(unsignedB64, provider)).toThrow('Missing XML signature');
    });

    it('should reject a SAML response signed with the wrong key', () => {
      const forgedB64 = buildSignedSamlResponse({ privateKey: attackerKey });
      expect(() => parser.parse(forgedB64, provider)).toThrow('signature verification failed');
    });

    it('should reject a tampered SAML assertion after signing', () => {
      const validB64 = buildSignedSamlResponse({ privateKey, nameId: 'user@example.com' });
      const tamperedXml = Buffer.from(validB64, 'base64').toString('utf8').replace('user@example.com', 'admin@victim.com');
      const tamperedB64 = Buffer.from(tamperedXml, 'utf8').toString('base64');
      expect(() => parser.parse(tamperedB64, provider)).toThrow('digest verification failed');
    });

    it('should extract claims ONLY from the signed assertion even if an unsigned assertion is wrapped before it (anti-XSW)', () => {
      const wrappedB64 = buildSignedSamlResponse({ privateKey, nameId: 'legit@example.com', extraUnsignedAssertion: true });
      const result = parser.parse(wrappedB64, provider);
      expect(result.nameId).toBe('legit@example.com');
    });

    it('should reject a SAML response with mismatched Issuer', () => {
      const badIssuerB64 = buildSignedSamlResponse({ privateKey, issuer: 'https://evil-idp.example.com' });
      expect(() => parser.parse(badIssuerB64, provider)).toThrow('issuer mismatch');
    });

    it('should reject an expired SAML assertion (NotOnOrAfter attribute)', () => {
      const expiredB64 = buildSignedSamlResponse({ privateKey, notOnOrAfter: '2020-01-01T00:00:00Z' });
      expect(() => parser.parse(expiredB64, provider)).toThrow('expired');
    });

    it('should reject a not-yet-valid SAML assertion (NotBefore attribute)', () => {
      const futureB64 = buildSignedSamlResponse({ privateKey, notBefore: '2099-01-01T00:00:00Z' });
      expect(() => parser.parse(futureB64, provider)).toThrow('not yet valid');
    });

    it('should reject a mismatched Audience', () => {
      const wrongAudB64 = buildSignedSamlResponse({ privateKey, audience: 'https://other-sp.example.com' });
      expect(() => parser.parse(wrongAudB64, provider)).toThrow('Audience');
    });

    it('should reject replayed SAML assertions with the same Assertion ID', () => {
      const samlB64 = buildSignedSamlResponse({ privateKey, assertionId: 'fixed-assertion-id-1' });
      expect(parser.parse(samlB64, provider).nameId).toBe('user@example.com');
      expect(() => parser.parse(samlB64, provider)).toThrow('replay detected');
    });

    it('should reject XML containing DOCTYPE/ENTITY declarations (XXE)', () => {
      const xxeXml =
        '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><saml:Assertion><saml:NameID>&xxe;</saml:NameID></saml:Assertion>';
      const xxeB64 = Buffer.from(xxeXml, 'utf8').toString('base64');
      expect(() => parser.parse(xxeB64, provider)).toThrow('DTD');
    });

    it('should throw on invalid base64', () => {
      expect(() => parser.parse('not-valid-base64!!!', provider)).toThrow(SamlAssertionError);
    });

    it('should throw when no assertion found', () => {
      const noAssertion = Buffer.from('<xml>no assertion here</xml>').toString('base64');
      expect(() => parser.parse(noAssertion, provider)).toThrow(SamlAssertionError);
    });
  });

  describe('mapToUserInfo', () => {
    it('should map assertion attributes to user info', () => {
      const samlBase64 = buildSignedSamlResponse({ privateKey });
      const assertion = parser.parse(samlBase64, provider);
      const userInfo = parser.mapToUserInfo(assertion, provider.attributeMapping);
      expect(userInfo.email).toBe('user@example.com');
      expect(userInfo.firstName).toBe('John');
      expect(userInfo.lastName).toBe('Doe');
      expect(userInfo.displayName).toBe('John Doe');
      expect(userInfo.externalId).toBe('user@example.com');
    });

    it('should fall back to nameId if email attribute is missing', () => {
      const base64NoEmail = buildSignedSamlResponse({ privateKey, includeEmailAttr: false });
      const assertion = parser.parse(base64NoEmail, provider);
      const userInfo = parser.mapToUserInfo(assertion, provider.attributeMapping);
      expect(userInfo.email).toBe('user@example.com');
    });
  });

  describe('generateAuthnRequest', () => {
    it('should generate a valid AuthnRequest XML', () => {
      const xml = parser.generateAuthnRequest(provider, 'req-123');
      expect(xml).toContain('AuthnRequest');
      expect(xml).toContain('req-123');
      expect(xml).toContain(provider.ssoUrl);
      expect(xml).toContain(provider.spEntityId);
      expect(xml).toContain(provider.acsUrl);
    });
  });

  describe('createRedirectUrl', () => {
    it('should create a redirect URL with SAMLRequest parameter', () => {
      const url = parser.createRedirectUrl(provider, 'req-123');
      expect(url).toContain(provider.ssoUrl);
      expect(url).toContain('SAMLRequest=');
    });

    it('should handle SSO URL with existing query params', () => {
      const providerWithQuery = SamlProvider.create({
        providerId: 'p-2',
        organizationId: 'org-1',
        name: 'Test IdP',
        entityId: 'https://idp.example.com',
        ssoUrl: 'https://idp.example.com/sso?existing=param',
        certificate: certPem,
        spEntityId: 'https://sp.example.com',
        acsUrl: 'https://sp.example.com/acs',
      });
      const url = parser.createRedirectUrl(providerWithQuery, 'req-123');
      expect(url).toContain('&SAMLRequest=');
    });
  });

  describe('envelope + signature metadata branches', () => {
    const mutate = (b64: string, fn: (xml: string) => string) =>
      Buffer.from(fn(Buffer.from(b64, 'base64').toString('utf8')), 'utf8').toString('base64');

    it('should reject a non-Success status code', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const bad = mutate(b64, xml => xml.replace('status:Success', 'status:Responder'));
      expect(() => parser.parse(bad, provider)).toThrow('not Success');
    });

    it('should reject a mismatched Response Destination', () => {
      const b64 = buildSignedSamlResponse({ privateKey, destination: 'https://other.example.com/acs' });
      expect(() => parser.parse(b64, provider)).toThrow('Destination does not match');
    });

    it('should reject a mismatched Recipient', () => {
      const b64 = buildSignedSamlResponse({ privateKey, recipient: 'https://other.example.com/acs' });
      expect(() => parser.parse(b64, provider)).toThrow('Recipient does not match');
    });

    it('should reject multiple XML signatures', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const doubled = mutate(b64, xml => {
        const match = xml.match(/<ds:Signature[\s\S]*?<\/ds:Signature>/)!;
        return xml.replace(match[0], match[0] + match[0]);
      });
      expect(() => parser.parse(doubled, provider)).toThrow('Multiple XML signatures');
    });

    it('should reject a signature block missing SignedInfo', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const broken = mutate(b64, xml => xml.replace(/<ds:SignedInfo[\s\S]*?<\/ds:SignedInfo>/, ''));
      expect(() => parser.parse(broken, provider)).toThrow('SignedInfo');
    });

    it('should reject an unsupported signature algorithm', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const bad = mutate(b64, xml => xml.replace('xmldsig-more#rsa-sha256', 'xmldsig#hmac-sha1'));
      expect(() => parser.parse(bad, provider)).toThrow('Unsupported or missing XML signature algorithm');
    });

    it('should reject an unsupported digest algorithm', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const bad = mutate(b64, xml => xml.replace('xmlenc#sha256', 'xmldsig#md5'));
      expect(() => parser.parse(bad, provider)).toThrow('Unsupported or missing XML digest algorithm');
    });

    it('should reject a Reference URI that does not target an element ID', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const bad = mutate(b64, xml => xml.replace(/URI="#/, 'URI="http://example.com/'));
      expect(() => parser.parse(bad, provider)).toThrow('must target a specific element ID');
    });

    it('should reject when DigestValue or SignatureValue is missing', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const noDigest = mutate(b64, xml => xml.replace(/<ds:DigestValue>[^<]+<\/ds:DigestValue>/, ''));
      expect(() => parser.parse(noDigest, provider)).toThrow('Missing DigestValue or SignatureValue');
      const noSig = mutate(b64, xml => xml.replace(/<ds:SignatureValue>[^<]+<\/ds:SignatureValue>/, ''));
      expect(() => parser.parse(noSig, provider)).toThrow('Missing DigestValue or SignatureValue');
    });

    it('should reject a Reference to a nonexistent element ID', () => {
      const b64 = buildSignedSamlResponse({ privateKey });
      const bad = mutate(b64, xml => xml.replace(/URI="#[^"]+"/, 'URI="#does-not-exist"'));
      expect(() => parser.parse(bad, provider)).toThrow('exactly once');
    });

    it('should reject a duplicated referenced element ID (XSW)', () => {
      const b64 = buildSignedSamlResponse({ privateKey, assertionId: 'dup-id' });
      const doubled = mutate(b64, xml => xml + `<x ID="dup-id"/>`);
      expect(() => parser.parse(doubled, provider)).toThrow('exactly once');
    });

    it('should reject an invalid IdP certificate configuration', () => {
      const badProvider = SamlProvider.create({
        providerId: 'p-bad',
        organizationId: 'org-1',
        name: 'Bad',
        entityId: 'https://idp.example.com',
        ssoUrl: 'https://idp.example.com/sso',
        certificate: 'not-a-cert',
        spEntityId: 'https://sp.example.com',
        acsUrl: 'https://sp.example.com/acs',
      });
      const b64 = buildSignedSamlResponse({ privateKey });
      expect(() => parser.parse(b64, badProvider)).toThrow('certificate');
    });
  });

  describe('conditions + claims edge branches', () => {
    it('should reject a missing NotOnOrAfter', () => {
      const b64 = buildSignedSamlResponse({ privateKey, notOnOrAfter: '' });
      expect(() => parser.parse(b64, provider)).toThrow('NotOnOrAfter attribute is required');
    });

    it('should reject an invalid NotOnOrAfter timestamp', () => {
      const b64 = buildSignedSamlResponse({ privateKey, notOnOrAfter: 'garbage' });
      expect(() => parser.parse(b64, provider)).toThrow('Invalid NotOnOrAfter');
    });

    it('should reject an invalid NotBefore timestamp', () => {
      const b64 = buildSignedSamlResponse({ privateKey, notBefore: 'garbage' });
      expect(() => parser.parse(b64, provider)).toThrow('Invalid NotBefore');
    });

    it('should reject a missing NameID', () => {
      const b64 = buildSignedSamlResponse({ privateKey, nameId: '' });
      expect(() => parser.parse(b64, provider)).toThrow('NameID not found');
    });

    it('should evict the oldest replay entry when the cache is full', () => {
      const seen = (parser as unknown as { seenAssertionIds: Map<string, number> }).seenAssertionIds;
      seen.set('old-id', Date.now() + 60_000);
      for (let i = 0; i < 9999; i++) seen.set(`filler-${i}`, Date.now() + 60_000);
      const b64 = buildSignedSamlResponse({ privateKey, assertionId: 'new-assertion' });
      expect(parser.parse(b64, provider).nameId).toBe('user@example.com');
      expect(seen.has('new-assertion')).toBe(true);
      expect(seen.has('old-id')).toBe(false);
    });

    it('should purge expired replay entries', () => {
      const seen = (parser as unknown as { seenAssertionIds: Map<string, number> }).seenAssertionIds;
      seen.set('expired-id', Date.now() - 1);
      const b64 = buildSignedSamlResponse({ privateKey, assertionId: 'fresh-id' });
      parser.parse(b64, provider);
      expect(seen.has('expired-id')).toBe(false);
    });

    it('should throw when email and nameId are both absent in mapToUserInfo', () => {
      const fake = { nameId: '', attributes: {} } as never;
      expect(() => parser.mapToUserInfo(fake, provider.attributeMapping)).toThrow('Email not found');
    });

    it('should generate an HTTP-POST binding AuthnRequest', () => {
      const postProvider = SamlProvider.create({
        providerId: 'p-post',
        organizationId: 'org-1',
        name: 'Post',
        entityId: 'https://idp.example.com',
        ssoUrl: 'https://idp.example.com/sso',
        certificate: certPem,
        spEntityId: 'https://sp.example.com',
        acsUrl: 'https://sp.example.com/acs',
        binding: 'post',
      });
      const xml = parser.generateAuthnRequest(postProvider, 'req-9');
      expect(xml).toContain('HTTP-POST');
    });
  });
});
