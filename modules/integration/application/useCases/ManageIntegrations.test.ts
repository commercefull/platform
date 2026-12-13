import '../../tests/testUtils';
import { ManageIntegrationsUseCase } from './ManageIntegrations';
import { CredentialNotFoundError, IntegrationNotFoundError } from '../../domain/errors/IntegrationErrors';
import type { IntegrationRepository, IntegrationCredentialRepository } from '../../domain/repositories/IntegrationRepository';
import { createIntegration, lazyMock } from '../../tests/testUtils';

describe('ManageIntegrationsUseCase', () => {
  let integrationRepo: jest.Mocked<IntegrationRepository>;
  let credentialRepo: jest.Mocked<IntegrationCredentialRepository>;
  let useCase: ManageIntegrationsUseCase;

  beforeEach(() => {
    integrationRepo = lazyMock<IntegrationRepository>();
    credentialRepo = lazyMock<IntegrationCredentialRepository>();
    integrationRepo.create.mockImplementation(async i => i);
    integrationRepo.update.mockImplementation(async i => i);
    credentialRepo.create.mockImplementation(async c => c);
    credentialRepo.update.mockImplementation(async c => c);
    useCase = new ManageIntegrationsUseCase(integrationRepo, credentialRepo);
  });

  it('should create an integration in pending status', async () => {
    const result = await useCase.createIntegration({ organizationId: 'org-1', name: 'ERP', provider: 'custom' });

    expect(result.status).toBe('pending');
    expect(integrationRepo.create).toHaveBeenCalled();
  });

  it('should activate an integration when it exists', async () => {
    integrationRepo.findById.mockResolvedValue(createIntegration());

    const result = await useCase.activateIntegration('int-1');

    expect(result.status).toBe('active');
    expect(integrationRepo.update).toHaveBeenCalled();
  });

  it('should throw IntegrationNotFoundError when the integration does not exist', async () => {
    integrationRepo.findById.mockResolvedValue(null);

    await expect(useCase.getIntegration('missing')).rejects.toThrow(IntegrationNotFoundError);
  });

  it('should apply partial updates when updating an integration', async () => {
    integrationRepo.findById.mockResolvedValue(createIntegration());

    const result = await useCase.updateIntegration('int-1', { name: 'Renamed', description: null });

    expect(result.name).toBe('Renamed');
    expect(result.description).toBeNull();
    expect(integrationRepo.update).toHaveBeenCalled();
  });

  it('should deactivate an integration when it exists', async () => {
    const integration = createIntegration();
    integration.activate();
    integrationRepo.findById.mockResolvedValue(integration);

    const result = await useCase.deactivateIntegration('int-1');

    expect(result.status).toBe('inactive');
    expect(integrationRepo.update).toHaveBeenCalled();
  });

  it('should delegate integration deletion to the repository', async () => {
    integrationRepo.delete.mockResolvedValue(true);

    await expect(useCase.deleteIntegration('int-1')).resolves.toBe(true);
    expect(integrationRepo.delete).toHaveBeenCalledWith('int-1');
  });

  it('should list credentials for an integration', async () => {
    process.env.INTEGRATION_ENCRYPTION_KEY = 'a'.repeat(64);
    const cred = await useCase.addCredential({
      integrationId: 'int-1',
      type: 'api_key',
      label: 'Key',
      credentials: { key: 'secret' },
    });
    credentialRepo.findByIntegration.mockResolvedValue([cred]);

    await expect(useCase.getCredentials('int-1')).resolves.toEqual([cred]);
    expect(credentialRepo.findByIntegration).toHaveBeenCalledWith('int-1');
  });

  it('should re-encrypt the payload when a credential is rotated', async () => {
    process.env.INTEGRATION_ENCRYPTION_KEY = 'a'.repeat(64);
    const cred = await useCase.addCredential({
      integrationId: 'int-1',
      type: 'api_key',
      label: 'Key',
      credentials: { key: 'old-secret' },
    });
    credentialRepo.findById.mockResolvedValue(cred);

    const updated = await useCase.updateCredential(cred.credentialId, { key: 'rotated-secret' });
    credentialRepo.findById.mockResolvedValue(updated);

    await expect(useCase.getDecryptedCredential(cred.credentialId)).resolves.toEqual({ key: 'rotated-secret' });
  });

  it('should throw CredentialNotFoundError when rotating a missing credential', async () => {
    credentialRepo.findById.mockResolvedValue(null);

    await expect(useCase.updateCredential('missing', { key: 'x' })).rejects.toThrow(CredentialNotFoundError);
  });

  it('should delegate credential deletion to the repository', async () => {
    credentialRepo.delete.mockResolvedValue(true);

    await expect(useCase.deleteCredential('cred-1')).resolves.toBe(true);
    expect(credentialRepo.delete).toHaveBeenCalledWith('cred-1');
  });

  it('should add an encrypted credential', async () => {
    process.env.INTEGRATION_ENCRYPTION_KEY = 'a'.repeat(64);

    const result = await useCase.addCredential({
      integrationId: 'int-1',
      type: 'api_key',
      label: 'Key',
      credentials: { key: 'secret' },
    });

    expect(result.encryptedData).not.toBe('secret');
    expect(credentialRepo.create).toHaveBeenCalled();
  });

  it('should decrypt a credential back to its original payload', async () => {
    process.env.INTEGRATION_ENCRYPTION_KEY = 'a'.repeat(64);
    const added = await useCase.addCredential({
      integrationId: 'int-1',
      type: 'api_key',
      label: 'Key',
      credentials: { key: 'secret' },
    });
    credentialRepo.findById.mockResolvedValue(added);

    const decrypted = await useCase.getDecryptedCredential('cred-1');

    expect(decrypted).toEqual({ key: 'secret' });
  });

  it('should throw CredentialNotFoundError when the credential does not exist', async () => {
    credentialRepo.findById.mockResolvedValue(null);

    await expect(useCase.getDecryptedCredential('missing')).rejects.toThrow(CredentialNotFoundError);
  });

  it('should return null when the integration has no active credentials', async () => {
    credentialRepo.findActiveByIntegration.mockResolvedValue([]);

    await expect(useCase.getDecryptedCredentialsByIntegration('int-1')).resolves.toBeNull();
  });
});
