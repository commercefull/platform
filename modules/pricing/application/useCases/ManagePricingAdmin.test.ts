import '../../tests/testUtils';
import { createCurrency } from '../../tests/testUtils';
import { ManagePricingAdminUseCase, type ManagePricingAdminDeps } from './ManagePricingAdmin';

const deps = () => ({
  currencies: {
    getAllCurrencies: jest.fn().mockResolvedValue([]),
    getDefaultCurrency: jest.fn().mockResolvedValue(null),
    updateExchangeRates: jest.fn().mockResolvedValue([]),
    getCurrencyRegions: jest.fn().mockResolvedValue([]),
    getCurrencyRegionById: jest.fn().mockResolvedValue(null),
    deleteCurrencyRegion: jest.fn().mockResolvedValue(true),
  },
  rules: {
    findAllRules: jest.fn().mockResolvedValue([]),
    countRules: jest.fn().mockResolvedValue(0),
    findById: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn().mockResolvedValue(true),
  },
  currencyPriceRules: {
    findByCurrencyCode: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(true),
  },
  tierPrices: {
    findAll: jest.fn().mockResolvedValue({ tierPrices: [], total: 0 }),
    findById: jest.fn().mockResolvedValue(null),
    update: jest.fn(),
    delete: jest.fn().mockResolvedValue(true),
  },
  customerPrices: {
    findPriceListById: jest.fn().mockResolvedValue(null),
    findPriceListsForCustomer: jest.fn().mockResolvedValue([]),
    createPriceList: jest.fn(),
    updatePriceList: jest.fn(),
    deletePriceList: jest.fn().mockResolvedValue(true),
    findPricesByPriceListId: jest.fn().mockResolvedValue([]),
  },
  basePrices: { upsert: jest.fn() },
  priceLists: { create: jest.fn() },
});

