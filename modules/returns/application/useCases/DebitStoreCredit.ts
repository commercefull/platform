import { StoreCreditLedgerEntry } from '../../domain/entities/StoreCredit';
import { query, withTransaction } from '../../../../libs/db';
import { InsufficientStoreCreditError } from '../../domain/errors/ReturnErrors';
import type { StoreCreditRepository } from '../../domain/repositories/ReturnRepository';

export class DebitStoreCreditUseCase {
  constructor(private storeCreditRepo: StoreCreditRepository) {}

  async execute(params: {
    customerId: string;
    amountCents: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
  }): Promise<StoreCreditLedgerEntry> {
    // INT-04: per-customer advisory lock serializes the balance check + ledger
    // write — a concurrent debit can't race it into negative territory.
    return withTransaction(async () => {
      await query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`storeCredit:${params.customerId}`]);

      const balanceCents = await this.storeCreditRepo.getBalance(params.customerId);

      if (balanceCents.balanceCents < params.amountCents) {
        throw new InsufficientStoreCreditError(params.customerId, params.amountCents, balanceCents.balanceCents);
      }

      const entry = StoreCreditLedgerEntry.create({
        customerId: params.customerId,
        entryType: 'debit',
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        amountCents: params.amountCents,
        balanceAfterCents: balanceCents.balanceCents - params.amountCents,
        reason: params.reason ?? 'Store credit debit',
      });

      return this.storeCreditRepo.addEntry(entry);
    });
  }
}
