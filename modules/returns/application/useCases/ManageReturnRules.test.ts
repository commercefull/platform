import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageReturnRulesUseCase, type CreateReturnRuleParams, type ReturnRulePort } from './ManageReturnRules';
import { ReturnRule, type ReturnRuleProps } from '../../domain/entities/ReturnRule';

const createRule = (overrides: Partial<ReturnRuleProps> = {}): ReturnRule =>
  new ReturnRule({
    returnRuleId: 'rule-1',
    name: 'Standard 30-day',
    scope: 'global',
    customerPaysReturnShipping: false,
    autoApprove: true,
    requiresManualReview: false,
    requiresInspection: false,
    refundMethod: 'original',
    priority: 0,
    isActive: true,
    ...overrides,
  });

describe('ManageReturnRulesUseCase', () => {
  let repo: jest.Mocked<ReturnRulePort>;
  let useCase: ManageReturnRulesUseCase;

  beforeEach(() => {
    repo = lazyMock<ReturnRulePort>();
    useCase = new ManageReturnRulesUseCase(repo);
  });

  it('should list active rules', async () => {
    repo.findActiveRules.mockResolvedValue([createRule()]);

    expect(await useCase.findActiveRules()).toHaveLength(1);
    expect(repo.findActiveRules).toHaveBeenCalled();
  });

  it('should delegate scoped lookups', async () => {
    repo.findByScope.mockResolvedValue([createRule({ scope: 'category', categoryId: 'cat-1' })]);
    repo.findByCategory.mockResolvedValue([createRule({ scope: 'category', categoryId: 'cat-1' })]);
    repo.findByProduct.mockResolvedValue([createRule({ scope: 'product', productId: 'p-1' })]);
    repo.findById.mockResolvedValue(createRule());

    expect(await useCase.findByScope('category', true)).toHaveLength(1);
    expect(repo.findByScope).toHaveBeenCalledWith('category', true);
    expect(await useCase.findByCategory('cat-1')).toHaveLength(1);
    expect(repo.findByCategory).toHaveBeenCalledWith('cat-1', undefined);
    expect(await useCase.findByProduct('p-1', true)).toHaveLength(1);
    expect(repo.findByProduct).toHaveBeenCalledWith('p-1', true);
    expect(await useCase.findById('rule-1')).toBeTruthy();
    expect(repo.findById).toHaveBeenCalledWith('rule-1');
  });

  it('should create a rule through the port', async () => {
    const input: CreateReturnRuleParams = {
      name: 'Standard 30-day',
      scope: 'global',
      customerPaysReturnShipping: false,
      autoApprove: true,
      requiresManualReview: false,
      requiresInspection: false,
      refundMethod: 'original',
      priority: 0,
      isActive: true,
    };
    repo.create.mockImplementation(async i => createRule({ ...i, returnRuleId: 'rule-9' }));

    const result = await useCase.create(input);

    expect(result).toBeInstanceOf(ReturnRule);
    expect(repo.create).toHaveBeenCalledWith(input);
  });
});
