import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ListCatalogFeaturesCommand, ListCatalogFeaturesUseCase } from './ListCatalogFeatures';
import type { ProductRepository } from '../../domain/repositories/ProductRepository';
import type { CatalogFeature } from '../../domain/entities/CatalogFeature';

const feature = (productId: string): CatalogFeature => ({ productId }) as CatalogFeature;

describe('ListCatalogFeaturesUseCase', () => {
  it('should pass organization, cursor and limit to the repository', async () => {
    const productRepository = lazyMock<ProductRepository>();
    productRepository.listCatalogFeatureRows.mockResolvedValue([feature('p1')]);

    const result = await new ListCatalogFeaturesUseCase(productRepository).execute(new ListCatalogFeaturesCommand('org-1', 'p0', 10));

    expect(productRepository.listCatalogFeatureRows).toHaveBeenCalledWith({ organizationId: 'org-1', afterProductId: 'p0', limit: 10 });
    expect(result.features).toHaveLength(1);
  });

  it('should return the last product id as cursor when the page is full', async () => {
    const productRepository = lazyMock<ProductRepository>();
    productRepository.listCatalogFeatureRows.mockResolvedValue([feature('p1'), feature('p2')]);

    const result = await new ListCatalogFeaturesUseCase(productRepository).execute(new ListCatalogFeaturesCommand(undefined, undefined, 2));

    expect(result.nextCursor).toBe('p2');
  });

  it('should return a null cursor on a partial page', async () => {
    const productRepository = lazyMock<ProductRepository>();
    productRepository.listCatalogFeatureRows.mockResolvedValue([feature('p1')]);

    const result = await new ListCatalogFeaturesUseCase(productRepository).execute(
      new ListCatalogFeaturesCommand(undefined, undefined, 10),
    );

    expect(result.nextCursor).toBeNull();
  });
});
