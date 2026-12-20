import '../../tests/testUtils';
import { emitMock } from '../../tests/testUtils';
import { SupplierValidationError } from '../../domain/errors/SupplierErrors';
import { ManagePurchaseOrdersUseCase, type PurchaseOrderPort } from './ManagePurchaseOrders';

const createPort = (): jest.Mocked<PurchaseOrderPort> => ({
  findByStatus: jest.fn(),
  findBySupplierId: jest.fn(),
  findByWarehouseId: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  approve: jest.fn(),
  cancel: jest.fn(),
  send: jest.fn(),
  findItemsByOrderId: jest.fn(),
  findItemById: jest.fn(),
  createItem: jest.fn(),
  updateItem: jest.fn(),
  deleteItem: jest.fn(),
});

describe('ManagePurchaseOrdersUseCase', () => {
  let purchaseOrders: jest.Mocked<PurchaseOrderPort>;
  let useCase: ManagePurchaseOrdersUseCase;

  beforeEach(() => {
    purchaseOrders = createPort();
    useCase = new ManagePurchaseOrdersUseCase(purchaseOrders);
    emitMock.mockClear();
  });

  describe('listPurchaseOrders', () => {
    it('should route to the matching repository method per filter', async () => {
      await useCase.listPurchaseOrders({ status: 'sent', limit: 10, offset: 0, organizationId: 'org-1' });
      expect(purchaseOrders.findByStatus).toHaveBeenCalledWith('sent', 10, 0, 'org-1');

      await useCase.listPurchaseOrders({ supplierId: 'sup-1', limit: 10, offset: 0 });
      expect(purchaseOrders.findBySupplierId).toHaveBeenCalledWith('sup-1', 10, 0, undefined);

      await useCase.listPurchaseOrders({ warehouseId: 'wh-1', limit: 10, offset: 0 });
      expect(purchaseOrders.findByWarehouseId).toHaveBeenCalledWith('wh-1', 10, 0, undefined);

      await useCase.listPurchaseOrders({ limit: 10, offset: 0 });
      expect(purchaseOrders.findAll).toHaveBeenCalledWith(10, 0, undefined);
    });
  });

  describe('purchase order commands', () => {
    it('should delegate get/update/delete/cancel/send to the port', async () => {
      const record = { purchaseOrderId: 'po-1' };
      purchaseOrders.findById.mockResolvedValue(record);
      purchaseOrders.update.mockResolvedValue(record);
      purchaseOrders.delete.mockResolvedValue(true);
      purchaseOrders.cancel.mockResolvedValue(record);
      purchaseOrders.send.mockResolvedValue(record);

      expect(await useCase.getPurchaseOrder('po-1', 'org-1')).toBe(record);
      expect(purchaseOrders.findById).toHaveBeenCalledWith('po-1', 'org-1');
      expect(await useCase.updatePurchaseOrder('po-1', { status: 'sent' })).toBe(record);
      expect(purchaseOrders.update).toHaveBeenCalledWith('po-1', { status: 'sent' });
      expect(await useCase.deletePurchaseOrder('po-1')).toBe(true);
      expect(await useCase.cancelPurchaseOrder('po-1')).toBe(record);
      expect(await useCase.sendPurchaseOrder('po-1')).toBe(record);
    });
  });

  describe('approvePurchaseOrder', () => {
    it('should emit purchase_order.approved with the record fields', async () => {
      purchaseOrders.approve.mockResolvedValue({ purchaseOrderId: 'po-1', poNumber: 'PO-100', supplierId: 'sup-1' });

      await useCase.approvePurchaseOrder('po-1');

      expect(emitMock).toHaveBeenCalledWith('purchase_order.approved', {
        purchaseOrderId: 'po-1',
        poNumber: 'PO-100',
        supplierId: 'sup-1',
      });
    });

    it('should fall back to supplierPurchaseOrderId then the command id', async () => {
      purchaseOrders.approve.mockResolvedValue({ supplierPurchaseOrderId: 'spo-1' });
      await useCase.approvePurchaseOrder('po-x');
      expect(emitMock).toHaveBeenCalledWith('purchase_order.approved', expect.objectContaining({ purchaseOrderId: 'spo-1' }));

      emitMock.mockClear();
      purchaseOrders.approve.mockResolvedValue({});
      await useCase.approvePurchaseOrder('po-x');
      expect(emitMock).toHaveBeenCalledWith('purchase_order.approved', expect.objectContaining({ purchaseOrderId: 'po-x' }));
    });

    it('should not emit when the approval returns null', async () => {
      purchaseOrders.approve.mockResolvedValue(null);

      await useCase.approvePurchaseOrder('po-1');

      expect(emitMock).not.toHaveBeenCalled();
    });
  });

  describe('items', () => {
    it('should delegate item reads and updates to the port', async () => {
      const item = { supplierPurchaseOrderItemId: 'item-1' };
      purchaseOrders.findItemsByOrderId.mockResolvedValue([item]);
      purchaseOrders.findItemById.mockResolvedValue(item);
      purchaseOrders.updateItem.mockResolvedValue(item);
      purchaseOrders.deleteItem.mockResolvedValue(true);

      expect(await useCase.getItems('po-1')).toEqual([item]);
      expect(await useCase.getItem('item-1')).toBe(item);
      expect(await useCase.updateItem('item-1', { quantity: 3 })).toBe(item);
      expect(await useCase.deleteItem('item-1')).toBe(true);
    });
  });

  describe('addItem', () => {
    it('should compute totalCents and create the item when input is valid', async () => {
      purchaseOrders.createItem.mockResolvedValue({ id: 'item-1' });

      await useCase.addItem('po-1', { productId: 'p-1', sku: 'SKU-1', name: 'Widget', quantity: 5, unitCostCents: 200 });

      expect(purchaseOrders.createItem).toHaveBeenCalledWith({
        supplierPurchaseOrderId: 'po-1',
        productId: 'p-1',
        sku: 'SKU-1',
        name: 'Widget',
        quantity: 5,
        unitCostCents: 200,
        totalCents: 1000,
      });
    });

    it('should keep an explicit totalCents', async () => {
      purchaseOrders.createItem.mockResolvedValue({ id: 'item-1' });

      await useCase.addItem('po-1', { productId: 'p-1', sku: 'SKU-1', name: 'Widget', quantity: 5, unitCostCents: 200, totalCents: 900 });

      expect(purchaseOrders.createItem).toHaveBeenCalledWith(expect.objectContaining({ totalCents: 900 }));
    });

    it.each([
      ['missing productId', { sku: 'SKU-1', name: 'W', quantity: 1, unitCostCents: 10 }, 'productId is required'],
      ['missing sku', { productId: 'p-1', name: 'W', quantity: 1, unitCostCents: 10 }, 'sku is required'],
      ['missing name', { productId: 'p-1', sku: 'SKU-1', quantity: 1, unitCostCents: 10 }, 'name is required'],
      [
        'non-positive quantity',
        { productId: 'p-1', sku: 'SKU-1', name: 'W', quantity: 0, unitCostCents: 10 },
        'quantity must be greater than 0',
      ],
      [
        'negative unitCostCents',
        { productId: 'p-1', sku: 'SKU-1', name: 'W', quantity: 1, unitCostCents: -1 },
        'unitCostCents must be non-negative',
      ],
    ])('should reject when %s', async (_label, input, message) => {
      await expect(useCase.addItem('po-1', input)).rejects.toThrow(SupplierValidationError);
      await expect(useCase.addItem('po-1', input)).rejects.toThrow(message);
      expect(purchaseOrders.createItem).not.toHaveBeenCalled();
    });
  });
});
