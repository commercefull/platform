/**
 * Pickup Location Repository
 *
 * Manages store pickup locations for BOPIS (Buy Online, Pick Up In Store).
 * Migrated from distribution module.
 */

import { query, queryOne } from '../../../../libs/db';
import { generateUUID } from '../../../../libs/uuid';
import type { StorePickupLocation as DbStorePickupLocation } from '../../../../libs/db/types';

import { STORE_PICKUP_LOCATION_COLUMNS } from 'libs/db/columns';
export interface PickupLocation {
  pickupLocationId: string;
  storeId: string | null;
  name: string;
  address: {
    line1: string;
    line2?: string;
    city: string;
    state?: string;
    postalCode: string;
    country: string;
  };
  latitude?: number;
  longitude?: number;
  operatingHours?: Record<string, { open: string; close: string }>;
  isActive: boolean;
  contactPhone?: string;
  contactEmail?: string;
  instructions?: string;
  maxOrdersPerSlot?: number;
  prepareTimeMinutes?: number;
  createdAt: Date;
  updatedAt: Date;
}

interface CreatePickupLocationParams {
  storeId: string | null;
  name: string;
  address: PickupLocation['address'];
  latitude?: number;
  longitude?: number;
  operatingHours?: Record<string, { open: string; close: string }>;
  contactPhone?: string;
  contactEmail?: string;
  instructions?: string;
  maxOrdersPerSlot?: number;
  prepareTimeMinutes?: number;
}

interface UpdatePickupLocationParams {
  name?: string;
  address?: Partial<PickupLocation['address']>;
  latitude?: number;
  longitude?: number;
  operatingHours?: Record<string, { open: string; close: string }>;
  isActive?: boolean;
  contactPhone?: string;
  contactEmail?: string;
  instructions?: string;
  maxOrdersPerSlot?: number;
  prepareTimeMinutes?: number;
}

/**
 * Save (create) a new pickup location
 */
export async function saveLocation(params: CreatePickupLocationParams): Promise<PickupLocation> {
  const pickupLocationId = generateUUID();
  const now = new Date();

  const sql = `
    INSERT INTO "storePickupLocation" (
      "pickupLocationId", "storeId", "name", "addressLine1", "addressLine2",
      "city", "state", "postalCode", "country", "latitude", "longitude",
      "operatingHours", "contactPhone", "contactEmail", "instructions",
      "maxOrdersPerSlot", "prepareTimeMinutes", "isActive", "createdAt", "updatedAt"
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
    RETURNING *
  `;

  const result = await query<DbStorePickupLocation[]>(sql, [
    pickupLocationId,
    params.storeId,
    params.name,
    params.address.line1,
    params.address.line2 || null,
    params.address.city,
    params.address.state || null,
    params.address.postalCode,
    params.address.country,
    params.latitude || null,
    params.longitude || null,
    JSON.stringify(params.operatingHours || {}),
    params.contactPhone || null,
    params.contactEmail || null,
    params.instructions || null,
    params.maxOrdersPerSlot || 10,
    params.prepareTimeMinutes || 60,
    true,
    now,
    now,
  ]);

  return mapToPickupLocation(result![0]);
}

/**
 * Get a pickup location by ID
 */
export async function getLocation(pickupLocationId: string, organizationId?: string): Promise<PickupLocation | null> {
  const scope = organizationId
    ? ` AND EXISTS (SELECT 1 FROM "store" s WHERE s."storeId" = "storePickupLocation"."storeId" AND s."organizationId" = $2)`
    : '';
  const result = await queryOne<DbStorePickupLocation>(
    `SELECT ${STORE_PICKUP_LOCATION_COLUMNS} FROM "storePickupLocation" WHERE "pickupLocationId" = $1${scope}`,
    organizationId ? [pickupLocationId, organizationId] : [pickupLocationId],
  );

  return result ? mapToPickupLocation(result) : null;
}

/**
 * Get all pickup locations, optionally filtered by store
 */
export async function getLocations(storeId?: string, organizationId?: string): Promise<PickupLocation[]> {
  let sql =
    'SELECT "pickupLocationId", "storeId", "name", "addressLine1", "addressLine2", "city", "state", "postalCode", "country", "latitude", "longitude", "operatingHours", "contactPhone", "contactEmail", "instructions", "maxOrdersPerSlot", "prepareTimeMinutes", "isActive", "createdAt", "updatedAt" FROM "storePickupLocation"';
  const params: unknown[] = [];
  const conditions: string[] = [];

  if (storeId) {
    conditions.push('"storeId" = $' + (params.length + 1));
    params.push(storeId);
  }
  if (organizationId) {
    conditions.push(
      'EXISTS (SELECT 1 FROM "store" s WHERE s."storeId" = "storePickupLocation"."storeId" AND s."organizationId" = $' +
        (params.length + 1) +
        ')',
    );
    params.push(organizationId);
  }
  if (conditions.length > 0) sql += ` WHERE ${conditions.join(' AND ')}`;
  sql += ' ORDER BY "name" ASC';

  const result = await query<DbStorePickupLocation[]>(sql, params);
  return (result ?? []).map(mapToPickupLocation);
}

/**
 * Update a pickup location
 */
