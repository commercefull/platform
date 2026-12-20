import '../../tests/testUtils';
import { createCustomerTaxExemption } from '../../tests/testUtils';
import { ManageTaxRecordsUseCase } from './ManageTaxRecords';

type QueryPort = ConstructorParameters<typeof ManageTaxRecordsUseCase>[0];
type CommandPort = ConstructorParameters<typeof ManageTaxRecordsUseCase>[1];

const createQueryPort = (): jest.Mocked<QueryPort> => ({
  findTaxRateById: jest.fn(),
  findAllTaxRates: jest.fn(),
  findTaxRatesByCategoryAndZone: jest.fn(),
  findTaxZoneById: jest.fn(),
  findTaxZoneForAddress: jest.fn(),
  findAllTaxZones: jest.fn(),
  findTaxCategoryById: jest.fn(),
  findTaxCategoryByCode: jest.fn(),
  findAllTaxCategories: jest.fn(),
  findDefaultTaxCategory: jest.fn(),
  findCustomerTaxExemptions: jest.fn(),
  findTaxExemptionsByCustomerId: jest.fn(),
  findAllTaxExemptions: jest.fn(),
});

const createCommandPort = (): jest.Mocked<CommandPort> => ({
  createTaxRate: jest.fn(),
  updateTaxRate: jest.fn(),
  deleteTaxRate: jest.fn(),
  updateTaxCategory: jest.fn(),
  deleteTaxCategory: jest.fn(),
  deleteTaxZone: jest.fn(),
});

describe('ManageTaxRecordsUseCase', () => {
  let query: jest.Mocked<QueryPort>;
  let commands: jest.Mocked<CommandPort>;
  let useCase: ManageTaxRecordsUseCase;

  beforeEach(() => {
    query = createQueryPort();
    commands = createCommandPort();
    useCase = new ManageTaxRecordsUseCase(query, commands);
  });

  describe('rates', () => {
    it('should delegate rate reads to the query port', async () => {
      query.findTaxRateById.mockResolvedValue({ id: 'r-1' } as never);
      query.findAllTaxRates.mockResolvedValue([{ id: 'r-1' }] as never);
      query.findTaxRatesByCategoryAndZone.mockResolvedValue([{ id: 'r-1' }] as never);

      expect(await useCase.findTaxRateById('r-1')).toEqual({ id: 'r-1' });
      expect(query.findTaxRateById).toHaveBeenCalledWith('r-1');

      await useCase.findAllTaxRates(true, 'DE', 'BE', 10, 5);
      expect(query.findAllTaxRates).toHaveBeenCalledWith(true, 'DE', 'BE', 10, 5);

      await useCase.findTaxRatesByCategoryAndZone('cat-1', 'zone-1', true);
      expect(query.findTaxRatesByCategoryAndZone).toHaveBeenCalledWith('cat-1', 'zone-1', true);
    });

    it('should delegate rate writes to the command port', async () => {
      commands.createTaxRate.mockResolvedValue({ id: 'r-1' } as never);
      commands.updateTaxRate.mockResolvedValue({ id: 'r-1' } as never);
      commands.deleteTaxRate.mockResolvedValue(true);

      const input = { name: 'VAT 19%', rate: 0.19 } as never;
      expect(await useCase.createTaxRate(input)).toEqual({ id: 'r-1' });
      expect(commands.createTaxRate).toHaveBeenCalledWith(input);
      expect(await useCase.updateTaxRate('r-1', { rate: 0.21 })).toEqual({ id: 'r-1' });
      expect(commands.updateTaxRate).toHaveBeenCalledWith('r-1', { rate: 0.21 });
      expect(await useCase.deleteTaxRate('r-1')).toBe(true);
    });
  });

  describe('zones', () => {
    it('should delegate zone reads and deletes', async () => {
      query.findTaxZoneById.mockResolvedValue({ id: 'z-1' } as never);
      query.findTaxZoneForAddress.mockResolvedValue({ id: 'z-1' } as never);
      query.findAllTaxZones.mockResolvedValue([{ id: 'z-1' }] as never);
      commands.deleteTaxZone.mockResolvedValue(true);

      expect(await useCase.findTaxZoneById('z-1')).toEqual({ id: 'z-1' });

      await useCase.findTaxZoneForAddress('DE', 'BE', '10115', 'Berlin');
      expect(query.findTaxZoneForAddress).toHaveBeenCalledWith('DE', 'BE', '10115', 'Berlin');

      await useCase.findAllTaxZones(true, 10, 0);
      expect(query.findAllTaxZones).toHaveBeenCalledWith(true, 10, 0);

      expect(await useCase.deleteTaxZone('z-1')).toBe(true);
    });
  });

  describe('categories', () => {
    it('should delegate category reads and writes', async () => {
      query.findTaxCategoryById.mockResolvedValue({ id: 'c-1' } as never);
      query.findTaxCategoryByCode.mockResolvedValue({ id: 'c-1' } as never);
      query.findAllTaxCategories.mockResolvedValue([{ id: 'c-1' }] as never);
      query.findDefaultTaxCategory.mockResolvedValue({ id: 'c-1' } as never);
      commands.updateTaxCategory.mockResolvedValue({ id: 'c-1' } as never);
      commands.deleteTaxCategory.mockResolvedValue(true);

      expect(await useCase.findTaxCategoryById('c-1')).toEqual({ id: 'c-1' });
      expect(await useCase.findTaxCategoryByCode('STANDARD')).toEqual({ id: 'c-1' });
      expect(query.findTaxCategoryByCode).toHaveBeenCalledWith('STANDARD');
      expect(await useCase.findAllTaxCategories(true, 10, 0)).toHaveLength(1);
      expect(await useCase.findDefaultTaxCategory()).toEqual({ id: 'c-1' });
      expect(await useCase.updateTaxCategory('c-1', { name: 'Reduced' })).toEqual({ id: 'c-1' });
      expect(await useCase.deleteTaxCategory('c-1')).toBe(true);
    });
  });

  describe('exemptions', () => {
    it('should delegate exemption reads', async () => {
      const exemption = createCustomerTaxExemption();
      query.findCustomerTaxExemptions.mockResolvedValue([exemption] as never);
      query.findTaxExemptionsByCustomerId.mockResolvedValue([exemption]);
      query.findAllTaxExemptions.mockResolvedValue([exemption] as never);

      expect(await useCase.findCustomerTaxExemptions('cust-1', 'approved')).toEqual([exemption]);
      expect(query.findCustomerTaxExemptions).toHaveBeenCalledWith('cust-1', 'approved');
      expect(await useCase.findTaxExemptionsByCustomerId('cust-1')).toEqual([exemption]);
      expect(await useCase.findAllTaxExemptions('pending', 10, 0)).toEqual([exemption]);
      expect(query.findAllTaxExemptions).toHaveBeenCalledWith('pending', 10, 0);
    });
  });
});
