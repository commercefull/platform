import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const MODULES_DIR = join(__dirname, '..', '..', 'modules');

const collectRouterSources = (dir: string): Array<{ file: string; source: string }> => {
  const out: Array<{ file: string; source: string }> = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectRouterSources(path));
    } else if (entry.name.endsWith('Router.ts')) {
      out.push({ file: path.slice(MODULES_DIR.length + 1), source: readFileSync(path, 'utf8') });
    }
  }
  return out;
};

/**
 * SEC-02 static coverage audit — every router that mounts
 * `isOrganizationLoggedIn` must also mount a `requireResourceAccess` guard,
 * otherwise its routes are authenticated but never authorized.
 */
describe('business router RBAC coverage', () => {
  const routerSources: Array<{ file: string; source: string }> = [];
  for (const moduleName of readdirSync(MODULES_DIR)) {
    routerSources.push(...collectRouterSources(join(MODULES_DIR, moduleName, 'interface')));
  }

  const authed = routerSources.filter(r => r.source.includes('isOrganizationLoggedIn'));

  it('finds organization-authenticated routers to audit', () => {
    expect(authed.length).toBeGreaterThan(30);
  });

  it.each(authed.map(s => [s.file, s.source] as const))(
    '%s mounts requireResourceAccess alongside isOrganizationLoggedIn',
    (_file, source) => {
      expect(source).toContain('requireResourceAccess');
    },
  );

  it.each(authed.map(s => [s.file, s.source] as const))(
    '%s scopes router.use(isOrganizationLoggedIn / requireResourceAccess) to a path prefix so middleware cannot bleed into other /business routers',
    (_file, source) => {
      expect(source).not.toMatch(/^\s*\w+\.use\(\s*(?:isOrganizationLoggedIn|requireResourceAccess)\b/m);
    },
  );
});
