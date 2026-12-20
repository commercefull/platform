jest.mock('../../../../libs/events/eventBus', () => ({
  __esModule: true,
  eventBus: { emit: jest.fn() },
}));

import { eventBus } from '../../../../libs/events/eventBus';
import { ManageSupportOperationsUseCase, type SupportOperationsPort } from './ManageSupportOperations';

const emitMock = jest.mocked(eventBus.emit);

const createPort = (): jest.Mocked<SupportOperationsPort> => ({
  getAgents: jest.fn(),
  getAgent: jest.fn(),
  saveAgent: jest.fn(),
  getTickets: jest.fn(),
  getTicket: jest.fn(),
  getMessages: jest.fn(),
  getAttachments: jest.fn(),
  updateTicket: jest.fn(),
  resolveTicket: jest.fn(),
  closeTicket: jest.fn(),
  escalateTicket: jest.fn(),
});

describe('ManageSupportOperationsUseCase', () => {
  let support: jest.Mocked<SupportOperationsPort>;
  let useCase: ManageSupportOperationsUseCase;

  beforeEach(() => {
    support = createPort();
    useCase = new ManageSupportOperationsUseCase(support);
    emitMock.mockClear();
  });

  it('should delegate agent reads and writes', async () => {
    support.getAgents.mockResolvedValue([{ agentId: 'a-1' }]);
    support.getAgent.mockResolvedValue({ agentId: 'a-1' });
    support.saveAgent.mockResolvedValue({ agentId: 'a-1' });

    expect(await useCase.listAgents({ isActive: true })).toHaveLength(1);
    expect(support.getAgents).toHaveBeenCalledWith({ isActive: true });
    expect(await useCase.getAgent('a-1')).toEqual({ agentId: 'a-1' });
    expect(await useCase.saveAgent({ agentId: 'a-1', isActive: true })).toEqual({ agentId: 'a-1' });
    expect(support.saveAgent).toHaveBeenCalledWith({ agentId: 'a-1', isActive: true });
  });

  it('should list tickets with filters and pagination', async () => {
    support.getTickets.mockResolvedValue({ data: [{ ticketId: 't-1' }], total: 1 });

    const result = await useCase.listTickets({ status: 'open' }, { limit: 10, offset: 5 });

    expect(result.total).toBe(1);
    expect(support.getTickets).toHaveBeenCalledWith({ status: 'open' }, { limit: 10, offset: 5 });
  });

  describe('getTicketDetail', () => {
    it('should compose ticket, internal messages, and attachments', async () => {
      support.getTicket.mockResolvedValue({ ticketId: 't-1', subject: 'Help' });
      support.getMessages.mockResolvedValue([{ messageId: 'm-1' }]);
      support.getAttachments.mockResolvedValue([{ attachmentId: 'at-1' }]);

      const result = await useCase.getTicketDetail('t-1');

      expect(result).toEqual({
        ticketId: 't-1',
        subject: 'Help',
        messages: [{ messageId: 'm-1' }],
        attachments: [{ attachmentId: 'at-1' }],
      });
      expect(support.getMessages).toHaveBeenCalledWith('t-1', true);
    });

    it('should return null without loading messages when the ticket is missing', async () => {
      support.getTicket.mockResolvedValue(null);

      expect(await useCase.getTicketDetail('t-x')).toBeNull();
      expect(support.getMessages).not.toHaveBeenCalled();
    });
  });

  describe('ticket transitions', () => {
    it('should update, assign, close, and escalate', async () => {
      await useCase.updateTicket('t-1', { status: 'open' });
      expect(support.updateTicket).toHaveBeenCalledWith('t-1', { status: 'open' });

      await useCase.assignTicket('t-1', 'a-2');
      expect(support.updateTicket).toHaveBeenCalledWith('t-1', { assignedAgentId: 'a-2' });

      await useCase.closeTicket('t-1');
      expect(support.closeTicket).toHaveBeenCalledWith('t-1');

      await useCase.escalateTicket('t-1', 'manager-1', 'vip complaint');
      expect(support.escalateTicket).toHaveBeenCalledWith('t-1', 'manager-1', 'vip complaint');
    });

    it('should emit ticket.resolved with resolution metadata', async () => {
      const createdAt = new Date(Date.now() - 30 * 60 * 1000);
      support.getTicket.mockResolvedValue({ ticketId: 't-1', customerId: 'c-1', createdAt });

      await useCase.resolveTicket('t-1', 'fixed', 'replaced unit');

      expect(support.resolveTicket).toHaveBeenCalledWith('t-1', 'fixed', 'replaced unit');
      expect(emitMock).toHaveBeenCalledWith('ticket.resolved', {
        ticketId: 't-1',
        customerId: 'c-1',
        resolutionTimeMinutes: expect.any(Number),
      });
    });

    it('should emit ticket.resolved with undefined metadata when the ticket is missing', async () => {
      support.getTicket.mockResolvedValue(null);

      await useCase.resolveTicket('t-x', 'duplicate');

      expect(emitMock).toHaveBeenCalledWith('ticket.resolved', {
        ticketId: 't-x',
        customerId: undefined,
        resolutionTimeMinutes: undefined,
      });
    });
  });
});
