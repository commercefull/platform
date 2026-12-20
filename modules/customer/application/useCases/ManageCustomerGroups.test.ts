import '../../tests/testUtils';
import { createCustomerRepository, createCustomerRow } from '../../tests/testUtils';
import { ManageCustomerGroupsUseCase, type CustomerGroupPort, type CustomerGroupMembershipPort } from './ManageCustomerGroups';
import type {
  CustomerGroupRecord as CustomerGroup,
  CustomerGroupMembershipRecord as CustomerGroupMembership,
} from '../../domain/entities/CustomerModel';

const createGroup = (overrides: Partial<CustomerGroup> = {}): CustomerGroup => ({
  customerGroupId: 'group-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  name: 'VIP',
  description: null,
  code: 'VIP',
  isActive: true,
  isSystem: false,
  sortOrder: 0,
  discountPercent: null,
  createdBy: null,
  deletedAt: null,
  ...overrides,
});

const createMembership = (overrides: Partial<CustomerGroupMembership> = {}): CustomerGroupMembership => ({
  customerGroupMembershipId: 'm-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  customerId: 'cust-1',
  customerGroupId: 'group-1',
  isActive: true,
  expiresAt: null,
  addedBy: null,
  deletedAt: null,
  ...overrides,
});

const groupPort = (): jest.Mocked<CustomerGroupPort> => ({
  findById: jest.fn().mockResolvedValue(null),
  findByCode: jest.fn().mockResolvedValue(null),
  findAll: jest.fn().mockResolvedValue([]),
  create: jest.fn().mockImplementation(async p => createGroup(p as Partial<CustomerGroup>)),
  update: jest.fn().mockResolvedValue(null),
  delete: jest.fn().mockResolvedValue(true),
});

const membershipPort = (): jest.Mocked<CustomerGroupMembershipPort> => ({
  findById: jest.fn().mockResolvedValue(null),
  findByCustomerId: jest.fn().mockResolvedValue([]),
  findByGroupId: jest.fn().mockResolvedValue([]),
  isCustomerInGroup: jest.fn().mockResolvedValue(false),
});

describe('ManageCustomerGroupsUseCase', () => {
  let groups: jest.Mocked<CustomerGroupPort>;
  let memberships: jest.Mocked<CustomerGroupMembershipPort>;
  let customers: ReturnType<typeof createCustomerRepository>;
  let useCase: ManageCustomerGroupsUseCase;

  beforeEach(() => {
    groups = groupPort();
    memberships = membershipPort();
    customers = createCustomerRepository();
    useCase = new ManageCustomerGroupsUseCase(groups, memberships, customers);
  });

  it('should delegate group lookups and CRUD to the group port', async () => {
    const group = createGroup();
    groups.findById.mockResolvedValue(group);
    groups.findByCode.mockResolvedValue(group);
    groups.findAll.mockResolvedValue([group]);
    groups.update.mockResolvedValue(group);

    expect(await useCase.findGroupById('group-1')).toBe(group);
    expect(await useCase.findGroupByCode('VIP')).toBe(group);
    expect(await useCase.findAllGroups(true)).toEqual([group]);
    expect(groups.findAll).toHaveBeenCalledWith(true);

    const params = { name: 'VIP', code: 'VIP', isActive: true } as never;
    await useCase.createGroup(params);
    expect(groups.create).toHaveBeenCalledWith(params);

    expect(await useCase.updateGroup('group-1', { name: 'VIP+' })).toBe(group);
    expect(groups.update).toHaveBeenCalledWith('group-1', { name: 'VIP+' });

    expect(await useCase.deleteGroup('group-1')).toBe(true);
    expect(groups.delete).toHaveBeenCalledWith('group-1');
  });

  it('should delegate membership lookups to the membership port', async () => {
    const membership = createMembership();
    memberships.findByGroupId.mockResolvedValue([membership]);
    memberships.findByCustomerId.mockResolvedValue([membership]);
    memberships.isCustomerInGroup.mockResolvedValue(true);

    expect(await useCase.findMembershipsByGroup('group-1', true)).toEqual([membership]);
    expect(await useCase.findMembershipsByCustomer('cust-1')).toEqual([membership]);
    expect(await useCase.isCustomerInGroup('cust-1', 'group-1')).toBe(true);
    expect(memberships.findByGroupId).toHaveBeenCalledWith('group-1', true);
    expect(memberships.findByCustomerId).toHaveBeenCalledWith('cust-1', undefined);
  });

  it('should resolve the customers belonging to a group', async () => {
    memberships.findByGroupId.mockResolvedValue([
      createMembership({ customerId: 'cust-1' }),
      createMembership({ customerGroupMembershipId: 'm-2', customerId: 'cust-2' }),
      createMembership({ customerGroupMembershipId: 'm-3', customerId: 'cust-gone' }),
    ]);
    const jane = createCustomerRow({ customerId: 'cust-1' });
    const john = createCustomerRow({ customerId: 'cust-2' });
    customers.findById.mockImplementation(async id => (id === 'cust-1' ? jane : id === 'cust-2' ? john : null));

    const result = await useCase.findCustomersInGroup('group-1');

    expect(memberships.findByGroupId).toHaveBeenCalledWith('group-1', true);
    expect(result).toEqual([jane, john]);
  });
});
