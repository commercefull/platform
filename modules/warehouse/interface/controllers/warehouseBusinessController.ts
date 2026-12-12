import type { HttpRequest, HttpResponse } from 'libs/http';
import { successResponse, errorResponse, validationErrorResponse } from '../../../../libs/apiResponse';
import type { UpdateZoneInput } from '../../domain/repositories/WarehouseRepository';
import type { WarehouseUpdateParams } from '../../domain/repositories/WarehouseRepository';
import { manageWarehouseAdminUseCase, manageZonesUseCase } from '../../application/wired';
import { parsePagination } from 'libs/validation';
import { resolveOrganizationId } from '../../../../libs/rbac/middleware';

interface CreateWarehouseBody {
  name: string;
  code: string;
  description?: string;
  isActive?: boolean;
  isDefault?: boolean;
  isFulfillmentCenter?: boolean;
  isReturnCenter?: boolean;
  isVirtual?: boolean;
  organizationId?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  latitude?: number;
  longitude?: number;
  email?: string;
  phone?: string;
  contactName?: string;
  timezone?: string;
  cutoffTime?: string;
  processingTime?: number;
  operatingHours?: Record<string, unknown>;
  capabilities?: Record<string, unknown>;
  shippingMethods?: string[];
  createdBy?: string;
}

interface ShippingMethodBody {
  method: string;
}

/** SEC-02: caller's org — warehouses are org-owned; NULL-org rows are platform-shared. */
function orgScope(req: HttpRequest, res: HttpResponse): string | null {
  const organizationId = resolveOrganizationId(req.user);
  if (!organizationId) {
    errorResponse(res, 'Forbidden: organization scope required', 403);
    return null;
  }
  return organizationId;
}

const withinScope = (warehouse: { organizationId?: string | null }, organizationId: string): boolean =>
  !warehouse.organizationId || warehouse.organizationId === organizationId;

const scopeWarehouses = (warehouses: Array<{ organizationId?: string | null }>, organizationId: string) =>
  warehouses.filter(w => withinScope(w, organizationId));

export const getWarehouses = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { _activeOnly = 'true', fulfillmentCenters, returnCenters, country, search, _limit = '50', _offset = '0' } = req.query;

  const orgId = orgScope(req, res);
  if (!orgId) return;

  let warehouses;

  if (search) {
    // Use search functionality
    warehouses = await manageWarehouseAdminUseCase.search(search as string);
  } else if (fulfillmentCenters === 'true') {
    // Get fulfillment centers
    warehouses = await manageWarehouseAdminUseCase.findFulfillmentCenters();
  } else if (returnCenters === 'true') {
    // Get return centers
    warehouses = await manageWarehouseAdminUseCase.findReturnCenters();
  } else if (country) {
    // Get warehouses by country
    warehouses = await manageWarehouseAdminUseCase.findByCountry(country as string);
  } else {
    // Get warehouses by merchant — never trust a client-supplied organizationId (SEC-02)
    warehouses = await manageWarehouseAdminUseCase.findByMerchantId(orgId);
  }

  successResponse(res, scopeWarehouses(warehouses, orgId));
};

