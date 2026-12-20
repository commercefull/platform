import '../../tests/testUtils';
import { createMarket, createMarketRepository } from '../../tests/testUtils';
import { MarketNotFoundError } from '../../domain/errors/StoreErrors';
import { ResolveMarketContextCommand, ResolveMarketContextUseCase } from './ResolveMarketContext';

describe('ResolveMarketContextUseCase', () => {
  let repository: ReturnType<typeof createMarketRepository>;
  let useCase: ResolveMarketContextUseCase;

  beforeEach(() => {
    repository = createMarketRepository();
    useCase = new ResolveMarketContextUseCase(repository);
  });

  describe('execute', () => {
    it('should return the market context when the hostname resolves to an active market', async () => {
      const market = createMarket({ status: 'active' });
      repository.findByHostname.mockResolvedValue(market);

      const result = await useCase.execute(new ResolveMarketContextCommand('de.eu.example.com'));

      expect(repository.findByHostname).toHaveBeenCalledWith('de.eu.example.com');
      expect(result).toMatchObject({
        marketId: 'market-1',
        code: 'EU',
        countryCodes: ['DE', 'FR'],
        defaultCurrencyCode: 'EUR',
        currencyCode: 'EUR',
        defaultLocaleCode: 'en-GB',
        localeCode: 'en-GB',
        taxDisplayMode: 'exclusive_tax',
      });
    });

    it('should apply supported currency and locale overrides', async () => {
      repository.findByHostname.mockResolvedValue(createMarket({ status: 'active' }));

      const result = await useCase.execute(new ResolveMarketContextCommand('de.eu.example.com', 'gbp', 'de-DE'));

      expect(result.currencyCode).toBe('GBP');
      expect(result.localeCode).toBe('de-DE');
    });

    it('should fall back to market defaults when overrides are unsupported', async () => {
      repository.findByHostname.mockResolvedValue(createMarket({ status: 'active' }));

      const result = await useCase.execute(new ResolveMarketContextCommand('de.eu.example.com', 'JPY', 'fr-FR'));

      expect(result.currencyCode).toBe('EUR');
      expect(result.localeCode).toBe('en-GB');
    });

    it('should throw MarketNotFoundError when the hostname does not resolve', async () => {
      repository.findByHostname.mockResolvedValue(null);

      await expect(useCase.execute(new ResolveMarketContextCommand('unknown.example.com'))).rejects.toThrow(MarketNotFoundError);
    });

    it('should throw MarketNotFoundError when the market is inactive', async () => {
      repository.findByHostname.mockResolvedValue(createMarket({ status: 'draft' }));

      await expect(useCase.execute(new ResolveMarketContextCommand('de.eu.example.com'))).rejects.toThrow(MarketNotFoundError);
    });
  });

  describe('executeForMarket', () => {
    it('should resolve the context for an explicit market id', async () => {
      repository.findById.mockResolvedValue(createMarket({ status: 'active' }));

      const result = await useCase.executeForMarket('market-1');

      expect(repository.findById).toHaveBeenCalledWith('market-1');
      expect(result.marketId).toBe('market-1');
      expect(result.capabilities).toEqual(expect.any(Object));
    });

    it('should throw MarketNotFoundError when the market id is missing or inactive', async () => {
      repository.findById.mockResolvedValue(null);
      await expect(useCase.executeForMarket('missing')).rejects.toThrow(MarketNotFoundError);

      repository.findById.mockResolvedValue(createMarket({ status: 'disabled' }));
      await expect(useCase.executeForMarket('disabled')).rejects.toThrow(MarketNotFoundError);
    });
  });
});
