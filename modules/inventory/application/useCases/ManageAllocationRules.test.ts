import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageAllocationRulesUseCase, type AllocationRulePort, type CreateAllocationRuleInput } from './ManageAllocationRules';
import { InventoryAllocationRule, type InventoryAllocationRuleProps } from '../../domain/entities/InventoryAllocationRule';

const createRule = (overrides: Partial<InventoryAllocationRuleProps> = {}): InventoryAllocationRule =>
  new InventoryAllocationRule({
    inventoryAllocationRuleId: 'rule-1',
    name: 'Default FIFO',
    scope: 'global',
    allocationStrategy: 'fifo',
    reservationPolicy: 'immediate',
    lowStockThreshold: 5,
    oversellBuffer: 0,
    allowBackorder: false,
    allowOversell: false,
    maxAllocationPerOrder: 100,
    priority: 0,
    isActive: true,
    ...overrides,
  });

const ruleInput = (overrides: Partial<CreateAllocationRuleInput> = {}): CreateAllocationRuleInput => ({
  name: 'Default FIFO',
  scope: 'global',
  allocationStrategy: 'fifo',
  reservationPolicy: 'immediate',
  lowStockThreshold: 5,
  oversellBuffer: 0,
  allowBackorder: false,
  allowOversell: false,
  maxAllocationPerOrder: 100,
  priority: 0,
  isActive: true,
  ...overrides,
});

describe('ManageAllocationRulesUseCase', () => {
  let rules: jest.Mocked<AllocationRulePort>;
  let useCase: ManageAllocationRulesUseCase;

  beforeEach(() => {
    rules = lazyMock<AllocationRulePort>();
    useCase = new ManageAllocationRulesUseCase(rules);
  });

  it('should list active rules', async () => {
    const rule = createRule();
    rules.findActiveRules.mockResolvedValue([rule]);

    expect(await useCase.findActiveRules()).toEqual([rule]);
    expect(rules.findActiveRules).toHaveBeenCalled();
  });

  it('should look up a rule by id', async () => {
    const rule = createRule();
    rules.findById.mockResolvedValue(rule);

    expect(await useCase.findById('rule-1')).toBe(rule);
    expect(rules.findById).toHaveBeenCalledWith('rule-1');
  });

  it('should list rules by scope with the activeOnly flag', async () => {
    rules.findByScope.mockResolvedValue([createRule({ scope: 'pool', poolId: 'pool-1' })]);

    const result = await useCase.findByScope('pool', true);

    expect(result).toHaveLength(1);
    expect(rules.findByScope).toHaveBeenCalledWith('pool', true);
  });

  it('should create a rule through the port', async () => {
    const input = ruleInput();
    rules.create.mockImplementation(async i => createRule({ ...i, inventoryAllocationRuleId: 'rule-9' }));

    const result = await useCase.create(input);

    expect(result.id).toBe('rule-9');
    expect(rules.create).toHaveBeenCalledWith(input);
  });
});
