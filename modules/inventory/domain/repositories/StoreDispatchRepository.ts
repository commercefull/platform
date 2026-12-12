import { PaginatedResult, PaginationOptions } from 'libs/types/pagination';
import { StoreDispatch, DispatchStatus } from '../entities/StoreDispatch';

export interface DispatchFilters {
  fromStoreId?: string;
  toStoreId?: string;
  status?: DispatchStatus;
  dateFrom?: Date;
  dateTo?: Date;
  /** Tenant scope — dispatches touching one of the org's stores (SEC-02). */
  organizationId?: string;
}

export interface StoreDispatchRepository {
  findById(dispatchId: string, organizationId?: string): Promise<StoreDispatch | null>;
  findByNumber(dispatchNumber: string): Promise<StoreDispatch | null>;
  findAll(filters?: DispatchFilters, pagination?: PaginationOptions): Promise<PaginatedResult<StoreDispatch>>;
  save(dispatch: StoreDispatch): Promise<StoreDispatch>;
  delete(dispatchId: string): Promise<void>;
}
