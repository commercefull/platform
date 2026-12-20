import '../../tests/testUtils';
import { ManageFulfillmentLocationsUseCase } from './ManageFulfillmentLocations';
import {
  FulfillmentLocationNotFoundError,
  FulfillmentPartnerNotFoundError,
  FulfillmentValidationError,
} from '../../domain/errors/FulfillmentErrors';

type LocationPort = ConstructorParameters<typeof ManageFulfillmentLocationsUseCase>[0];
type PartnerPort = ConstructorParameters<typeof ManageFulfillmentLocationsUseCase>[1];

const locationPort = (): jest.Mocked<LocationPort> =>
  ({
    create: jest.fn(),
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    update: jest.fn(),
    activate: jest.fn(),
    deactivate: jest.fn(),
    deleteLocation: jest.fn(),
    findNearestLocations: jest.fn(),
  }) as jest.Mocked<LocationPort>;

const partnerPort = (): jest.Mocked<PartnerPort> =>
  ({
    findAll: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  }) as jest.Mocked<PartnerPort>;

describe('ManageFulfillmentLocationsUseCase', () => {
  let locations: jest.Mocked<LocationPort>;
  let partners: jest.Mocked<PartnerPort>;
  let useCase: ManageFulfillmentLocationsUseCase;

  beforeEach(() => {
    locations = locationPort();
    partners = partnerPort();
    useCase = new ManageFulfillmentLocationsUseCase(locations, partners);
  });

  it('should create a location when organization, type and name are present', async () => {
    locations.create.mockResolvedValue({ fulfillmentLocationId: 'fl-1' });

    const result = await useCase.createLocation({ organizationId: 'org-1', type: 'store', name: 'Downtown' });

    expect(result).toEqual({ fulfillmentLocationId: 'fl-1' });
    expect(locations.create).toHaveBeenCalledWith({ organizationId: 'org-1', type: 'store', name: 'Downtown' });
  });

  it.each([
    [{ type: 'store', name: 'Downtown' }, 'organizationId is required'],
    [{ organizationId: 'org-1', name: 'Downtown' }, 'type is required'],
    [{ organizationId: 'org-1', type: 'store', name: ' ' }, 'name is required'],
  ])('should reject invalid create input %j with a validation error', async (input, message) => {
    await expect(useCase.createLocation(input)).rejects.toThrow(FulfillmentValidationError);
    await expect(useCase.createLocation(input)).rejects.toThrow(message);
    expect(locations.create).not.toHaveBeenCalled();
  });

  it('should return a location by id or throw when missing', async () => {
    locations.findById.mockResolvedValue({ fulfillmentLocationId: 'fl-1' });
    expect(await useCase.getLocation('fl-1')).toEqual({ fulfillmentLocationId: 'fl-1' });

    locations.findById.mockResolvedValue(null);
    await expect(useCase.getLocation('missing')).rejects.toThrow(FulfillmentLocationNotFoundError);
  });

  it('should list locations for an organization with filters', async () => {
    locations.findByOrganization.mockResolvedValue([{ fulfillmentLocationId: 'fl-1' }]);

    const result = await useCase.listLocations('org-1', { type: 'store', isActive: true });

    expect(result).toHaveLength(1);
    expect(locations.findByOrganization).toHaveBeenCalledWith('org-1', { type: 'store', isActive: true });
  });

  it('should throw when updating a location that does not exist', async () => {
    locations.update.mockResolvedValue(null);

    await expect(useCase.updateLocation('missing', { name: 'x' })).rejects.toThrow(FulfillmentLocationNotFoundError);
  });

  it('should activate, deactivate and delete locations', async () => {
    locations.activate.mockResolvedValue(true);
    locations.deactivate.mockResolvedValue(true);
    locations.deleteLocation.mockResolvedValue(true);

    expect(await useCase.activateLocation('fl-1')).toBe(true);
    expect(await useCase.deactivateLocation('fl-1')).toBe(true);
    await useCase.deleteLocation('fl-1');
    expect(locations.deleteLocation).toHaveBeenCalledWith('fl-1');
  });

  it('should find nearest locations when coordinates are provided', async () => {
    locations.findNearestLocations.mockResolvedValue([{ fulfillmentLocationId: 'fl-1' }]);

    const result = await useCase.findNearestLocations(45.5, -122.6, { limit: 3 });

    expect(result).toHaveLength(1);
    expect(locations.findNearestLocations).toHaveBeenCalledWith(45.5, -122.6, { limit: 3 });
  });

  it.each([
    [undefined, -122.6],
    [45.5, undefined],
    [NaN, -122.6],
  ])('should reject nearest-location lookups with invalid coordinates (%s, %s)', async (lat, lng) => {
    await expect(useCase.findNearestLocations(lat, lng)).rejects.toThrow(FulfillmentValidationError);
    expect(locations.findNearestLocations).not.toHaveBeenCalled();
  });

  it('should list partners and throw when a partner is missing', async () => {
    partners.findAll.mockResolvedValue([{ fulfillmentPartnerId: 'fp-1' }]);
    partners.findById.mockResolvedValue({ fulfillmentPartnerId: 'fp-1' });

    expect(await useCase.listPartners(true)).toHaveLength(1);
    expect(partners.findAll).toHaveBeenCalledWith(true);
    expect(await useCase.getPartner('fp-1')).toEqual({ fulfillmentPartnerId: 'fp-1' });

    partners.findById.mockResolvedValue(null);
    await expect(useCase.getPartner('missing')).rejects.toThrow(FulfillmentPartnerNotFoundError);
  });

  it('should create a partner when name and code are present', async () => {
    partners.create.mockResolvedValue({ fulfillmentPartnerId: 'fp-1' });

    await useCase.createPartner({ name: 'ShipStation', code: 'shipstation' });

    expect(partners.create).toHaveBeenCalledWith({ name: 'ShipStation', code: 'shipstation' });
  });

  it.each([[{ code: 'x' }], [{ name: 'x' }], [{ name: ' ', code: 'x' }]])(
    'should reject partner creation without name/code: %j',
    async input => {
      await expect(useCase.createPartner(input)).rejects.toThrow(FulfillmentValidationError);
      expect(partners.create).not.toHaveBeenCalled();
    },
  );

  it('should throw when updating or deleting a partner that does not exist', async () => {
    partners.update.mockResolvedValue(null);

    await expect(useCase.updatePartner('missing', { name: 'x' })).rejects.toThrow(FulfillmentPartnerNotFoundError);
  });

  it('should remove a partner', async () => {
    partners.remove.mockResolvedValue(true);

    await useCase.deletePartner('fp-1');

    expect(partners.remove).toHaveBeenCalledWith('fp-1');
  });
});
