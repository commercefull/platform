import '../../tests/testUtils';
import { lazyMock } from '../../tests/testUtils';
import { ManageNotificationRecordsUseCase } from './ManageNotificationRecords';
import { NotificationNotFoundError, NotificationValidationError } from '../../domain/errors/NotificationErrors';
import { ForbiddenError } from '../../../../libs/errors';

type NotificationRecordPort = ConstructorParameters<typeof ManageNotificationRecordsUseCase>[0];

const notification = (overrides: Record<string, unknown> = {}) => ({ notificationId: 'n-1', userId: 'u-1', ...overrides });

describe('ManageNotificationRecordsUseCase', () => {
  let repo: jest.Mocked<NotificationRecordPort>;
  let useCase: ManageNotificationRecordsUseCase;

  beforeEach(() => {
    repo = lazyMock<NotificationRecordPort>();
    useCase = new ManageNotificationRecordsUseCase(repo);
  });

  it('should list notifications with limit, offset and type filter', async () => {
    repo.findAll.mockResolvedValue([notification()]);

    const result = await useCase.list(10, 20, 'order');

    expect(result).toHaveLength(1);
    expect(repo.findAll).toHaveBeenCalledWith(10, 20, 'order');
  });

  it('should return a notification by id or throw when missing', async () => {
    repo.findById.mockResolvedValue(notification());
    expect(await useCase.getById('n-1')).toBeTruthy();

    repo.findById.mockResolvedValue(null);
    await expect(useCase.getById('missing')).rejects.toThrow(NotificationNotFoundError);
  });

  it('should create a notification with defaults for userType and priority', async () => {
    repo.create.mockImplementation(async params => notification(params as unknown as Record<string, unknown>));

    const result = await useCase.create({ userId: 'u-1', type: 'order', title: 'T', content: 'C', channel: 'email' });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u-1', userType: 'customer', priority: 'normal', channel: 'email' }),
    );
    expect(result.userId).toBe('u-1');
  });

  it.each([
    [{ type: 't', title: 't', content: 'c', channel: 'email' }],
    [{ userId: 'u', title: 't', content: 'c', channel: 'email' }],
    [{ userId: 'u', type: 't', content: 'c', channel: 'email' }],
    [{ userId: 'u', type: 't', title: 't', channel: 'email' }],
    [{ userId: 'u', type: 't', title: 't', content: 'c' }],
  ])('should reject creation missing required fields: %j', async params => {
    await expect(useCase.create(params as never)).rejects.toThrow(NotificationValidationError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('should update an existing notification', async () => {
    repo.findById.mockResolvedValue(notification());
    repo.update.mockResolvedValue(notification({ title: 'T2' }));

    const result = await useCase.update('n-1', { title: 'T2' });

    expect(repo.update).toHaveBeenCalledWith('n-1', { title: 'T2' });
    expect(result).toBeTruthy();
  });

  it('should throw when updating a missing notification', async () => {
    repo.findById.mockResolvedValue(null);

    await expect(useCase.update('missing', {})).rejects.toThrow(NotificationNotFoundError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('should mark a notification as sent or throw when missing', async () => {
    repo.markAsSent.mockResolvedValue(notification({ sentAt: new Date() }));
    expect(await useCase.markAsSent('n-1')).toBeTruthy();

    repo.markAsSent.mockResolvedValue(null);
    await expect(useCase.markAsSent('missing')).rejects.toThrow(NotificationNotFoundError);
  });

  it('should delegate read/unread queries', async () => {
    repo.markAllAsRead.mockResolvedValue(3);
    repo.findUnreadByUser.mockResolvedValue([notification()]);
    repo.findByUser.mockResolvedValue([notification()]);
    repo.countUnread.mockResolvedValue(2);
    repo.markAsRead.mockResolvedValue(notification({ readAt: new Date() }));

    expect(await useCase.markAllAsRead('u-1')).toBe(3);
    expect(await useCase.findUnreadByUser('u-1')).toHaveLength(1);
    expect(await useCase.findByUser('u-1', 25)).toHaveLength(1);
    expect(repo.findByUser).toHaveBeenCalledWith('u-1', 25);
    expect(await useCase.countUnread('u-1')).toBe(2);
    expect(await useCase.markAsRead('n-1')).toBeTruthy();
  });

  it('should mark owned notifications as read and reject other users', async () => {
    repo.markAsRead.mockResolvedValue(notification({ userId: 'u-1' }));
    expect(await useCase.markAsReadOwned('n-1', 'u-1')).toBeTruthy();

    await expect(useCase.markAsReadOwned('n-1', 'u-2')).rejects.toThrow(ForbiddenError);

    repo.markAsRead.mockResolvedValue(null);
    await expect(useCase.markAsReadOwned('missing', 'u-1')).rejects.toThrow(NotificationNotFoundError);
  });

  it('should delete an owned notification and reject other users', async () => {
    repo.findById.mockResolvedValue(notification({ userId: 'u-1' }));
    repo.delete.mockResolvedValue(true);

    expect(await useCase.deleteOwned('n-1', 'u-1')).toEqual({ id: 'n-1' });
    expect(repo.delete).toHaveBeenCalledWith('n-1');

    repo.findById.mockResolvedValue(notification({ userId: 'u-2' }));
    await expect(useCase.deleteOwned('n-1', 'u-1')).rejects.toThrow(ForbiddenError);
    expect(repo.delete).toHaveBeenCalledTimes(1);

    repo.findById.mockResolvedValue(null);
    await expect(useCase.deleteOwned('missing', 'u-1')).rejects.toThrow(NotificationNotFoundError);
  });
});
