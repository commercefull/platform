import { ReturnRequest } from '../../domain/entities/ReturnRequest';
import type { ReturnRequestRepository } from '../../domain/repositories/ReturnRepository';

export interface ListReturnRequestsResult {
  returns: ReturnRequest[];
  /** Present in keyset mode when another page exists — pass back as `cursor`. */
  nextCursor?: string;
}

export class ListReturnRequestsUseCase {
  constructor(private returnRepo: ReturnRequestRepository) {}

  async execute(status?: string, limit = 50, offset = 0, organizationId?: string, cursor?: string): Promise<ListReturnRequestsResult> {
    const returns = status
      ? await this.returnRepo.findByStatus(status as never, limit, offset, organizationId, cursor)
      : await this.returnRepo.findPending(limit, organizationId);
    return {
      returns,
      nextCursor: cursor && returns.length === limit ? returns[returns.length - 1]?.orderReturnId : undefined,
    };
  }
}
