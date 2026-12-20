import '../../tests/testUtils';
import { createProduct, lazyMock } from '../../tests/testUtils';
import { GetProductCardsCommand, GetProductCardsUseCase } from './GetProductCards';
import type { ProductRepository } from '../../domain/repositories/ProductRepository';
import type { ProductPricingPort, ProductPriceInfo } from '../ports/ProductPricingPort';

const price = (overrides: Partial<ProductPriceInfo> = {}): ProductPriceInfo => ({
  productBasePriceId: 'bp-1',
  productId: 'p1',
  productVariantId: null,
  currencyCode: 'USD',
  priceCents: 1000,
  salePriceCents: null,
  compareAtPriceCents: null,
  costPriceCents: null,
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

describe('GetProductCardsUseCase', () => {
  let productRepository: jest.Mocked<ProductRepository>;
  let pricingPort: jest.Mocked<ProductPricingPort>;
  let useCase: GetProductCardsUseCase;

  beforeEach(() => {
    productRepository = lazyMock<ProductRepository>();
    pricingPort = lazyMock<ProductPricingPort>();
    pricingPort.getBasePrices.mockResolvedValue([]);
    useCase = new GetProductCardsUseCase(productRepository, pricingPort);
  });

  it('should return an empty list without hitting the ports when no ids are given', async () => {
    expect(await useCase.execute(new GetProductCardsCommand([]))).toEqual([]);
    expect(await useCase.execute(new GetProductCardsCommand(['', '']))).toEqual([]);
    expect(productRepository.findByIds).not.toHaveBeenCalled();
  });

  it('should dedupe ids, preserve caller ordering and skip missing products', async () => {
    const p2 = createProduct({ productId: 'p2', name: 'Second' });
    const p1 = createProduct({ productId: 'p1', name: 'First' });
    productRepository.findByIds.mockResolvedValue([p1, p2]);

    const result = await useCase.execute(new GetProductCardsCommand(['p2', 'p1', 'p2', 'gone']));

    expect(productRepository.findByIds).toHaveBeenCalledWith(['p2', 'p1', 'gone']);
    expect(result.map(c => c.productId)).toEqual(['p2', 'p1']);
  });

  it('should merge base prices into cards and compute sale fields', async () => {
    productRepository.findByIds.mockResolvedValue([createProduct({ productId: 'p1' })]);
    pricingPort.getBasePrices.mockResolvedValue([price({ productId: 'p1', priceCents: 1000, salePriceCents: 800 })]);

    const card = (await useCase.execute(new GetProductCardsCommand(['p1'], 'USD')))[0]!;

    expect(pricingPort.getBasePrices).toHaveBeenCalledWith(['p1'], 'USD');
    expect(card.basePriceCents).toBe(1000);
    expect(card.salePriceCents).toBe(800);
    expect(card.effectivePriceCents).toBe(800);
    expect(card.isOnSale).toBe(true);
    expect(card.currency).toBe('USD');
  });

  it('should ignore variant-level price rows when building cards', async () => {
    productRepository.findByIds.mockResolvedValue([createProduct({ productId: 'p1' })]);
    pricingPort.getBasePrices.mockResolvedValue([price({ productId: 'p1', productVariantId: 'v-1', priceCents: 999 })]);

    const card = (await useCase.execute(new GetProductCardsCommand(['p1'])))[0]!;

    expect(card.basePriceCents).toBe(0);
    expect(card.salePriceCents).toBeNull();
    expect(card.isOnSale).toBe(false);
  });

  it('should still return cards when the pricing port fails', async () => {
    productRepository.findByIds.mockResolvedValue([createProduct({ productId: 'p1' })]);
    pricingPort.getBasePrices.mockRejectedValue(new Error('pricing down'));

    const card = (await useCase.execute(new GetProductCardsCommand(['p1'])))[0]!;

    expect(card.productId).toBe('p1');
    expect(card.effectivePriceCents).toBe(0);
  });

  it('should prefer the primary image and fall back to the first image', async () => {
    const product = createProduct({ productId: 'p1' });
    product.addImage({ imageId: 'i1', url: 'https://cdn/secondary.png', position: 0, isPrimary: false });
    product.addImage({ imageId: 'i2', url: 'https://cdn/primary.png', position: 1, isPrimary: true });
    productRepository.findByIds.mockResolvedValue([product]);

    const card = (await useCase.execute(new GetProductCardsCommand(['p1'])))[0]!;

    expect(card.primaryImageUrl).toBe('https://cdn/primary.png');
  });
});
