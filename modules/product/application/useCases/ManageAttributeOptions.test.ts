import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageAttributeOptionsUseCase } from './ManageAttributeOptions';
import type { AttributeOptionPort, AttributeOptionRow } from '../../domain/repositories/ProductCatalogPorts';

const row = (overrides: Partial<AttributeOptionRow> = {}): AttributeOptionRow =>
  ({ attributeOptionId: 'o-1', attributeId: 'a-1', value: 'red', ...overrides }) as unknown as AttributeOptionRow;

describe('ManageAttributeOptionsUseCase', () => {
  let options: jest.Mocked<AttributeOptionPort>;
  let useCase: ManageAttributeOptionsUseCase;

  beforeEach(() => {
    options = lazyMock<AttributeOptionPort>();
    useCase = new ManageAttributeOptionsUseCase(options);
  });

  it('should delegate option lookups', async () => {
    options.findOne.mockResolvedValue(row());
    options.findByValue.mockResolvedValue(row());
    options.findByAttribute.mockResolvedValue([row()]);

    expect(await useCase.findOne('o-1')).toBeTruthy();
    expect(await useCase.findByValue('a-1', 'red')).toBeTruthy();
    expect(options.findByValue).toHaveBeenCalledWith('a-1', 'red');
    expect(await useCase.findByAttribute('a-1')).toHaveLength(1);
    expect(options.findByAttribute).toHaveBeenCalledWith('a-1');
  });

  it('should delegate create and bulkCreate', async () => {
    const params = [
      { attributeId: 'a-1', value: 'red' },
      { attributeId: 'a-1', value: 'blue' },
    ] as never;
    options.create.mockResolvedValue(row());
    options.bulkCreate.mockResolvedValue([row(), row({ attributeOptionId: 'o-2' } as never)]);

    expect(await useCase.create(params[0])).toBeTruthy();
    expect(options.create).toHaveBeenCalledWith(params[0]);
    expect(await useCase.bulkCreate(params)).toHaveLength(2);
    expect(options.bulkCreate).toHaveBeenCalledWith(params);
  });

  it('should delegate update, delete and deleteByAttribute', async () => {
    options.update.mockResolvedValue(row({ value: 'green' } as never));
    options.delete.mockResolvedValue(row());
    options.deleteByAttribute.mockResolvedValue(3);

    expect(await useCase.update('o-1', { value: 'green' } as never)).toBeTruthy();
    expect(options.update).toHaveBeenCalledWith('o-1', { value: 'green' });
    expect(await useCase.delete('o-1')).toBeTruthy();
    expect(await useCase.deleteByAttribute('a-1')).toBe(3);
    expect(options.deleteByAttribute).toHaveBeenCalledWith('a-1');
  });
});
