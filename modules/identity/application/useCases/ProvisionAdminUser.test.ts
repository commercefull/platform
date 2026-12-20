import '../../tests/testUtils';
import { createAdminUser, lazyMock } from '../../tests/testUtils';
import { ProvisionAdminUserUseCase } from './ProvisionAdminUser';
import { AppError } from '../../../../libs/errors';

type AdminProvisioningPort = ConstructorParameters<typeof ProvisionAdminUserUseCase>[0];

describe('ProvisionAdminUserUseCase', () => {
  let adminRepo: jest.Mocked<AdminProvisioningPort>;
  let useCase: ProvisionAdminUserUseCase;

  beforeEach(() => {
    adminRepo = lazyMock<AdminProvisioningPort>();
    adminRepo.findAdminByEmail.mockResolvedValue(null);
    adminRepo.createAdmin.mockImplementation(async input =>
      createAdminUser({ email: input.email, role: input.role as never, permissions: input.permissions }),
    );
    useCase = new ProvisionAdminUserUseCase(adminRepo);
  });

  it('should provision an admin with the role-derived permission set', async () => {
    const result = await useCase.execute({ email: 'ops@test.com', name: 'Ops', passwordHash: 'hash', role: 'operations' });

    expect(result.role).toBe('operations');
    expect(result.permissions).toEqual([
      'orders:read',
      'orders:write',
      'inventory:read',
      'inventory:write',
      'fulfillment:read',
      'fulfillment:write',
    ]);
    expect(adminRepo.createAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'ops@test.com', role: 'operations', status: 'active' }),
    );
  });

  it('should grant wildcard permissions to super_admin', async () => {
    const result = await useCase.execute({ email: 'root@test.com', name: 'Root', passwordHash: 'hash', role: 'super_admin' });

    expect(result.permissions).toEqual(['*']);
  });

  it('should reject an unknown role before touching the repository', async () => {
    await expect(useCase.execute({ email: 'x@test.com', name: 'X', passwordHash: 'hash', role: 'owner' })).rejects.toThrow(AppError);
    await expect(useCase.execute({ email: 'x@test.com', name: 'X', passwordHash: 'hash', role: 'owner' })).rejects.toThrow(
      'Invalid role "owner"',
    );
    expect(adminRepo.findAdminByEmail).not.toHaveBeenCalled();
  });

  it('should reject a duplicate email', async () => {
    adminRepo.findAdminByEmail.mockResolvedValue(createAdminUser({ email: 'admin@test.com' }));

    await expect(useCase.execute({ email: 'admin@test.com', name: 'A', passwordHash: 'hash', role: 'admin' })).rejects.toThrow(
      'Admin user with email "admin@test.com" already exists',
    );
    expect(adminRepo.createAdmin).not.toHaveBeenCalled();
  });
});