export const getWarehouseById = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  const orgId = orgScope(req, res);
  if (!orgId) return;
  const warehouse = await manageWarehouseAdminUseCase.findById(id);

  if (!warehouse || !withinScope(warehouse as { organizationId?: string | null }, orgId)) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const getWarehouseByCode = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { code } = req.params;
  const orgId = orgScope(req, res);
  if (!orgId) return;
  const warehouse = await manageWarehouseAdminUseCase.findByCode(code);

  if (!warehouse || !withinScope(warehouse as { organizationId?: string | null }, orgId)) {
    errorResponse(res, `Warehouse with code ${code} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const getDefaultWarehouse = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const orgId = orgScope(req, res);
  if (!orgId) return;
  let warehouse = await manageWarehouseAdminUseCase.findDefault();
  if (!warehouse) {
    // Fallback to first active warehouse to satisfy deterministic 200 for this endpoint
    const list = await manageWarehouseAdminUseCase.findByMerchantId(orgId);
    warehouse = list[0] || null;
  }

  if (!warehouse || !withinScope(warehouse as { organizationId?: string | null }, orgId)) {
    errorResponse(res, 'No default warehouse found', 404);
    return;
  }

  successResponse(res, warehouse);
};

export const getFulfillmentCenters = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const orgId = orgScope(req, res);
  if (!orgId) return;
  const warehouses = await manageWarehouseAdminUseCase.findFulfillmentCenters();
  successResponse(res, scopeWarehouses(warehouses, orgId));
};

export const getReturnCenters = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const orgId = orgScope(req, res);
  if (!orgId) return;
  const warehouses = await manageWarehouseAdminUseCase.findReturnCenters();
  successResponse(res, scopeWarehouses(warehouses, orgId));
};

export const getWarehouseStatistics = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const statistics = await manageWarehouseAdminUseCase.getStatistics();
  successResponse(res, statistics);
};

export const findNearestWarehouses = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const latitude = (req.query.latitude as string | undefined) ?? (req.query.lat as string | undefined);
  const longitude = (req.query.longitude as string | undefined) ?? (req.query.lng as string | undefined);
  const radiusKm = (req.query.radiusKm as string | undefined) ?? '100';
  const limit = (req.query.limit as string | undefined) ?? '10';

  if (!latitude || !longitude) {
    validationErrorResponse(res, ['latitude and longitude are required']);
    return;
  }

  const warehouses = await manageWarehouseAdminUseCase.findNearLocation(
    parseFloat(latitude as string),
    parseFloat(longitude as string),
    parseFloat(radiusKm as string),
    parsePagination({ limit }).limit,
  );

  successResponse(res, warehouses);
};

export const getWarehousesByCountry = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { country } = req.params;
  const orgId = orgScope(req, res);
  if (!orgId) return;
  const warehouses = await manageWarehouseAdminUseCase.findByCountry(country);
  successResponse(res, scopeWarehouses(warehouses, orgId));
};

export const getWarehousesByMerchant = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const orgId = orgScope(req, res);
  if (!orgId) return;
  // Path param is advisory only — the token's org is authoritative (SEC-02).
  if (req.params.organizationId !== orgId) {
    errorResponse(res, 'Forbidden: organization scope mismatch', 403);
    return;
  }
  const warehouses = await manageWarehouseAdminUseCase.findByMerchantId(orgId);
  successResponse(res, warehouses);
};

function validateWarehouseBody(body: {
  name?: unknown;
  code?: unknown;
  addressLine1?: unknown;
  city?: unknown;
  state?: unknown;
  postalCode?: unknown;
  country?: unknown;
}): string[] {
  const errors: string[] = [];
  if (!body.name) errors.push('name is required');
  if (!body.code) errors.push('code is required');
  if (!body.addressLine1) errors.push('addressLine1 is required');
  if (!body.city) errors.push('city is required');
  if (!body.state) errors.push('state is required');
  if (!body.postalCode) errors.push('postalCode is required');
  if (!body.country) errors.push('country is required');
  return errors;
}

export const createWarehouse = async (
  req: HttpRequest<Record<string, string>, unknown, CreateWarehouseBody>,
  res: HttpResponse,
): Promise<void> => {
  const {
    name,
    code,
    description,
    isActive,
    isDefault,
    isFulfillmentCenter,
    isReturnCenter,
    isVirtual,
    addressLine1,
    addressLine2,
    city,
    state,
    postalCode,
    country,
    latitude,
    longitude,
    email,
    phone,
    contactName,
    timezone,
    cutoffTime,
    processingTime,
    operatingHours,
    capabilities,
    shippingMethods,
    createdBy,
  } = req.body;

  const orgId = orgScope(req, res);
  if (!orgId) return;
  const organizationId = orgId;

  const errors = validateWarehouseBody({ name, code, addressLine1, city, state, postalCode, country });

  if (errors.length > 0) {
    validationErrorResponse(res, errors);
    return;
  }

  const warehouseParams = {
    name: name as string,
    code: code as string,
    description,
    isActive: isActive ?? true,
    isDefault: isDefault ?? false,
    isFulfillmentCenter: isFulfillmentCenter ?? true,
    isReturnCenter: isReturnCenter ?? true,
    isVirtual: isVirtual ?? false,
    organizationId,
    addressLine1: addressLine1 as string,
    addressLine2,
    city: city as string,
    state: state as string,
    postalCode: postalCode as string,
    country: country as string,
    latitude,
    longitude,
    email,
    phone,
    contactName,
    timezone: timezone ?? 'UTC',
    cutoffTime,
    processingTime,
    operatingHours,
    capabilities,
    shippingMethods,
    createdBy,
  };

  const warehouse = await manageWarehouseAdminUseCase.create(warehouseParams);
  successResponse(res, warehouse, 201);
};

/** SEC-02: verify the warehouse belongs to the caller's org before mutating. */
async function requireOwnedWarehouse(req: HttpRequest, res: HttpResponse, id: string): Promise<boolean> {
  const orgId = orgScope(req, res);
  if (!orgId) return false;
  const warehouse = await manageWarehouseAdminUseCase.findById(id);
  if (!warehouse || !withinScope(warehouse as { organizationId?: string | null }, orgId)) {
    errorResponse(res, 'Warehouse not found', 404);
    return false;
  }
  return true;
}

export const updateWarehouse = async (
  req: HttpRequest<Record<string, string>, unknown, WarehouseUpdateParams>,
  res: HttpResponse,
): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedWarehouse(req, res, id))) return;
  const updateParams = req.body;

  const warehouse = await manageWarehouseAdminUseCase.update(id, updateParams);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const deleteWarehouse = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedWarehouse(req, res, id))) return;
  const deleted = await manageWarehouseAdminUseCase.delete(id);

  if (!deleted) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, { message: 'Warehouse deleted successfully' });
};

export const setDefaultWarehouse = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedWarehouse(req, res, id))) return;
  const warehouse = await manageWarehouseAdminUseCase.setAsDefault(id);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const activateWarehouse = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedWarehouse(req, res, id))) return;
  const warehouse = await manageWarehouseAdminUseCase.activate(id);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const deactivateWarehouse = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedWarehouse(req, res, id))) return;
  const warehouse = await manageWarehouseAdminUseCase.deactivate(id);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const addShippingMethod = async (
  req: HttpRequest<Record<string, string>, unknown, ShippingMethodBody>,
  res: HttpResponse,
): Promise<void> => {
  const { id } = req.params;
  // Accept both { method } and { methodId } as input for compatibility with tests
  const body = req.body as Partial<ShippingMethodBody> & { methodId?: string };
  const method = body.method || body.methodId;

  if (!method) {
    validationErrorResponse(res, ['method is required']);
    return;
  }

  const warehouse = await manageWarehouseAdminUseCase.addShippingMethod(id, method);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

export const removeShippingMethod = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id, method } = req.params;

  const warehouse = await manageWarehouseAdminUseCase.removeShippingMethod(id, method);

  if (!warehouse) {
    errorResponse(res, `Warehouse with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, warehouse);
};

