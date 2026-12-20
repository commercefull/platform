/**
 * Inventory Model — database record types.
 *
 * Record types matching the generated libs/db/types schema — declared
 * in domain so application/interface layers never import db row types.
 */

export type InventoryLocationRecord = {
  inventoryLocationId: string;
  createdAt: Date;
  updatedAt: Date;
  distributionWarehouseId: string;
  distributionWarehouseBinId: string | null;
  storeId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  minimumStockLevel: number | null;
  maximumStockLevel: number | null;
  lotNumber: string | null;
  serialNumber: string | null;
  expiryDate: Date | null;
  receivedDate: Date | null;
  status: 'available' | 'reserved' | 'damaged' | 'quarantine' | 'expired' | 'pending';
  lastCountDate: Date | null;
};

export type InventoryTransactionRecord = {
  inventoryTransactionId: string;
  createdAt: Date;
  updatedAt: Date;
  typeId: string;
  distributionWarehouseId: string;
  distributionWarehouseBinId: string | null;
  productId: string;
  productVariantId: string | null;
  sku: string;
  quantity: number;
  previousQuantity: number | null;
  newQuantity: number | null;
  referenceType: string | null;
  referenceId: string | null;
  lotNumber: string | null;
  serialNumber: string | null;
  expiryDate: Date | null;
  notes: string | null;
  status: 'pending' | 'completed' | 'cancelled' | 'rejected';
  reason: string | null;
};

export type InventoryTransactionType = {
  inventoryTransactionTypeId: string;
  createdAt: Date;
  updatedAt: Date;
  code: string;
  name: string;
  description: string | null;
  affectsAvailable: boolean;
  direction: 'in' | 'out' | 'transfer' | 'adjust';
  requiresApproval: boolean;
  requiresDocumentation: boolean;
};
