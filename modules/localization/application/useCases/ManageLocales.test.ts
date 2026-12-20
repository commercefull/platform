import '../../tests/testUtils';
import { createCountry } from '../../tests/testUtils';
import { ManageLocalesUseCase } from './ManageLocales';
import type { LocaleRecord } from '../../domain/entities/LocalizationModel';
import { CountryNotFoundError, LocaleNotFoundError, LocalizationValidationError } from '../../domain/errors/LocalizationErrors';

type LocalePort = ConstructorParameters<typeof ManageLocalesUseCase>[0];
type CountryPort = ConstructorParameters<typeof ManageLocalesUseCase>[1];

const createLocale = (overrides: Partial<LocaleRecord> = {}): LocaleRecord => ({
  localeId: 'loc-1',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  code: 'en-US',
  name: 'English (US)',
  nativeName: 'English',
  language: 'en',
  countryCode: 'US',
  isActive: true,
  isDefault: true,
  textDirection: 'ltr',
  dateFormat: 'MM/DD/YYYY',
  timeFormat: 'hh:mm a',
  timeZone: 'America/New_York',
  defaultCurrencyId: null,
  numberFormat: null,
  fallbackLocaleId: null,
  flagIcon: null,
  ...overrides,
});

const localePort = (): jest.Mocked<LocalePort> =>
  ({
    findAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    findByCode: jest.fn().mockResolvedValue(null),
    findDefault: jest.fn().mockResolvedValue(null),
    findByLanguage: jest.fn().mockResolvedValue([]),
    findByCountryCode: jest.fn().mockResolvedValue([]),
    findByCurrency: jest.fn().mockResolvedValue([]),
    getStatistics: jest.fn().mockResolvedValue({}),
    create: jest.fn(),
    update: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(true),
    setAsDefault: jest.fn().mockResolvedValue(null),
    activate: jest.fn().mockResolvedValue(null),
    deactivate: jest.fn().mockResolvedValue(null),
  }) as jest.Mocked<LocalePort>;

const countryPort = (): jest.Mocked<CountryPort> =>
  ({
    findAll: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    findByCode: jest.fn().mockResolvedValue(null),
    findByRegion: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    update: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(true),
    activate: jest.fn().mockResolvedValue(null),
    deactivate: jest.fn().mockResolvedValue(null),
  }) as jest.Mocked<CountryPort>;

