import '../../tests/testUtils';
import { createAttribute, createAttributeValue, lazyMock } from '../../tests/testUtils';
import { ManageAttributesUseCase } from './ManageAttributes';
import type { DynamicAttributePort } from '../../domain/repositories/ProductCatalogPorts';

describe('ManageAttributesUseCase', () => {
  let attributes: jest.Mocked<DynamicAttributePort>;
  let useCase: ManageAttributesUseCase;

  beforeEach(() => {
    attributes = lazyMock<DynamicAttributePort>();
    useCase = new ManageAttributesUseCase(attributes);
  });

  it('should list all attributes when no filter is given', async () => {
    attributes.findAllAttributes.mockResolvedValue([createAttribute()]);

    expect(await useCase.list()).toHaveLength(1);
    expect(attributes.findAllAttributes).toHaveBeenCalled();
  });

  it.each([
    [{ groupId: 'g-1' }, 'findAttributesByGroup', 'g-1'],
    [{ searchable: true }, 'findSearchableAttributes', undefined],
    [{ filterable: true }, 'findFilterableAttributes', undefined],
    [{ variant: true }, 'findVariantAttributes', undefined],
  ] as const)('should use the scoped finder for filter %j', async (options, method, arg) => {
    attributes[method].mockResolvedValue([createAttribute()]);

    const result = await useCase.list(options as never);

    expect(result).toHaveLength(1);
    if (arg) expect(attributes[method]).toHaveBeenCalledWith(arg);
    else expect(attributes[method]).toHaveBeenCalled();
    expect(attributes.findAllAttributes).not.toHaveBeenCalled();
  });

  it('should delegate id/code lookups, values and delete', async () => {
    const attribute = createAttribute();
    attributes.findAttributeById.mockResolvedValue(attribute);
    attributes.findAttributeByCode.mockResolvedValue(attribute);
    attributes.findAttributeValues.mockResolvedValue([createAttributeValue()]);
    attributes.deleteAttribute.mockResolvedValue(true);

    expect(await useCase.findById('a-1')).toBe(attribute);
    expect(attributes.findAttributeById).toHaveBeenCalledWith('a-1');
    expect(await useCase.findByCode('color')).toBe(attribute);
    expect(attributes.findAttributeByCode).toHaveBeenCalledWith('color');
    expect(await useCase.findValues('a-1')).toHaveLength(1);
    expect(attributes.findAttributeValues).toHaveBeenCalledWith('a-1');
    expect(await useCase.delete('a-1')).toBe(true);
    expect(attributes.deleteAttribute).toHaveBeenCalledWith('a-1');
  });
});
