import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManagePaymentRecordsUseCase } from './ManagePaymentRecords';

type Transactions = ConstructorParameters<typeof ManagePaymentRecordsUseCase>[0];
type Refunds = ConstructorParameters<typeof ManagePaymentRecordsUseCase>[1];
type GatewayConfig = ConstructorParameters<typeof ManagePaymentRecordsUseCase>[2];
type StoredMethods = ConstructorParameters<typeof ManagePaymentRecordsUseCase>[3];

describe('ManagePaymentRecordsUseCase', () => {
  let transactions: jest.Mocked<Transactions>;
  let refunds: jest.Mocked<Refunds>;
  let gatewayConfig: jest.Mocked<GatewayConfig>;
  let storedMethods: jest.Mocked<StoredMethods>;
  let useCase: ManagePaymentRecordsUseCase;

  beforeEach(() => {
    transactions = lazyMock<Transactions>();
    refunds = lazyMock<Refunds>();
    gatewayConfig = lazyMock<GatewayConfig>();
    storedMethods = lazyMock<StoredMethods>();
    useCase = new ManagePaymentRecordsUseCase(transactions, refunds, gatewayConfig, storedMethods);
  });

  it('should delegate transaction lookups', async () => {
    transactions.findTransactionsByCustomerId.mockResolvedValue({ data: [{ paymentTransactionId: 't-1' }], total: 1 } as never);
    transactions.findTransactionsByOrderId.mockResolvedValue([{ paymentTransactionId: 't-1' } as never]);
    transactions.findTransactionById.mockResolvedValue({ paymentTransactionId: 't-1' } as never);

    expect((await useCase.findTransactionsByCustomerId('cust-1')).data).toHaveLength(1);
    expect(await useCase.findTransactionsByOrderId('ord-1')).toHaveLength(1);
    expect(transactions.findTransactionsByOrderId).toHaveBeenCalledWith('ord-1');
    expect(await useCase.findTransactionById('t-1')).toBeTruthy();
    expect(transactions.findTransactionById).toHaveBeenCalledWith('t-1');
  });

  it('should delegate refund lookups by transaction', async () => {
    refunds.findRefundsByTransactionId.mockResolvedValue([{ paymentRefundId: 'r-1' } as never]);

    expect(await useCase.findRefundsByTransactionId('t-1')).toHaveLength(1);
    expect(refunds.findRefundsByTransactionId).toHaveBeenCalledWith('t-1');
  });

  it('should delegate gateway config reads', async () => {
    gatewayConfig.getEnabledPaymentMethods.mockResolvedValue(['card'] as never);
    gatewayConfig.getDefaultGateway.mockResolvedValue('stripe' as never);

    expect(await useCase.getEnabledPaymentMethods('org-1' as never)).toEqual(['card']);
    expect(await useCase.getDefaultGateway('org-1')).toBe('stripe');
    expect(gatewayConfig.getDefaultGateway).toHaveBeenCalledWith('org-1');
  });

  it('should delegate stored-method reads and mutations', async () => {
    storedMethods.findStoredMethodsByCustomer.mockResolvedValue([{ storedPaymentMethodId: 'm-1' } as never]);
    storedMethods.setDefaultStoredMethod.mockResolvedValue(true as never);
    storedMethods.softDeleteStoredMethod.mockResolvedValue(true as never);

    expect(await useCase.findStoredMethodsByCustomer('cust-1')).toHaveLength(1);
    expect(storedMethods.findStoredMethodsByCustomer).toHaveBeenCalledWith('cust-1');
    expect(await useCase.setDefaultStoredMethod('m-1', 'cust-1')).toBe(true);
    expect(storedMethods.setDefaultStoredMethod).toHaveBeenCalledWith('m-1', 'cust-1');
    expect(await useCase.softDeleteStoredMethod('m-1', 'cust-1')).toBe(true);
    expect(storedMethods.softDeleteStoredMethod).toHaveBeenCalledWith('m-1', 'cust-1');
  });

  it('should delete transactions by id', async () => {
    transactions.deleteTransaction.mockResolvedValue(undefined as never);

    await useCase.deleteTransaction('t-1');

    expect(transactions.deleteTransaction).toHaveBeenCalledWith('t-1');
  });
});
