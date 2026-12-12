import { escapeHtml, isSafeBodyAttributeName, isSafeHeadTag, sanitizeInlineCss } from './htmlSanitize';

describe('escapeHtml', () => {
  it('escapes all HTML special characters', () => {
    expect(escapeHtml(`<img src="x" onerror='a'>&`)).toBe('&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;');
  });
});

describe('sanitizeInlineCss', () => {
  it('keeps ordinary CSS untouched', () => {
    const css = '.a > .b { color: red; content: "</p>"; }';
    expect(sanitizeInlineCss(css)).toBe(css);
  });

  it('neutralizes a </style> breakout', () => {
    const out = sanitizeInlineCss('a{color:red}</style><script>alert(1)</script>');
    expect(out).not.toMatch(/<\/style/i);
    expect(out).toContain('&lt;/style');
  });

  it('handles case variants and attributes on the closing tag', () => {
    expect(sanitizeInlineCss('x{}</STYLE foo=bar><img>')).not.toMatch(/<\/style/i);
  });
});

describe('isSafeHeadTag', () => {
  it('allows generated font link tags', () => {
    expect(isSafeHeadTag('<link rel="preconnect" href="https://fonts.googleapis.com">')).toBe(true);
    expect(isSafeHeadTag('<meta name="theme-color" content="#fff">')).toBe(true);
    expect(isSafeHeadTag('<title>Hi</title>')).toBe(true);
  });

  it('rejects scripts, event handlers, multi-tag payloads, base, http-equiv, and dangerous URLs', () => {
    expect(isSafeHeadTag('<script>alert(1)</script>')).toBe(false);
    expect(isSafeHeadTag('<meta onload="alert(1)">')).toBe(false);
    expect(isSafeHeadTag('<link href="javascript:alert(1)">')).toBe(false);
    expect(isSafeHeadTag('<img src=x>')).toBe(false);
    expect(isSafeHeadTag('<meta name="a"><iframe src="https://evil.com"></iframe>')).toBe(false);
    expect(isSafeHeadTag('<base href="https://evil.com/">')).toBe(false);
    expect(isSafeHeadTag('<meta http-equiv="refresh" content="0;url=https://evil.com">')).toBe(false);
    expect(isSafeHeadTag('<link href="&#x6a;avascript:alert(1)">')).toBe(false);
    expect(isSafeHeadTag('<link href="data:text/html,<script>alert(1)</script>">')).toBe(false);
    expect(isSafeHeadTag('<title>a</title><script>alert(1)</script>')).toBe(false);
  });
});

describe('isSafeBodyAttributeName', () => {
  it('allows normal attribute names', () => {
    expect(isSafeBodyAttributeName('data-theme')).toBe(true);
    expect(isSafeBodyAttributeName('class')).toBe(true);
  });

  it('rejects event handlers and attribute-injection names', () => {
    expect(isSafeBodyAttributeName('onclick')).toBe(false);
    expect(isSafeBodyAttributeName('ONLOAD')).toBe(false);
    expect(isSafeBodyAttributeName('x onclick=alert(1)')).toBe(false);
    expect(isSafeBodyAttributeName('"evil"')).toBe(false);
  });
});