describe('ManagePricingAdminUseCase', () => {
  let d: ReturnType<typeof deps>;
  let useCase: ManagePricingAdminUseCase;

  beforeEach(() => {
    d = deps();
    useCase = new ManagePricingAdminUseCase(d as unknown as ManagePricingAdminDeps);
  });

  it('should delegate currency reads and mutations', async () => {
    d.currencies.getAllCurrencies.mockResolvedValue([createCurrency()]);
    d.currencies.getDefaultCurrency.mockResolvedValue(createCurrency());
    d.currencies.updateExchangeRates.mockResolvedValue([createCurrency()]);
    d.currencies.getCurrencyRegions.mockResolvedValue([{ currencyRegionId: 'cr-1' }] as never);
    d.currencies.getCurrencyRegionById.mockResolvedValue({ currencyRegionId: 'cr-1' } as never);

    expect(await useCase.getAllCurrencies(true)).toHaveLength(1);
    expect(d.currencies.getAllCurrencies).toHaveBeenCalledWith(true);
    expect(await useCase.getDefaultCurrency()).toBeTruthy();
    expect(await useCase.updateExchangeRates('ecb')).toHaveLength(1);
    expect(d.currencies.updateExchangeRates).toHaveBeenCalledWith('ecb');
    expect(await useCase.getCurrencyRegions(true)).toHaveLength(1);
    expect(await useCase.getCurrencyRegionById('cr-1')).toBeTruthy();
    expect(await useCase.deleteCurrencyRegion('cr-1')).toBe(true);
    expect(d.currencies.deleteCurrencyRegion).toHaveBeenCalledWith('cr-1');
  });

  it('should delegate pricing-rule CRUD', async () => {
    const filters = { status: 'active' } as never;
    const pagination = { limit: 10 } as never;
    d.rules.findAllRules.mockResolvedValue([{ id: 'r-1' }] as never);
    d.rules.countRules.mockResolvedValue(3);
    d.rules.findById.mockResolvedValue({ id: 'r-1' } as never);

    expect(await useCase.findAllRules(filters, pagination)).toHaveLength(1);
    expect(d.rules.findAllRules).toHaveBeenCalledWith(filters, pagination);
    expect(await useCase.countRules(filters)).toBe(3);
    expect(await useCase.findRuleById('r-1')).toBeTruthy();

    await useCase.createRule({ name: 'r' } as never);
    expect(d.rules.create).toHaveBeenCalledWith({ name: 'r' });
    await useCase.updateRule('r-1', { name: 'r2' } as never);
    expect(d.rules.update).toHaveBeenCalledWith('r-1', { name: 'r2' });
    expect(await useCase.deleteRule('r-1')).toBe(true);
  });

  it('should delegate currency price rule reads and deletes', async () => {
    d.currencyPriceRules.findByCurrencyCode.mockResolvedValue([{ id: 'cpr-1' }] as never);
    d.currencyPriceRules.findById.mockResolvedValue({ id: 'cpr-1' } as never);

    expect(await useCase.findCurrencyPriceRulesByCurrency('USD', true)).toHaveLength(1);
    expect(d.currencyPriceRules.findByCurrencyCode).toHaveBeenCalledWith('USD', true);
    expect(await useCase.findCurrencyPriceRuleById('cpr-1')).toBeTruthy();
    expect(await useCase.deleteCurrencyPriceRule('cpr-1')).toBe(true);
  });

  it('should return rules for one currency when a currency code is given', async () => {
    d.currencyPriceRules.findByCurrencyCode.mockResolvedValue([{ id: 'cpr-1' }] as never);

    const result = await useCase.getAllPriceRules('EUR', true);

    expect(result).toHaveLength(1);
    expect(d.currencyPriceRules.findByCurrencyCode).toHaveBeenCalledWith('EUR', true);
    expect(d.currencies.getAllCurrencies).not.toHaveBeenCalled();
  });

  it('should aggregate price rules across all currencies when no code is given', async () => {
    d.currencies.getAllCurrencies.mockResolvedValue([createCurrency({ code: 'USD' }), createCurrency({ code: 'EUR' })]);
    d.currencyPriceRules.findByCurrencyCode
      .mockResolvedValueOnce([{ id: 'usd-rule' } as never])
      .mockResolvedValueOnce([{ id: 'eur-1' } as never, { id: 'eur-2' } as never]);

    const result = await useCase.getAllPriceRules(undefined, true);

    expect(d.currencies.getAllCurrencies).toHaveBeenCalledWith(true);
    expect(d.currencyPriceRules.findByCurrencyCode).toHaveBeenNthCalledWith(1, 'USD', true);
    expect(d.currencyPriceRules.findByCurrencyCode).toHaveBeenNthCalledWith(2, 'EUR', true);
    expect(result).toHaveLength(3);
  });

  it('should delegate tier price CRUD', async () => {
    const options = { productId: 'p1', limit: 10 } as never;
    d.tierPrices.findAll.mockResolvedValue({ tierPrices: [{ id: 't-1' } as never], total: 1 });
    d.tierPrices.findById.mockResolvedValue({ id: 't-1' } as never);

    expect(await useCase.findTierPrices(options)).toMatchObject({ total: 1 });
    expect(d.tierPrices.findAll).toHaveBeenCalledWith(options);
    expect(await useCase.findTierPriceById('t-1')).toBeTruthy();
    await useCase.updateTierPrice('t-1', { quantity: 5 } as never);
    expect(d.tierPrices.update).toHaveBeenCalledWith('t-1', { quantity: 5 });
    expect(await useCase.deleteTierPrice('t-1')).toBe(true);
  });

  it('should delegate customer price list operations', async () => {
    d.customerPrices.findPriceListById.mockResolvedValue({ id: 'pl-1' } as never);
    d.customerPrices.findPriceListsForCustomer.mockResolvedValue([{ id: 'pl-1' } as never]);
    d.customerPrices.findPricesByPriceListId.mockResolvedValue([{ id: 'cp-1' } as never]);

    expect(await useCase.findPriceListById('pl-1')).toBeTruthy();
    expect(await useCase.findPriceListsForCustomer('cust-1', ['g-1'])).toHaveLength(1);
    expect(d.customerPrices.findPriceListsForCustomer).toHaveBeenCalledWith('cust-1', ['g-1']);
    expect(await useCase.findPricesByPriceListId('pl-1')).toHaveLength(1);

    await useCase.createCustomerPriceList({ name: 'VIP' } as never);
    expect(d.customerPrices.createPriceList).toHaveBeenCalledWith({ name: 'VIP' });
    await useCase.updateCustomerPriceList('pl-1', { name: 'VIP2' } as never);
    expect(d.customerPrices.updatePriceList).toHaveBeenCalledWith('pl-1', { name: 'VIP2' });
    expect(await useCase.deleteCustomerPriceList('pl-1')).toBe(true);
  });

  it('should upsert base prices and create price lists', async () => {
    const basePriceParams = { productId: 'p1', currencyCode: 'USD' } as never;
    const priceListParams = { name: 'Retail', isActive: true };

    await useCase.upsertBasePrice(basePriceParams);
    expect(d.basePrices.upsert).toHaveBeenCalledWith(basePriceParams);

    await useCase.createPriceList(priceListParams);
    expect(d.priceLists.create).toHaveBeenCalledWith(priceListParams);
  });
});
