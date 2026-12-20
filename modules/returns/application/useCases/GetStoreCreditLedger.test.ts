import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { GetStoreCreditLedgerUseCase } from './GetStoreCreditLedger';
import type { StoreCreditRepository } from '../../domain/repositories/ReturnRepository';

describe('GetStoreCreditLedgerUseCase', () => {
  it('should return the store credit ledger for a customer with a limit', async () => {
    const repo = lazyMock<StoreCreditRepository>();
    repo.getLedger.mockResolvedValue([{ ledgerId: 'l-1' } as never]);

    const result = await new GetStoreCreditLedgerUseCase(repo).execute('cust-1', 10);

    expect(result).toHaveLength(1);
    expect(repo.getLedger).toHaveBeenCalledWith('cust-1', 10);
  });
});
