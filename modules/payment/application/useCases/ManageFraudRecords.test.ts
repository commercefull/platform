import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageFraudRecordsUseCase } from './ManageFraudRecords';
import { FraudCheckNotFoundError, FraudRuleNotFoundError, PaymentValidationError } from '../../domain/errors/PaymentErrors';

type FraudRecordPort = ConstructorParameters<typeof ManageFraudRecordsUseCase>[0];

describe('ManageFraudRecordsUseCase', () => {
  let repo: jest.Mocked<FraudRecordPort>;
  let useCase: ManageFraudRecordsUseCase;

  beforeEach(() => {
    repo = lazyMock<FraudRecordPort>();
    useCase = new ManageFraudRecordsUseCase(repo);
  });

  it('should list fraud rules with the activeOnly flag', async () => {
    repo.getRules.mockResolvedValue([{ fraudRuleId: 'r-1' } as never]);

    expect(await useCase.listRules(true)).toHaveLength(1);
    expect(repo.getRules).toHaveBeenCalledWith(true);
  });

  it('should return a rule by id or throw FraudRuleNotFoundError', async () => {
    repo.getRule.mockResolvedValue({ fraudRuleId: 'r-1' } as never);
    expect(await useCase.getRule('r-1')).toBeTruthy();

    repo.getRule.mockResolvedValue(null);
    await expect(useCase.getRule('missing')).rejects.toThrow(FraudRuleNotFoundError);
  });

  it('should save a rule when name, ruleType and conditions are present', async () => {
    repo.saveRule.mockResolvedValue({ fraudRuleId: 'r-1' } as never);
    const rule = { name: 'Velocity', ruleType: 'velocity' as never, conditions: { max: 3 } };

    await useCase.saveRule(rule);

    expect(repo.saveRule).toHaveBeenCalledWith(rule);
  });

  it.each([
    [{ ruleType: 'velocity', conditions: {} }],
    [{ name: 'x', conditions: {} }],
    [{ name: 'x', ruleType: 'velocity' }],
    [{ name: ' ', ruleType: 'velocity', conditions: {} }],
  ])('should reject rule saves with missing fields: %j', async rule => {
    await expect(useCase.saveRule(rule as never)).rejects.toThrow(PaymentValidationError);
    expect(repo.saveRule).not.toHaveBeenCalled();
  });

  it('should merge the id into updateRule and delete rules by id', async () => {
    repo.saveRule.mockResolvedValue({ fraudRuleId: 'r-1' } as never);

    await useCase.updateRule('r-1', { name: 'Velocity', ruleType: 'velocity' as never, conditions: {} });
    expect(repo.saveRule).toHaveBeenCalledWith({ fraudRuleId: 'r-1', name: 'Velocity', ruleType: 'velocity', conditions: {} });

    await useCase.deleteRule('r-1');
    expect(repo.deleteRule).toHaveBeenCalledWith('r-1');
  });

  it('should list checks with filters and pagination', async () => {
    repo.getChecks.mockResolvedValue({ data: [{ fraudCheckId: 'c-1' } as never], total: 1 });

    const result = await useCase.listChecks({ status: 'pending' as never }, { limit: 10 });

    expect(result.total).toBe(1);
    expect(repo.getChecks).toHaveBeenCalledWith({ status: 'pending' }, { limit: 10 });
  });

  it('should return a check by id or throw FraudCheckNotFoundError', async () => {
    repo.getCheck.mockResolvedValue({ fraudCheckId: 'c-1' } as never);
    expect(await useCase.getCheck('c-1')).toBeTruthy();

    repo.getCheck.mockResolvedValue(null);
    await expect(useCase.getCheck('missing')).rejects.toThrow(FraudCheckNotFoundError);
  });

  it('should list pending reviews', async () => {
    repo.getPendingReviews.mockResolvedValue([{ fraudCheckId: 'c-1' } as never]);

    expect(await useCase.getPendingReviews()).toHaveLength(1);
  });

  it('should review a check with a valid decision', async () => {
    repo.getCheck.mockResolvedValue({ fraudCheckId: 'c-1' } as never);

    await useCase.reviewCheck('c-1', 'approved', 'admin-1', 'looks fine');

    expect(repo.reviewCheck).toHaveBeenCalledWith('c-1', 'approved', 'admin-1', 'looks fine');
  });

  it.each([[undefined], [''], ['maybe'], ['APPROVED']])('should reject invalid review decisions: %j', async decision => {
    repo.getCheck.mockResolvedValue({ fraudCheckId: 'c-1' } as never);

    await expect(useCase.reviewCheck('c-1', decision, 'admin-1')).rejects.toThrow(PaymentValidationError);
    expect(repo.reviewCheck).not.toHaveBeenCalled();
  });

  it('should verify the check exists before reviewing', async () => {
    repo.getCheck.mockResolvedValue(null);

    await expect(useCase.reviewCheck('missing', 'approved', 'admin-1')).rejects.toThrow(FraudCheckNotFoundError);
    expect(repo.reviewCheck).not.toHaveBeenCalled();
  });

  it('should list and add blacklist entries when type and value are present', async () => {
    repo.getBlacklist.mockResolvedValue({ data: [{ fraudBlacklistId: 'b-1' } as never], total: 1 });
    repo.addToBlacklist.mockResolvedValue({ fraudBlacklistId: 'b-1' } as never);

    expect(await useCase.listBlacklist({ type: 'email' as never }, { limit: 5 })).toMatchObject({ total: 1 });
    expect(repo.getBlacklist).toHaveBeenCalledWith({ type: 'email' }, { limit: 5 });

    const entry = { type: 'email' as never, value: 'fraud@x.com' };
    await useCase.addToBlacklist(entry);
    expect(repo.addToBlacklist).toHaveBeenCalledWith(entry);
  });

  it.each([
    [{ value: 'x' }, 'type is required'],
    [{ type: 'email' }, 'value is required'],
    [{ type: 'email', value: ' ' }, 'value is required'],
  ])('should reject blacklist entries with missing fields: %j', async (entry, message) => {
    await expect(useCase.addToBlacklist(entry as never)).rejects.toThrow(message);
    expect(repo.addToBlacklist).not.toHaveBeenCalled();
  });

  it('should remove blacklist entries by id', async () => {
    await useCase.removeFromBlacklist('b-1');

    expect(repo.removeFromBlacklist).toHaveBeenCalledWith('b-1');
  });
});
