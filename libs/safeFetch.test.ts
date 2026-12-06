import { assertPublicUrl, expandIpv6, isBlockedIp, safeFetch, SsrfBlockedError } from './safeFetch';

describe('safeFetch SSRF guard (BIZ-03)', () => {
  describe('isBlockedIp', () => {
    it.each([
      '127.0.0.1',
      '127.53.0.9',
      '10.0.0.1',
      '10.255.255.255',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.1',
      '169.254.169.254', // AWS/GCP/Azure metadata
      '169.254.170.2', // ECS task credentials
      '0.0.0.0',
      '100.64.0.1', // CGNAT
      '224.0.0.1', // multicast
      '255.255.255.255',
      '::1',
      '::',
      'fe80::1',
      'fc00::1',
      'fd00::1',
      'ff02::1',
      '::ffff:127.0.0.1', // IPv4-mapped
      '::ffff:169.254.169.254',
      '64:ff9b::a9fe:a9fe', // NAT64 → 169.254.169.254
      '2002:a9fe:a9fe::1', // 6to4 → 169.254.169.254
      '2001:db8::1', // doc range
    ])('blocks %s', ip => {
      expect(isBlockedIp(ip)).toBe(true);
    });

    it.each(['8.8.8.8', '1.1.1.1', '140.82.121.4', '2606:4700:4700::1111'])('allows public %s', ip => {
      expect(isBlockedIp(ip)).toBe(false);
    });
  });

  describe('expandIpv6', () => {
    it('expands compressed forms', () => {
      expect(expandIpv6('::1')).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
      expect(expandIpv6('::ffff:7f00:1')).toEqual([0, 0, 0, 0, 0, 0xffff, 0x7f00, 0x0001]);
    });

    it('handles embedded dotted IPv4', () => {
      expect(expandIpv6('::ffff:127.0.0.1')).toEqual([0, 0, 0, 0, 0, 0xffff, 0x7f00, 0x0001]);
    });
  });

  describe('assertPublicUrl', () => {
    it('rejects non-http(s) schemes', async () => {
      await expect(assertPublicUrl('file:///etc/passwd')).rejects.toThrow(SsrfBlockedError);
      await expect(assertPublicUrl('gopher://evil.internal')).rejects.toThrow(SsrfBlockedError);
      await expect(assertPublicUrl('ftp://10.0.0.1')).rejects.toThrow(SsrfBlockedError);
    });

    it('rejects embedded credentials', async () => {
      await expect(assertPublicUrl('https://user:pass@example.com')).rejects.toThrow(SsrfBlockedError);
    });

    it('rejects blocked hostnames and suffixes', async () => {
      await expect(assertPublicUrl('http://localhost/webhook')).rejects.toThrow(SsrfBlockedError);
      await expect(assertPublicUrl('http://app.internal/hook')).rejects.toThrow(SsrfBlockedError);
      await expect(assertPublicUrl('http://metadata.google.internal/computeMetadata/v1/')).rejects.toThrow(SsrfBlockedError);
    });

    it('rejects literal private IPs without needing DNS', async () => {
      await expect(assertPublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(SsrfBlockedError);
      await expect(assertPublicUrl('http://[::1]/admin')).rejects.toThrow(SsrfBlockedError);
    });

    it('rejects obfuscated IPv4 forms normalized by URL parsing', async () => {
      await expect(assertPublicUrl('http://2130706433/')).rejects.toThrow(SsrfBlockedError); // 127.0.0.1
      await expect(assertPublicUrl('http://0x7f000001/')).rejects.toThrow(SsrfBlockedError); // 127.0.0.1
    });

    it('honours SAFE_FETCH_ALLOWED_PRIVATE_HOSTS for private-network targets', async () => {
      const prev = process.env.SAFE_FETCH_ALLOWED_PRIVATE_HOSTS;
      process.env.SAFE_FETCH_ALLOWED_PRIVATE_HOSTS = 'localhost, 127.0.0.1';
      try {
        await expect(assertPublicUrl('http://localhost:3000/img.jpg')).resolves.toBeInstanceOf(URL);
        await expect(assertPublicUrl('http://127.0.0.1:3000/img.jpg')).resolves.toBeInstanceOf(URL);
        // Non-allowlisted private targets stay blocked
        await expect(assertPublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(SsrfBlockedError);
        // Credentials are still rejected on allowlisted hosts
        await expect(assertPublicUrl('http://user:pass@localhost/x')).rejects.toThrow(SsrfBlockedError);
      } finally {
        if (prev === undefined) delete process.env.SAFE_FETCH_ALLOWED_PRIVATE_HOSTS;
        else process.env.SAFE_FETCH_ALLOWED_PRIVATE_HOSTS = prev;
      }
    });

    it('requires HTTPS in production mode', async () => {
      const prev = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        await expect(assertPublicUrl('http://example.com/hook')).rejects.toThrow(SsrfBlockedError);
        await expect(assertPublicUrl('https://example.com/hook')).resolves.toBeInstanceOf(URL);
      } finally {
        process.env.NODE_ENV = prev;
      }
    });
  });

  describe('safeFetch', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('blocks requests to private literal IPs before calling fetch', async () => {
      const spy = jest.fn();
      global.fetch = spy as unknown as typeof fetch;
      await expect(safeFetch('http://192.168.0.5/api')).rejects.toThrow(SsrfBlockedError);
      expect(spy).not.toHaveBeenCalled();
    });

    it('re-validates redirect hops and blocks redirect to private IP', async () => {
      const redirectRes = { status: 302, headers: new Headers({ location: 'http://169.254.169.254/x' }) };
      global.fetch = jest.fn(async () => redirectRes) as unknown as typeof fetch;
      await expect(safeFetch('https://hooks.example.com/redirect')).rejects.toThrow(SsrfBlockedError);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('follows safe redirects and preserves method for 307', async () => {
      const okRes = { status: 200, headers: new Headers() };
      const redirectRes = { status: 307, headers: new Headers({ location: 'https://hooks.example.com/final' }) };
      global.fetch = jest.fn(async (url: unknown) => (String(url).endsWith('/final') ? okRes : redirectRes)) as unknown as typeof fetch;

      const res = await safeFetch('https://hooks.example.com/start', { method: 'POST', body: 'x' });
      expect(res.status).toBe(200);
      expect(global.fetch).toHaveBeenCalledTimes(2);
      const secondCall = jest.mocked(global.fetch).mock.calls[1];
      expect((secondCall[1] as RequestInit).method).toBe('POST');
      expect((secondCall[1] as RequestInit).body).toBe('x');
      expect((secondCall[1] as RequestInit).redirect).toBe('manual');
    });
  });
});
