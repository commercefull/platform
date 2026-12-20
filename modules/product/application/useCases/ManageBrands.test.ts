import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageBrandsUseCase } from './ManageBrands';
import { Brand } from '../../domain/entities/Brand';
import type { BrandRepository } from '../../domain/repositories/BrandRepository';

const createBrand = (overrides: Record<string, unknown> = {}): Brand =>
  Brand.create({ organizationId: 'org-1', name: 'Acme', ...overrides });

describe('ManageBrandsUseCase', () => {
  let brands: jest.Mocked<BrandRepository>;
  let useCase: ManageBrandsUseCase;

  beforeEach(() => {
    brands = lazyMock<BrandRepository>();
    useCase = new ManageBrandsUseCase(brands);
  });

  it('should delegate brand lookups', async () => {
    const brand = createBrand();
    brands.findById.mockResolvedValue(brand);
    brands.findBySlug.mockResolvedValue(brand);
    brands.findByOrganization.mockResolvedValue({ data: [brand], total: 1 } as never);
    brands.findAll.mockResolvedValue({ data: [brand], total: 1 } as never);
    brands.findActive.mockResolvedValue([brand]);
    brands.countByOrganization.mockResolvedValue(2);

    expect(await useCase.findById('b-1')).toBe(brand);
    expect(await useCase.findBySlug('acme')).toBe(brand);
    expect(await useCase.findByOrganization('org-1', { limit: 10 } as never)).toMatchObject({ total: 1 });
    expect(brands.findByOrganization).toHaveBeenCalledWith('org-1', { limit: 10 });
    expect(await useCase.findAll({ isActive: true } as never, { limit: 5 } as never)).toMatchObject({ total: 1 });
    expect(await useCase.findActive('org-1')).toEqual([brand]);
    expect(await useCase.countByOrganization('org-1')).toBe(2);
  });

  it('should create a brand entity and persist it', async () => {
    brands.create.mockImplementation(async b => b);

    const result = await useCase.create({ organizationId: 'org-1', name: 'Acme', slug: 'acme' });

    expect(result).toBeInstanceOf(Brand);
    expect(result.name).toBe('Acme');
    expect(brands.create).toHaveBeenCalledWith(expect.any(Brand));
  });

  it('should update brand details and persist', async () => {
    const brand = createBrand();
    brands.findById.mockResolvedValue(brand);
    brands.update.mockImplementation(async b => b);

    const result = await useCase.updateDetails('b-1', { name: 'Acme Corp', website: 'https://acme.com' });

    expect(result?.name).toBe('Acme Corp');
    expect(brands.update).toHaveBeenCalledWith(brand);
  });

  it('should apply the requested status transition during updateDetails', async () => {
    const brand = createBrand();
    brands.findById.mockResolvedValue(brand);
    brands.update.mockImplementation(async b => b);

    const result = await useCase.updateDetails('b-1', {}, 'archived');

    expect(result?.status).toBe('archived');
  });

  it('should return null when updating a brand that does not exist', async () => {
    brands.findById.mockResolvedValue(null);

    expect(await useCase.updateDetails('missing', { name: 'x' })).toBeNull();
    expect(brands.update).not.toHaveBeenCalled();
  });

  it('should update an existing brand entity and delete by id', async () => {
    const brand = createBrand();
    brands.update.mockResolvedValue(brand);

    expect(await useCase.update(brand)).toBe(brand);
    expect(brands.update).toHaveBeenCalledWith(brand);

    await useCase.delete('b-1');
    expect(brands.delete).toHaveBeenCalledWith('b-1');
  });
});
