import '../../tests/testUtils';
import { createReturnRequest, lazyMock } from '../../tests/testUtils';
import { ListReturnRequestsUseCase } from './ListReturnRequests';
import type { ReturnRequestRepository } from '../../domain/repositories/ReturnRepository';

describe('ListReturnRequestsUseCase', () => {
  let repo: jest.Mocked<ReturnRequestRepository>;
  let useCase: ListReturnRequestsUseCase;

  beforeEach(() => {
    repo = lazyMock<ReturnRequestRepository>();
    useCase = new ListReturnRequestsUseCase(repo);
  });

  it('should list pending returns when no status is given', async () => {
    repo.findPending.mockResolvedValue([createReturnRequest()]);

    const result = await useCase.execute(undefined, 10, 0, 'org-1');

    expect(result.returns).toHaveLength(1);
    expect(repo.findPending).toHaveBeenCalledWith(10, 'org-1');
    expect(repo.findByStatus).not.toHaveBeenCalled();
  });

  it('should filter by status with pagination, scope and cursor', async () => {
    repo.findByStatus.mockResolvedValue([createReturnRequest()]);

    const result = await useCase.execute('approved', 10, 20, 'org-1', 'cur-1');

    expect(result.returns).toHaveLength(1);
    expect(repo.findByStatus).toHaveBeenCalledWith('approved', 10, 20, 'org-1', 'cur-1');
    expect(repo.findPending).not.toHaveBeenCalled();
  });

  it('should surface a next cursor only when a cursor request returns a full page', async () => {
    repo.findByStatus.mockResolvedValue([createReturnRequest()]);

    const partial = await useCase.execute('approved', 10, 0, 'org-1', 'cur-1');
    expect(partial.nextCursor).toBeUndefined();

    const withoutCursor = await useCase.execute('approved', 1, 0, 'org-1');
    expect(withoutCursor.nextCursor).toBeUndefined();
  });

  it('should return the last return id as nextCursor when the page is full', async () => {
    const last = createReturnRequest();
    repo.findByStatus.mockResolvedValue([createReturnRequest(), last]);

    const result = await useCase.execute('approved', 2, 0, 'org-1', 'cur-1');

    expect(result.nextCursor).toBe(last.orderReturnId);
  });
});
