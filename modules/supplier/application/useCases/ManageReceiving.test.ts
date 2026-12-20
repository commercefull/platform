import '../../tests/testUtils';
import { SupplierValidationError } from '../../domain/errors/SupplierErrors';
import { ManageReceivingUseCase, type ReceivingItemPort, type ReceivingRecordPort } from './ManageReceiving';

const createRecordPort = (): jest.Mocked<ReceivingRecordPort> => ({
  findByStatus: jest.fn(),
  findByWarehouseId: jest.fn(),
  findBySupplierId: jest.fn(),
  findAll: jest.fn(),
  findById: jest.fn(),
  findByPurchaseOrderId: jest.fn(),
  update: jest.fn(),
  complete: jest.fn(),
});

const createItemPort = (): jest.Mocked<ReceivingItemPort> => ({
  findById: jest.fn(),
  findByReceivingRecordId: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  accept: jest.fn(),
  reject: jest.fn(),
});

describe('ManageReceivingUseCase', () => {
  let records: jest.Mocked<ReceivingRecordPort>;
  let items: jest.Mocked<ReceivingItemPort>;
  let useCase: ManageReceivingUseCase;

  beforeEach(() => {
    records = createRecordPort();
    items = createItemPort();
    useCase = new ManageReceivingUseCase(records, items);
  });

  describe('listReceivingRecords', () => {
    it('should route to the matching repository method per filter', async () => {
      await useCase.listReceivingRecords({ status: 'completed', limit: 10, organizationId: 'org-1' });
      expect(records.findByStatus).toHaveBeenCalledWith('completed', 10, 'org-1');

      await useCase.listReceivingRecords({ warehouseId: 'wh-1', limit: 10 });
      expect(records.findByWarehouseId).toHaveBeenCalledWith('wh-1', 10, undefined);

      await useCase.listReceivingRecords({ supplierId: 'sup-1', limit: 10 });
      expect(records.findBySupplierId).toHaveBeenCalledWith('sup-1', 10, undefined);

      await useCase.listReceivingRecords({ limit: 10 });
      expect(records.findAll).toHaveBeenCalledWith(10, undefined);
    });
  });

  describe('record commands', () => {
    it('should delegate record reads, updates and completion', async () => {
      const record = { supplierReceivingRecordId: 'rr-1' };
      records.findById.mockResolvedValue(record);
      records.findByPurchaseOrderId.mockResolvedValue([record]);
      records.update.mockResolvedValue(record);
      records.complete.mockResolvedValue(record);

      expect(await useCase.getReceivingRecord('rr-1', 'org-1')).toBe(record);
      expect(records.findById).toHaveBeenCalledWith('rr-1', 'org-1');
      expect(await useCase.getByPurchaseOrder('po-1')).toEqual([record]);
      expect(await useCase.updateReceivingRecord('rr-1', { status: 'completed' })).toBe(record);
      expect(await useCase.completeReceiving('rr-1')).toBe(record);
    });
  });

  describe('items', () => {
    it('should delegate item reads, updates and accept', async () => {
      const item = { supplierReceivingItemId: 'item-1' };
      items.findByReceivingRecordId.mockResolvedValue([item]);
      items.findById.mockResolvedValue(item);
      items.update.mockResolvedValue(item);
      items.accept.mockResolvedValue(item);

      expect(await useCase.getItems('rr-1')).toEqual([item]);
      expect(await useCase.getItem('item-1')).toBe(item);
      expect(await useCase.updateItem('item-1', { receivedQuantity: 4 })).toBe(item);
      expect(await useCase.acceptItem('item-1', 'agent-1')).toBe(item);
      expect(items.accept).toHaveBeenCalledWith('item-1', 'agent-1');
    });
  });

  describe('createItem', () => {
    it('should attach the record id and create when input is valid', async () => {
      items.create.mockResolvedValue({ id: 'item-1' });

      await useCase.createItem('rr-1', { productId: 'p-1', sku: 'SKU-1', name: 'Widget', receivedQuantity: 3 });

      expect(items.create).toHaveBeenCalledWith({
        supplierReceivingRecordId: 'rr-1',
        productId: 'p-1',
        sku: 'SKU-1',
        name: 'Widget',
        receivedQuantity: 3,
      });
    });

    it.each([
      ['missing productId', { sku: 'SKU-1', name: 'W', receivedQuantity: 1 }, 'productId is required'],
      ['missing sku', { productId: 'p-1', name: 'W', receivedQuantity: 1 }, 'sku is required'],
      ['missing name', { productId: 'p-1', sku: 'SKU-1', receivedQuantity: 1 }, 'name is required'],
      [
        'negative receivedQuantity',
        { productId: 'p-1', sku: 'SKU-1', name: 'W', receivedQuantity: -1 },
        'receivedQuantity must be non-negative',
      ],
    ])('should reject when %s', async (_label, input, message) => {
      await expect(useCase.createItem('rr-1', input)).rejects.toThrow(SupplierValidationError);
      await expect(useCase.createItem('rr-1', input)).rejects.toThrow(message);
      expect(items.create).not.toHaveBeenCalled();
    });
  });

  describe('rejectItem', () => {
    it('should reject with a reason and processedBy', async () => {
      items.reject.mockResolvedValue({ id: 'item-1' });

      await useCase.rejectItem('item-1', 'damaged', 'agent-1');

      expect(items.reject).toHaveBeenCalledWith('item-1', 'damaged', 'agent-1');
    });

    it('should require a reason', async () => {
      await expect(useCase.rejectItem('item-1')).rejects.toThrow(SupplierValidationError);
      await expect(useCase.rejectItem('item-1')).rejects.toThrow('reason is required');
      expect(items.reject).not.toHaveBeenCalled();
    });
  });
});
