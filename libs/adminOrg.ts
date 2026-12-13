import type { HttpRequest } from './http';

/** Seeded single-tenant organization (seeds/…seedSampleMerchant.js). */
export const DEFAULT_ORG_ID =
  process.env.DEFAULT_ORGANIZATION_ID || '01911000-0000-7000-8000-000000000001';

/**
 * Organization scope for admin-portal handlers. Admin sessions usually carry
 * no organizationId — fall back to the platform default org instead of ''
 * or a literal placeholder (both crash uuid comparisons with 400/500).
 */
export function adminOrgId(req: HttpRequest): string {
  return (req.user?.organizationId as string | undefined) || DEFAULT_ORG_ID;
}
