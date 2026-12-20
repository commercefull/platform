import '../../tests/testUtils';
import { ManageOrganizationsUseCase } from './ManageOrganizations';
import type { OrganizationRepository } from '../../domain/repositories/OrganizationRepository';
import { OrganizationEmailAlreadyExistsError } from '../../domain/errors/OrganizationErrors';

const repository = (): jest.Mocked<OrganizationRepository> =>
  ({
    findById: jest.fn().mockResolvedValue(null),
    findByEmail: jest.fn().mockResolvedValue(null),
    findAll: jest.fn().mockResolvedValue([]),
    findByStatus: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockImplementation(async p => ({ organizationId: 'org-1', ...p })),
    createWithPassword: jest.fn().mockImplementation(async p => ({ organizationId: 'org-1', ...p })),
    update: jest.fn().mockResolvedValue(null),
    delete: jest.fn().mockResolvedValue(undefined),
    getStoresByOrganization: jest.fn().mockResolvedValue([]),
    findAddressesByOrganizationId: jest.fn().mockResolvedValue([]),
    findAddressById: jest.fn().mockResolvedValue(null),
    createAddress: jest.fn().mockImplementation(async p => ({ addressId: 'addr-1', ...p })),
    deleteAddress: jest.fn().mockResolvedValue(undefined),
    findPaymentInfoByOrganizationId: jest.fn().mockResolvedValue([]),
    findPaymentInfoById: jest.fn().mockResolvedValue(null),
    createPaymentInfo: jest.fn().mockImplementation(async p => ({ paymentInfoId: 'pi-1', ...p })),
  }) as unknown as jest.Mocked<OrganizationRepository>;

describe('ManageOrganizationsUseCase', () => {
  let repo: jest.Mocked<OrganizationRepository>;
  let useCase: ManageOrganizationsUseCase;

  beforeEach(() => {
    repo = repository();
    useCase = new ManageOrganizationsUseCase(repo);
  });

  it('should delegate lookups to the repository', async () => {
    const org = { organizationId: 'org-1', email: 'a@b.com' };
    repo.findById.mockResolvedValue(org as never);
    repo.findByEmail.mockResolvedValue(org as never);
    repo.findAll.mockResolvedValue([org] as never);
    repo.findByStatus.mockResolvedValue([org] as never);

    expect(await useCase.findById('org-1')).toBe(org);
    expect(await useCase.findByEmail('a@b.com')).toBe(org);
    expect(await useCase.findAll(10, 20)).toEqual([org]);
    expect(repo.findAll).toHaveBeenCalledWith(10, 20);
    expect(await useCase.findByStatus('active', 5)).toEqual([org]);
    expect(repo.findByStatus).toHaveBeenCalledWith('active', 5);
  });

  it('should create, update and delete organizations', async () => {
    const params = { name: 'Acme', email: 'a@acme.com' } as never;

    const created = await useCase.create(params);
    expect(created).toMatchObject({ organizationId: 'org-1', name: 'Acme' });
    expect(repo.create).toHaveBeenCalledWith(params);

    await useCase.update('org-1', { name: 'Acme2' } as never);
    expect(repo.update).toHaveBeenCalledWith('org-1', { name: 'Acme2' });

    await useCase.delete('org-1');
    expect(repo.delete).toHaveBeenCalledWith('org-1');
  });

  it('should create an organization with a password when the email is free', async () => {
    const params = { name: 'Acme', email: 'a@acme.com', password: 'secret' } as never;

    const created = await useCase.createWithPassword(params);

    expect(created).toMatchObject({ organizationId: 'org-1' });
    expect(repo.createWithPassword).toHaveBeenCalledWith(params);
  });

  it('should reject createWithPassword when the email is already taken', async () => {
    repo.findByEmail.mockResolvedValue({ organizationId: 'existing' } as never);

    await expect(useCase.createWithPassword({ email: 'a@acme.com', password: 'x' } as never)).rejects.toThrow(
      OrganizationEmailAlreadyExistsError,
    );
    expect(repo.createWithPassword).not.toHaveBeenCalled();
  });

  it('should delegate store, address and payment-info reads', async () => {
    repo.getStoresByOrganization.mockResolvedValue([{ storeId: 's-1' }] as never);
    repo.findAddressesByOrganizationId.mockResolvedValue([{ addressId: 'a-1' }] as never);
    repo.findAddressById.mockResolvedValue({ addressId: 'a-1' } as never);
    repo.findPaymentInfoByOrganizationId.mockResolvedValue([{ paymentInfoId: 'p-1' }] as never);
    repo.findPaymentInfoById.mockResolvedValue({ paymentInfoId: 'p-1' } as never);

    expect(await useCase.getStoresByOrganization('org-1')).toHaveLength(1);
    expect(await useCase.findAddressesByOrganizationId('org-1')).toHaveLength(1);
    expect(await useCase.findAddressById('a-1')).toBeTruthy();
    expect(await useCase.findPaymentInfoByOrganizationId('org-1')).toHaveLength(1);
    expect(await useCase.findPaymentInfoById('p-1')).toBeTruthy();
  });

  it('should create and delete addresses and create payment info', async () => {
    const addressParams = { organizationId: 'org-1', line1: '1 St' } as never;
    const paymentParams = { organizationId: 'org-1', type: 'bank' } as never;

    expect(await useCase.createAddress(addressParams)).toMatchObject({ addressId: 'addr-1' });
    expect(repo.createAddress).toHaveBeenCalledWith(addressParams);

    await useCase.deleteAddress('addr-1');
    expect(repo.deleteAddress).toHaveBeenCalledWith('addr-1');

    expect(await useCase.createPaymentInfo(paymentParams)).toMatchObject({ paymentInfoId: 'pi-1' });
    expect(repo.createPaymentInfo).toHaveBeenCalledWith(paymentParams);
  });
});
