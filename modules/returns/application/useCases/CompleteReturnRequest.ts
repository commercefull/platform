import { ReturnRequest } from '../../domain/entities/ReturnRequest';
import { StoreCreditLedgerEntry } from '../../domain/entities/StoreCredit';
import { ReturnNotFoundError } from '../../domain/errors/ReturnErrors';
import type { ReturnRequestRepository, StoreCreditRepository } from '../../domain/repositories/ReturnRepository';
import { eventBus } from '../../../../libs/events/eventBus';
import { query, withTransaction } from '../../../../libs/db';
import { logger } from '../../../../libs/logger';

export class CompleteReturnRequestUseCase {
  constructor(
    private returnRepo: ReturnRequestRepository,
    private storeCreditRepo: StoreCreditRepository,
  ) {}

  async execute(returnId: string, organizationId?: string): Promise<ReturnRequest> {
    const returnRequest = await this.returnRepo.findById(returnId, organizationId);
    if (!returnRequest) throw new ReturnNotFoundError(returnId);

    returnRequest.complete();
    const updated = await this.returnRepo.update(returnRequest);
    if (!updated) throw new ReturnNotFoundError(returnId);

    if (updated.returnType === 'storeCredit' && updated.customerId) {
      // INT-04: same per-customer advisory lock as DebitStoreCredit — issuance
      // serializes with debits so the ledger stays consistent.
      const customerId = updated.customerId;
      await withTransaction(async () => {
        await query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`storeCredit:${customerId}`]);
        const balanceCents = await this.storeCreditRepo.getBalance(customerId);
        const creditAmountCents = updated.totalRefundAmount;
        const entry = StoreCreditLedgerEntry.create({
          customerId,
          entryType: 'credit',
          referenceType: 'return',
          referenceId: updated.orderReturnId,
          amountCents: creditAmountCents,
          balanceAfterCents: balanceCents.balanceCents + creditAmountCents,
          reason: `Store credit from return ${updated.returnNumber}`,
        });
        await this.storeCreditRepo.addEntry(entry);
      });
    }

    eventBus.emit('return.completed', {
      orderReturnId: updated.orderReturnId,
      returnNumber: updated.returnNumber,
      orderId: updated.orderId,
      customerId: updated.customerId,
      returnType: updated.returnType,
      totalRefundAmount: updated.totalRefundAmount,
    });

    logger.info('Return request completed', {
      orderReturnId: updated.orderReturnId,
      returnNumber: updated.returnNumber,
      returnType: updated.returnType,
    });

    return updated;
  }
}