export async function updateLocation(pickupLocationId: string, params: UpdatePickupLocationParams): Promise<PickupLocation | null> {
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  const assign = <T>(key: string, value: T | undefined) => {
    if (value !== undefined) updates[key] = value;
  };

  assign('name', params.name);
  assign('addressLine1', params.address?.line1);
  assign('addressLine2', params.address?.line2);
  assign('city', params.address?.city);
  assign('state', params.address?.state);
  assign('postalCode', params.address?.postalCode);
  assign('country', params.address?.country);
  assign('latitude', params.latitude);
  assign('longitude', params.longitude);
  assign('isActive', params.isActive);
  assign('contactPhone', params.contactPhone);
  assign('contactEmail', params.contactEmail);
  assign('instructions', params.instructions);
  assign('maxOrdersPerSlot', params.maxOrdersPerSlot);
  assign('prepareTimeMinutes', params.prepareTimeMinutes);
  if (params.operatingHours !== undefined) updates.operatingHours = JSON.stringify(params.operatingHours);

  const setClauses: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  Object.entries(updates).forEach(([key, value]) => {
    setClauses.push(`"${key}" = $${paramIndex++}`);
    values.push(value);
  });

  values.push(pickupLocationId);
  const sql = `
    UPDATE "storePickupLocation" 
    SET ${setClauses.join(', ')}
    WHERE "pickupLocationId" = $${paramIndex}
    RETURNING *
  `;

  const result = await query<DbStorePickupLocation[]>(sql, values);
  return (result?.length ?? 0) > 0 ? mapToPickupLocation(result![0]) : null;
}

/**
 * Delete a pickup location
 */
export async function deleteLocation(pickupLocationId: string): Promise<boolean> {
  const result = await query<DbStorePickupLocation[]>('DELETE FROM "storePickupLocation" WHERE "pickupLocationId" = $1', [
    pickupLocationId,
  ]);

  return (result?.length ?? 0) > 0;
}

/**
 * Get active pickup locations for a store
 */
async function getActiveLocations(storeId: string): Promise<PickupLocation[]> {
  const result = await query<DbStorePickupLocation[]>(
    'SELECT "pickupLocationId", "storeId", "name", "addressLine1", "addressLine2", "city", "state", "postalCode", "country", "latitude", "longitude", "operatingHours", "contactPhone", "contactEmail", "instructions", "maxOrdersPerSlot", "prepareTimeMinutes", "isActive", "createdAt", "updatedAt" FROM "storePickupLocation" WHERE "storeId" = $1 AND "isActive" = true ORDER BY "name" ASC',
    [storeId],
  );

  return (result ?? []).map(mapToPickupLocation);
}

/**
 * Find nearest pickup locations to a coordinate
 */
export async function findNearestLocations(
  latitude: number,
  longitude: number,
  radiusKm: number = 50,
  limit: number = 10,
): Promise<Array<PickupLocation & { distance: number }>> {
  // Using Haversine formula approximation in SQL
  const sql = `
    SELECT ${STORE_PICKUP_LOCATION_COLUMNS} FROM "storePickupLocation" WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL AND "isActive" = true
    ORDER BY (
      6371 * acos(
        cos(radians($1)) * cos(radians("latitude")) * 
        cos(radians("longitude") - radians($2)) + 
        sin(radians($1)) * sin(radians("latitude"))
      )
    )
    LIMIT $3
  `;
  const results = await query<DbStorePickupLocation[]>(sql, [latitude, longitude, limit]);

  return (results || [])
    .map((row: Record<string, unknown>) => {
      const location = mapToPickupLocation(row);
      const distance = calculateDistance(latitude, longitude, Number(row.latitude), Number(row.longitude));
      return { ...location, distance };
    })
    .filter((loc: { distance: number }) => loc.distance <= radiusKm);
}

// Helper to calculate distance between two coordinates
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

// Map database row to PickupLocation interface
function mapToPickupLocation(row: Record<string, unknown>): PickupLocation {
  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : v != null ? String(v) : undefined);
  return {
    pickupLocationId: str(row.pickupLocationId) as string,
    storeId: str(row.storeId) ?? null,
    name: str(row.name) as string,
    address: {
      line1: str(row.addressLine1) as string,
      line2: str(row.addressLine2),
      city: str(row.city) as string,
      state: str(row.state) as string,
      postalCode: str(row.postalCode) as string,
      country: str(row.country) as string,
    },
    latitude: row.latitude ? parseFloat(row.latitude as string) : undefined,
    longitude: row.longitude ? parseFloat(row.longitude as string) : undefined,
    operatingHours:
      typeof row.operatingHours === 'string'
        ? JSON.parse(row.operatingHours)
        : (row.operatingHours as Record<string, { open: string; close: string }> | undefined),
    isActive: Boolean(row.isActive),
    contactPhone: str(row.contactPhone),
    contactEmail: str(row.contactEmail),
    instructions: str(row.instructions),
    maxOrdersPerSlot: row.maxOrdersPerSlot as number | undefined,
    prepareTimeMinutes: row.prepareTimeMinutes as number | undefined,
    createdAt: new Date(row.createdAt as string),
    updatedAt: new Date(row.updatedAt as string),
  };
}

export default {
  saveLocation,
  getLocation,
  getLocations,
  updateLocation,
  deleteLocation,
  getActiveLocations,
  findNearestLocations,
};
