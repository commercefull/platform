import type { HttpRequest, HttpResponse } from 'libs/http';
import { successResponse, errorResponse } from '../../../../libs/apiResponse';
import { resolveOrganizationId } from '../../../../libs/rbac/middleware';
import { createReceivingRecordUseCase, manageReceivingUseCase } from '../../application/wired';
import { CreateReceivingRecordInput } from '../../application/useCases/CreateReceivingRecord';
import {
  SupplierReceivingRecordUpdateParams,
  SupplierReceivingItemCreateParams,
  SupplierReceivingItemUpdateParams,
} from '../../application/wired';
import { parsePagination } from 'libs/validation';

// ---------- Receiving Record Methods ----------

export const getReceivingRecords = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { status, warehouseId, supplierId, limit = '50' } = req.query;

  const receivingRecords = await manageReceivingUseCase.listReceivingRecords({
    status: status as string | undefined,
    warehouseId: warehouseId as string | undefined,
    supplierId: supplierId as string | undefined,
    limit: parsePagination({ limit }).limit,
  });

  successResponse(res, receivingRecords);
};

/** SEC-02: tenant scope — verify the record's warehouse belongs to the caller's org. */
async function requireOwnedReceiving(req: HttpRequest, res: HttpResponse, id: string): Promise<boolean> {
  const rec = await manageReceivingUseCase.getReceivingRecord(id, resolveOrganizationId(req.user));
  if (!rec) {
    errorResponse(res, `Receiving record with ID ${id} not found`, 404);
    return false;
  }
  return true;
}

/** Item-level scope — resolve the item's parent record, then apply the record check. */
async function requireOwnedReceivingItem(req: HttpRequest, res: HttpResponse, itemId: string): Promise<boolean> {
  const item = (await manageReceivingUseCase.getItem(itemId)) as { supplierReceivingRecordId?: string } | null;
  if (!item?.supplierReceivingRecordId) {
    errorResponse(res, `Receiving item with ID ${itemId} not found`, 404);
    return false;
  }
  return requireOwnedReceiving(req, res, item.supplierReceivingRecordId);
}

export const getReceivingRecordById = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  const receivingRecord = await manageReceivingUseCase.getReceivingRecord(id, resolveOrganizationId(req.user));

  if (!receivingRecord) {
    errorResponse(res, `Receiving record with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, receivingRecord);
};

export const getReceivingByPurchaseOrder = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  const receivingRecords = await manageReceivingUseCase.getByPurchaseOrder(id);
  successResponse(res, receivingRecords);
};

export const createReceivingRecord = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const {
    supplierPurchaseOrderId,
    distributionWarehouseId,
    supplierId,
    status,
    receivedDate,
    carrierName,
    trackingNumber,
    packageCount,
    notes,
    discrepancies,
    attachments,
    items, // Array of receiving items
  } = req.body as CreateReceivingRecordInput;

  const result = await createReceivingRecordUseCase.execute({
    supplierPurchaseOrderId,
    distributionWarehouseId,
    supplierId,
    status,
    receivedDate,
    carrierName,
    trackingNumber,
    packageCount,
    notes,
    discrepancies,
    attachments,
    items,
  });

  successResponse(
    res,
    {
      receivingRecord: result.receivingRecord,
      items: result.items,
    },
    201,
  );
};

export const updateReceivingRecord = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceiving(req, res, id))) return;
  const updateParams = req.body as SupplierReceivingRecordUpdateParams;

  const receivingRecord = await manageReceivingUseCase.updateReceivingRecord(id, updateParams as Record<string, unknown>);

  if (!receivingRecord) {
    errorResponse(res, `Receiving record with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, receivingRecord);
};

export const completeReceiving = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceiving(req, res, id))) return;
  const receivingRecord = await manageReceivingUseCase.completeReceiving(id);

  if (!receivingRecord) {
    errorResponse(res, `Receiving record with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, receivingRecord);
};

// ---------- Receiving Item Methods ----------

export const getReceivingItems = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceiving(req, res, id))) return;
  const items = await manageReceivingUseCase.getItems(id);
  successResponse(res, items);
};

export const createReceivingItem = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceiving(req, res, id))) return;
  const body = req.body as Omit<SupplierReceivingItemCreateParams, 'supplierReceivingRecordId'>;

  const item = await manageReceivingUseCase.createItem(id, body);
  successResponse(res, item, 201);
};

export const updateReceivingItem = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceivingItem(req, res, id))) return;
  const updateParams = req.body as SupplierReceivingItemUpdateParams;

  const item = await manageReceivingUseCase.updateItem(id, updateParams as Record<string, unknown>);

  if (!item) {
    errorResponse(res, `Receiving item with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, item);
};

export const acceptReceivingItem = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceivingItem(req, res, id))) return;
  const { processedBy } = req.body as { processedBy?: string };

  const item = await manageReceivingUseCase.acceptItem(id, processedBy);

  if (!item) {
    errorResponse(res, `Receiving item with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, item);
};

export const rejectReceivingItem = async (req: HttpRequest, res: HttpResponse): Promise<void> => {
  const { id } = req.params;
  if (!(await requireOwnedReceivingItem(req, res, id))) return;
  const { reason, processedBy } = req.body as { reason?: string; processedBy?: string };

  const item = await manageReceivingUseCase.rejectItem(id, reason, processedBy);

  if (!item) {
    errorResponse(res, `Receiving item with ID ${id} not found`, 404);
    return;
  }

  successResponse(res, item);
};