describe('ManageLocalesUseCase', () => {
  let locales: jest.Mocked<LocalePort>;
  let countries: jest.Mocked<CountryPort>;
  let useCase: ManageLocalesUseCase;

  beforeEach(() => {
    locales = localePort();
    countries = countryPort();
    useCase = new ManageLocalesUseCase(locales, countries);
  });

  it('should filter locales by language, country, or currency when those filters are set', async () => {
    await useCase.listLocales({ language: 'en' });
    expect(locales.findByLanguage).toHaveBeenCalledWith('en');
    expect(locales.findAll).not.toHaveBeenCalled();

    await useCase.listLocales({ countryCode: 'US' });
    expect(locales.findByCountryCode).toHaveBeenCalledWith('US');

    await useCase.listLocales({ currency: 'USD' });
    expect(locales.findByCurrency).toHaveBeenCalledWith('USD');

    await useCase.listLocales({ activeOnly: true });
    expect(locales.findAll).toHaveBeenCalledWith(true);
  });

  it('should expose read-through lookups that do not throw on misses', async () => {
    const locale = createLocale();
    locales.findAll.mockResolvedValue([locale]);
    locales.findByCode.mockResolvedValue(locale);
    locales.findDefault.mockResolvedValue(locale);
    countries.findByCode.mockResolvedValue(createCountry());
    countries.findAll.mockResolvedValue([createCountry()]);

    expect(await useCase.findLocales(true)).toEqual([locale]);
    expect(await useCase.findLocaleByCode('en-US')).toBe(locale);
    expect(await useCase.findDefaultLocale()).toBe(locale);
    expect(await useCase.findCountryByCode('US')).toBeTruthy();
    expect(await useCase.findCountries(false)).toHaveLength(1);
    expect(locales.findAll).toHaveBeenCalledWith(true);
  });

  it('should return a locale by id or throw LocaleNotFoundError', async () => {
    locales.findById.mockResolvedValue(createLocale());
    expect(await useCase.getLocaleById('loc-1')).toBeTruthy();

    locales.findById.mockResolvedValue(null);
    await expect(useCase.getLocaleById('missing')).rejects.toThrow(LocaleNotFoundError);
  });

  it('should throw LocaleNotFoundError for missing code and default lookups', async () => {
    await expect(useCase.getLocaleByCode('xx')).rejects.toThrow(LocaleNotFoundError);
    await expect(useCase.getDefaultLocale()).rejects.toThrow(LocaleNotFoundError);
  });

  it('should create a locale when required fields are present', async () => {
    const locale = createLocale();
    locales.create.mockResolvedValue(locale);
    const params = { code: 'fr-FR', name: 'French', language: 'fr' } as never;

    expect(await useCase.createLocale(params)).toBe(locale);
    expect(locales.create).toHaveBeenCalledWith(params);
  });

  it.each([[{}], [{ code: 'x' }], [{ code: 'x', name: 'y' }]])(
    'should reject locale creation missing required fields: %j',
    async params => {
      await expect(useCase.createLocale(params as never)).rejects.toThrow(LocalizationValidationError);
      expect(locales.create).not.toHaveBeenCalled();
    },
  );

  it('should throw LocaleNotFoundError when update/delete/activate target a missing locale', async () => {
    await expect(useCase.updateLocale('missing', { name: 'x' })).rejects.toThrow(LocaleNotFoundError);

    locales.delete.mockResolvedValue(false);
    await expect(useCase.deleteLocale('missing')).rejects.toThrow(LocaleNotFoundError);

    await expect(useCase.setLocaleAsDefault('missing')).rejects.toThrow(LocaleNotFoundError);
    await expect(useCase.activateLocale('missing')).rejects.toThrow(LocaleNotFoundError);
    await expect(useCase.deactivateLocale('missing')).rejects.toThrow(LocaleNotFoundError);
  });

  it('should update, delete and toggle locales when they exist', async () => {
    const locale = createLocale();
    locales.update.mockResolvedValue(locale);
    locales.setAsDefault.mockResolvedValue(locale);
    locales.activate.mockResolvedValue(locale);
    locales.deactivate.mockResolvedValue(locale);

    expect(await useCase.updateLocale('loc-1', { name: 'x' })).toBe(locale);
    await useCase.deleteLocale('loc-1');
    expect(locales.delete).toHaveBeenCalledWith('loc-1');
    expect(await useCase.setLocaleAsDefault('loc-1')).toBe(locale);
    expect(await useCase.activateLocale('loc-1')).toBe(locale);
    expect(await useCase.deactivateLocale('loc-1')).toBe(locale);
  });

  it('should filter countries by region when set', async () => {
    countries.findByRegion.mockResolvedValue([createCountry()]);

    await useCase.listCountries({ region: 'Europe' });
    expect(countries.findByRegion).toHaveBeenCalledWith('Europe');
    expect(countries.findAll).not.toHaveBeenCalled();

    await useCase.listCountries({ activeOnly: true });
    expect(countries.findAll).toHaveBeenCalledWith(true);
  });

  it('should throw CountryNotFoundError on missing country lookups and mutations', async () => {
    await expect(useCase.getCountryById('missing')).rejects.toThrow(CountryNotFoundError);
    await expect(useCase.getCountryByCode('XX')).rejects.toThrow(CountryNotFoundError);
    await expect(useCase.updateCountry('missing', { name: 'x' })).rejects.toThrow(CountryNotFoundError);

    countries.delete.mockResolvedValue(false);
    await expect(useCase.deleteCountry('missing')).rejects.toThrow(CountryNotFoundError);
    await expect(useCase.activateCountry('missing')).rejects.toThrow(CountryNotFoundError);
    await expect(useCase.deactivateCountry('missing')).rejects.toThrow(CountryNotFoundError);
  });

  it('should create a country when code and name are present', async () => {
    const country = createCountry();
    countries.create.mockResolvedValue(country);
    const params = { code: 'DE', name: 'Germany' } as never;

    expect(await useCase.createCountry(params)).toBe(country);
    expect(countries.create).toHaveBeenCalledWith(params);
  });

  it.each([[{}], [{ code: 'DE' }]])('should reject country creation missing fields: %j', async params => {
    await expect(useCase.createCountry(params as never)).rejects.toThrow(LocalizationValidationError);
    expect(countries.create).not.toHaveBeenCalled();
  });

  it('should delegate statistics and list getters to the ports', async () => {
    locales.getStatistics.mockResolvedValue({ total: 3 });
    countries.findByRegion.mockResolvedValue([createCountry()]);
    locales.findByLanguage.mockResolvedValue([createLocale()]);
    locales.findByCountryCode.mockResolvedValue([createLocale()]);

    expect(await useCase.getStatistics()).toEqual({ total: 3 });
    expect(await useCase.getCountriesByRegion('Europe')).toHaveLength(1);
    expect(await useCase.getLocalesByLanguage('en')).toHaveLength(1);
    expect(await useCase.getLocalesByCountry('US')).toHaveLength(1);
  });
});
