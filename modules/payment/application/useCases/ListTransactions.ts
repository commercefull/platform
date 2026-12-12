import { PaymentTransactionRepository, PaymentFilters } from '../../domain/repositories/PaymentTransactionRepository';
import { PaginationOptions } from 'libs/types/pagination';
import { TransactionStatus } from '../../domain/valueObjects/PaymentStatus';
import type { TransactionDetailResponse } from './GetTransaction';

export class ListTransactionsCommand {
  constructor(
    public readonly filters?: {
      orderId?: string;
      customerId?: string;
      status?: TransactionStatus | TransactionStatus[];
      gatewayId?: string;
      startDate?: Date;
      endDate?: Date;
    },
    pagination: PaginationOptions = {},
  ) {
    this.limit = pagination.limit ?? 50;
    this.offset = pagination.offset ?? 0;
    this.orderBy = pagination.orderBy ?? 'createdAt';
    this.orderDirection = pagination.orderDirection ?? 'desc';
    this.cursor = pagination.cursor;
  }

  public readonly limit: number;
  public readonly offset: number;
  public readonly orderBy: string;
  public readonly orderDirection: 'asc' | 'desc';
  /** Keyset cursor (last row's transactionId from the previous page) — O(1) deep paging, skips COUNT. */
  public readonly cursor?: string;
}

// ============================================================================
// Response
// ============================================================================

export interface ListTransactionsResponse {
  transactions: TransactionDetailResponse[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  /** Present in keyset mode when another page exists — pass back as `cursor`. */
  nextCursor?: string;
}

// ============================================================================
// Use Case
// ============================================================================

export class ListTransactionsUseCase {
  constructor(private readonly paymentRepository: Pick<PaymentTransactionRepository, 'findAllTransactions'>) {}

  async execute(command: ListTransactionsCommand): Promise<ListTransactionsResponse> {
    const filters: PaymentFilters = command.filters || {};
    const pagination: PaginationOptions = {
      limit: command.limit,
      offset: command.offset,
      orderBy: command.orderBy,
      orderDirection: command.orderDirection,
      cursor: command.cursor,
    };

    const result = await this.paymentRepository.findAllTransactions(filters, pagination);

    return {
      transactions: result.data.map(t => ({
        transactionId: t.transactionId,
        orderId: t.orderId,
        customerId: t.customerId,
        paymentMethodConfigId: t.paymentMethodConfigId,
        gatewayId: t.gatewayId,
        externalTransactionId: t.externalTransactionId,
        amountCents: t.amountCents,
        currency: t.currency,
        status: t.status,
        refundedAmountCents: t.refundedAmountCents,
        refundableAmount: t.refundableAmount,
        isPaid: t.isPaid,
        canBeRefunded: t.canBeRefunded,
        authorizedAt: t.authorizedAt?.toISOString(),
        capturedAt: t.capturedAt?.toISOString(),
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      total: result.total,
      limit: result.limit,
      offset: result.offset,
      hasMore: result.hasMore,
      nextCursor: result.nextCursor,
    };
  }
}