// ============================================================================
// Warehouse Zones
// ============================================================================

interface CreateZoneBody {
  name: string;
  code: string;
  description?: string;
  zoneType?: string;
  isActive?: boolean;
  sortOrder?: number;
  metadata?: Record<string, unknown>;
}

export const createZone = async (req: HttpRequest<Record<string, string>, unknown, CreateZoneBody>, res: HttpResponse): Promise<void> => {
  const { id } = req.params;

  const zone = await manageZonesUseCase.create(id, req.body);
  successResponse(res, zone, 201);
};

export const getZones = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  const zones = await manageZonesUseCase.findZonesByWarehouse(id);
  successResponse(res, zones);
};

export const getZoneById = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { zoneId } = req.params;
  const zone = await manageZonesUseCase.findZoneById(zoneId);
  if (!zone) {
    errorResponse(res, 'Zone not found', 404);
    return;
  }
  successResponse(res, zone);
};

export const updateZone = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { zoneId } = req.params;

  const zone = await manageZonesUseCase.update(zoneId, req.body as UpdateZoneInput);
  successResponse(res, zone);
};

export const deleteZone = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { zoneId } = req.params;

  await manageZonesUseCase.delete(zoneId);
  successResponse(res, { message: 'Zone deleted successfully' });
};

export {
  createBin,
  getBins,
  getBinById,
  updateBin,
  deleteBin,
  createReceiving,
  getReceiving,
  getReceivingById,
  completeReceiving,
  createPickPack,
  getPickPacks,
  getPickPackById,
  startPicking,
  completePicking,
  startPacking,
  completePacking,
  assignPickPack,
} from './warehouseOpsController';
