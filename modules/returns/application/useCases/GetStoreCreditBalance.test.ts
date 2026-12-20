import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { GetStoreCreditBalanceUseCase } from './GetStoreCreditBalance';
import type { StoreCreditRepository } from '../../domain/repositories/ReturnRepository';

describe('GetStoreCreditBalanceUseCase', () => {
  it('should return the store credit balance for a customer', async () => {
    const repo = lazyMock<StoreCreditRepository>();
    repo.getBalance.mockResolvedValue({
      customerId: 'cust-1',
      balanceCents: 2500,
      currency: 'USD',
      totalCreditsCents: 3000,
      totalDebitsCents: 500,
      pendingExpiryCents: 0,
      lastEntryAt: null,
    });

    expect((await new GetStoreCreditBalanceUseCase(repo).execute('cust-1')).balanceCents).toBe(2500);
    expect(repo.getBalance).toHaveBeenCalledWith('cust-1');
  });
});
