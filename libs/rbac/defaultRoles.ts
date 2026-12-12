/**
 * Default Role Policies
 *
 * System-defined role policies that ship with the platform.
 * Organizations can override these with custom policies stored
 * in the identityRolePolicy table.
 */

import type { RolePolicy } from './types';

export const DEFAULT_ROLE_POLICIES: RolePolicy[] = [
  {
    roleName: 'ADMIN',
    description: 'Full system access — all resources, all actions',
    isSystem: true,
    isActive: true,
    permissions: [{ resource: '*', action: '*' }],
  },
  {
    // Organization-owner JWTs minted by the /business auth endpoints carry
    // role 'organization' — full access to the org's own resources.
    roleName: 'organization',
    description: 'Organization account owner — full access within the organization',
    isSystem: true,
    isActive: true,
    permissions: [{ resource: '*', action: '*' }],
  },
  {
    // Admin-portal roles (see ProvisionAdminUser ADMIN_ROLES).
    roleName: 'super_admin',
    description: 'Platform super admin — all resources, all actions',
    isSystem: true,
    isActive: true,
    permissions: [{ resource: '*', action: '*' }],
  },
  {
    roleName: 'admin',
    description: 'Platform admin — all resources, all actions',
    isSystem: true,
    isActive: true,
    permissions: [{ resource: '*', action: '*' }],
  },
  {
    roleName: 'MANAGER',
    description: 'Store manager — full access within assigned store',
    isSystem: true,
    isActive: true,
    permissions: [
      { resource: 'product', action: '*' },
      { resource: 'order', action: '*' },
      { resource: 'inventory', action: '*' },
      { resource: 'dispatch', action: '*' },
      { resource: 'customer', action: '*' },
      { resource: 'fulfillment', action: '*' },
      { resource: 'shipping', action: '*' },
      { resource: 'promotion', action: '*' },
      { resource: 'coupon', action: '*' },
      { resource: 'pricing', action: '*' },
      { resource: 'tax', action: '*' },
      { resource: 'loyalty', action: '*' },
      { resource: 'membership', action: '*' },
      { resource: 'subscription', action: '*' },
      { resource: 'content', action: '*' },
      { resource: 'media', action: '*' },
      { resource: 'notification', action: '*' },
      { resource: 'analytics', action: 'view' },
      { resource: 'reporting', action: 'view' },
      { resource: 'support', action: '*' },
      { resource: 'store', action: 'view' },
      { resource: 'store', action: 'update' },
      { resource: 'webhook', action: '*' },
      { resource: 'audit', action: 'view' },
      { resource: 'config', action: 'view' },
      { resource: 'config', action: 'update' },
      // Cannot manage users or delete stores
      { resource: 'user', action: 'view' },
      { resource: 'user', action: 'create' },
      { resource: 'user', action: 'update' },
      { resource: 'user', action: 'delete', deny: true },
      { resource: 'store', action: 'delete', deny: true },
      { resource: 'store', action: 'create', deny: true },
      { resource: 'organization', action: '*', deny: true },
    ],
  },
  {
    roleName: 'CASHIER',
    description: 'POS cashier — orders, payments, and basic product lookup',
    isSystem: true,
    isActive: true,
    permissions: [
      { resource: 'order', action: 'view' },
      { resource: 'order', action: 'create' },
      { resource: 'order', action: 'update' },
      { resource: 'product', action: 'view' },
      { resource: 'customer', action: 'view' },
      { resource: 'customer', action: 'create' },
      { resource: 'customer', action: 'update' },
      { resource: 'payment', action: 'view' },
      { resource: 'payment', action: 'create' },
      { resource: 'payment', action: 'refund' },
      { resource: 'inventory', action: 'view' },
      { resource: 'promotion', action: 'view' },
      { resource: 'coupon', action: 'view' },
      { resource: 'loyalty', action: 'view' },
      { resource: 'membership', action: 'view' },
      { resource: 'support', action: 'view' },
      { resource: 'support', action: 'create' },
    ],
  },
  {
    roleName: 'VIEWER',
    description: 'Read-only access to all resources',
    isSystem: true,
    isActive: true,
    permissions: [
      { resource: '*', action: 'view' },
      { resource: '*', action: 'export' },
    ],
  },
  {
    roleName: 'SUPPORT',
    description: 'Customer support — orders, customers, and support tickets',
    isSystem: true,
    isActive: true,
    permissions: [
      { resource: 'order', action: 'view' },
      { resource: 'order', action: 'update' },
      { resource: 'customer', action: 'view' },
      { resource: 'customer', action: 'update' },
      { resource: 'support', action: '*' },
      { resource: 'payment', action: 'view' },
      { resource: 'payment', action: 'refund' },
      { resource: 'product', action: 'view' },
      { resource: 'promotion', action: 'view' },
      { resource: 'coupon', action: 'view' },
      { resource: 'loyalty', action: 'view' },
      { resource: 'membership', action: 'view' },
      { resource: 'notification', action: 'view' },
      { resource: 'store', action: 'view' },
      { resource: 'analytics', action: 'view' },
      { resource: 'reporting', action: 'view' },
    ],
  },
  {
    roleName: 'OPERATIONS',
    description: 'Operations — inventory, fulfillment, and shipping',
    isSystem: true,
    isActive: true,
    permissions: [
      { resource: 'order', action: 'view' },
      { resource: 'order', action: 'update' },
      { resource: 'inventory', action: '*' },
      { resource: 'dispatch', action: '*' },
      { resource: 'fulfillment', action: '*' },
      { resource: 'shipping', action: '*' },
      { resource: 'warehouse', action: '*' },
      { resource: 'supplier', action: 'view' },
      { resource: 'supplier', action: 'create' },
      { resource: 'supplier', action: 'update' },
      { resource: 'product', action: 'view' },
      { resource: 'product', action: 'update' },
      { resource: 'reporting', action: 'view' },
      { resource: 'customer', action: 'view' },
      { resource: 'store', action: 'view' },
      { resource: 'analytics', action: 'view' },
    ],
  },
];

/**
 * Get a default system role policy by role name. Case-insensitive — session
 * stores and JWTs carry both 'MANAGER' and 'manager', 'support', etc.
 */
export function getDefaultRolePolicy(roleName: string): RolePolicy | undefined {
  const normalized = roleName.toLowerCase();
  return DEFAULT_ROLE_POLICIES.find(p => p.roleName.toLowerCase() === normalized);
}

/**
 * Get all default system role policies.
 */
export function getAllDefaultRolePolicies(): RolePolicy[] {
  return DEFAULT_ROLE_POLICIES;
}
