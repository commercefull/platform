import type { ReturnRequest, ReturnStatus, ReturnType, ReturnItem } from '../entities/ReturnRequest';
import type { StoreCreditLedgerEntry, CustomerStoreCreditBalance } from '../entities/StoreCredit';

export interface ReturnRequestRepository {
  findById(id: string, organizationId?: string): Promise<ReturnRequest | null>;
  findByReturnNumber(returnNumber: string, organizationId?: string): Promise<ReturnRequest | null>;
  findByOrderId(orderId: string, organizationId?: string): Promise<ReturnRequest[]>;
  findByCustomerId(customerId: string, limit?: number, offset?: number, organizationId?: string, cursor?: string): Promise<ReturnRequest[]>;
  findByStatus(status: ReturnStatus, limit?: number, offset?: number, organizationId?: string, cursor?: string): Promise<ReturnRequest[]>;
  findPending(limit?: number, organizationId?: string): Promise<ReturnRequest[]>;
  findInTransit(limit?: number, organizationId?: string): Promise<ReturnRequest[]>;
  findNeedingInspection(limit?: number, organizationId?: string): Promise<ReturnRequest[]>;

  create(returnRequest: ReturnRequest): Promise<ReturnRequest>;
  update(returnRequest: ReturnRequest): Promise<ReturnRequest | null>;
  delete(id: string): Promise<boolean>;

  countByStatus(status: ReturnStatus): Promise<number>;
  countByCustomerId(customerId: string): Promise<number>;
  getStatistics(): Promise<Record<ReturnStatus, number>>;
  getStatisticsByType(): Promise<Record<ReturnType, number>>;
}

export interface ReturnItemRepository {
  findByReturnId(returnId: string): Promise<ReturnItem[]>;
  findById(itemId: string): Promise<ReturnItem | null>;
  createMany(returnId: string, items: ReturnItem[]): Promise<ReturnItem[]>;
  updateInspection(itemId: string, inspectionNotes: string, condition: string, restockItem: boolean): Promise<ReturnItem | null>;
}

export interface StoreCreditRepository {
  getBalance(customerId: string): Promise<CustomerStoreCreditBalance>;
  addEntry(entry: StoreCreditLedgerEntry): Promise<StoreCreditLedgerEntry>;
  getLedger(customerId: string, limit?: number): Promise<StoreCreditLedgerEntry[]>;
  findByReference(referenceType: string, referenceId: string): Promise<StoreCreditLedgerEntry | null>;
  processExpiry(): Promise<number>;
}
