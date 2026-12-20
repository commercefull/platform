import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageAttributeGroupsUseCase } from './ManageAttributeGroups';
import type { AttributeGroupPort, AttributeGroupRow } from '../../domain/repositories/ProductCatalogPorts';

const row = (overrides: Partial<AttributeGroupRow> = {}): AttributeGroupRow =>
  ({ attributeGroupId: 'g-1', code: 'specs', ...overrides }) as AttributeGroupRow;

describe('ManageAttributeGroupsUseCase', () => {
  let groups: jest.Mocked<AttributeGroupPort>;
  let useCase: ManageAttributeGroupsUseCase;

  beforeEach(() => {
    groups = lazyMock<AttributeGroupPort>();
    useCase = new ManageAttributeGroupsUseCase(groups);
  });

  it('should delegate group lookups', async () => {
    groups.findOne.mockResolvedValue(row());
    groups.findByCode.mockResolvedValue(row());
    groups.findAll.mockResolvedValue([row()]);

    expect(await useCase.findOne('g-1')).toBeTruthy();
    expect(groups.findOne).toHaveBeenCalledWith('g-1');
    expect(await useCase.findByCode('specs')).toBeTruthy();
    expect(groups.findByCode).toHaveBeenCalledWith('specs');
    expect(await useCase.findAll()).toHaveLength(1);
  });

  it('should delegate create, update and delete', async () => {
    const params = { code: 'specs', name: 'Specs' } as never;
    groups.create.mockResolvedValue(row());
    groups.update.mockResolvedValue(row({ name: 'Specs 2' } as never));
    groups.delete.mockResolvedValue(row());

    expect(await useCase.create(params)).toBeTruthy();
    expect(groups.create).toHaveBeenCalledWith(params);
    expect(await useCase.update('g-1', { name: 'Specs 2' } as never)).toBeTruthy();
    expect(groups.update).toHaveBeenCalledWith('g-1', { name: 'Specs 2' });
    expect(await useCase.delete('g-1')).toBeTruthy();
    expect(groups.delete).toHaveBeenCalledWith('g-1');
  });
});
