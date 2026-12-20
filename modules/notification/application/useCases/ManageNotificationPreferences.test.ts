import '../../tests/testUtils';
import { createNotificationPreference, createNotificationPreferenceRepository } from '../../tests/testUtils';
import { ManageNotificationPreferencesUseCase } from './ManageNotificationPreferences';
import { NotificationPreferenceNotFoundError } from '../../domain/errors/NotificationErrors';
import { ForbiddenError } from '../../../../libs/errors';

describe('ManageNotificationPreferencesUseCase', () => {
  let repo: ReturnType<typeof createNotificationPreferenceRepository>;
  let useCase: ManageNotificationPreferencesUseCase;

  beforeEach(() => {
    repo = createNotificationPreferenceRepository();
    useCase = new ManageNotificationPreferencesUseCase(repo);
  });

  it('should list all preferences and look up by id', async () => {
    const preference = createNotificationPreference();
    repo.findAll.mockResolvedValue([preference]);
    repo.findById.mockResolvedValue(preference);

    expect(await useCase.findAll()).toEqual([preference]);
    expect(await useCase.findById('pref-1')).toBe(preference);
    expect(repo.findById).toHaveBeenCalledWith('pref-1');
  });

  it('should throw NotificationPreferenceNotFoundError when the preference is missing', async () => {
    repo.findById.mockResolvedValue(null);

    await expect(useCase.getById('missing')).rejects.toThrow(NotificationPreferenceNotFoundError);
  });

  it('should delegate user-scoped lookups', async () => {
    const preference = createNotificationPreference();
    repo.findByUser.mockResolvedValue([preference]);
    repo.findByUserAndType.mockResolvedValue(preference);

    expect(await useCase.findByUser('u-1', 'customer')).toEqual([preference]);
    expect(repo.findByUser).toHaveBeenCalledWith('u-1', 'customer');
    expect(await useCase.findByUserAndType('u-1', 'customer', 'order_updates')).toBe(preference);
    expect(repo.findByUserAndType).toHaveBeenCalledWith('u-1', 'customer', 'order_updates');
  });

  it('should update a preference or throw when it does not exist', async () => {
    const preference = createNotificationPreference();
    repo.update.mockResolvedValue(preference);

    expect(await useCase.update('pref-1', { isEnabled: false })).toBe(preference);
    expect(repo.update).toHaveBeenCalledWith('pref-1', { isEnabled: false });

    repo.update.mockResolvedValue(null);
    await expect(useCase.update('missing', {})).rejects.toThrow(NotificationPreferenceNotFoundError);
  });

  it('should delete a preference and return its id', async () => {
    repo.deleteById.mockResolvedValue(true);
    expect(await useCase.deleteById('pref-1')).toEqual({ id: 'pref-1' });

    repo.deleteById.mockResolvedValue(false);
    await expect(useCase.deleteById('missing')).rejects.toThrow(NotificationPreferenceNotFoundError);
  });

  it('should bulk upsert preferences for a user', async () => {
    repo.bulkUpsert.mockResolvedValue({ updated: 1, created: 0 });
    const updates = [{ type: 'order_updates', channelPreferences: { email: false } }];

    const result = await useCase.bulkUpsert('u-1', 'customer', updates);

    expect(result).toEqual({ updated: 1, created: 0 });
    expect(repo.bulkUpsert).toHaveBeenCalledWith('u-1', 'customer', updates);
  });

  it('should return the owned preference when the user matches', async () => {
    repo.findById.mockResolvedValue(createNotificationPreference({ userId: 'u-1' }));

    expect(await useCase.getOwnedById('pref-1', 'u-1')).toBeTruthy();
  });

  it('should throw ForbiddenError when the preference belongs to another user', async () => {
    repo.findById.mockResolvedValue(createNotificationPreference({ userId: 'u-2' }));

    await expect(useCase.getOwnedById('pref-1', 'u-1')).rejects.toThrow(ForbiddenError);
  });

  it('should enforce ownership before update and delete', async () => {
    repo.findById.mockResolvedValue(createNotificationPreference({ userId: 'u-1' }));
    repo.update.mockResolvedValue(createNotificationPreference());
    repo.deleteById.mockResolvedValue(true);

    await useCase.updateOwned('pref-1', 'u-1', { isEnabled: true });
    expect(repo.update).toHaveBeenCalledWith('pref-1', { isEnabled: true });

    await useCase.deleteOwned('pref-1', 'u-1');
    expect(repo.deleteById).toHaveBeenCalledWith('pref-1');

    repo.findById.mockResolvedValue(createNotificationPreference({ userId: 'u-2' }));
    await expect(useCase.updateOwned('pref-1', 'u-1', {})).rejects.toThrow(ForbiddenError);
    await expect(useCase.deleteOwned('pref-1', 'u-1')).rejects.toThrow(ForbiddenError);
  });
});
