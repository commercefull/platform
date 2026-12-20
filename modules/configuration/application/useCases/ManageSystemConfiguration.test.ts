import { createSystemConfiguration, createSystemConfigurationRepository } from '../../tests/testUtils';
import { ManageSystemConfigurationUseCase } from './ManageSystemConfiguration';

describe('ManageSystemConfigurationUseCase', () => {
  it('should look up a configuration by id and find the active one', async () => {
    const config = createSystemConfiguration();
    const repository = createSystemConfigurationRepository(config);
    const useCase = new ManageSystemConfigurationUseCase(repository);

    expect(await useCase.findById('cfg-1')).toBe(config);
    expect(repository.findById).toHaveBeenCalledWith('cfg-1');
    expect(await useCase.findActive()).toBe(config);
    expect(repository.findActive).toHaveBeenCalled();
  });

  it('should list all configurations and expose the count', async () => {
    const config = createSystemConfiguration();
    const repository = createSystemConfigurationRepository(config);
    const useCase = new ManageSystemConfigurationUseCase(repository);

    expect(await useCase.findAll()).toEqual([config]);
    expect(await useCase.count()).toBe(1);
    expect(repository.findAll).toHaveBeenCalled();
    expect(repository.count).toHaveBeenCalled();
  });

  it('should save and delete configurations', async () => {
    const config = createSystemConfiguration();
    const repository = createSystemConfigurationRepository(config);
    const useCase = new ManageSystemConfigurationUseCase(repository);

    expect(await useCase.save(config)).toBe(config);
    expect(repository.save).toHaveBeenCalledWith(config);

    await useCase.delete('cfg-1');
    expect(repository.delete).toHaveBeenCalledWith('cfg-1');
  });

  it('should return empty results when no configuration exists', async () => {
    const repository = createSystemConfigurationRepository(null);
    const useCase = new ManageSystemConfigurationUseCase(repository);

    expect(await useCase.findActive()).toBeNull();
    expect(await useCase.findAll()).toEqual([]);
    expect(await useCase.count()).toBe(0);
  });
});
