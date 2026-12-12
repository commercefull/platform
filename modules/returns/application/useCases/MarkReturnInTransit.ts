import { ReturnRequest } from '../../domain/entities/ReturnRequest';
import { ReturnNotFoundError } from '../../domain/errors/ReturnErrors';
import type { ReturnRequestRepository } from '../../domain/repositories/ReturnRepository';
import { eventBus } from '../../../../libs/events/eventBus';

export class MarkReturnInTransitUseCase {
  constructor(private returnRepo: ReturnRequestRepository) {}

  async execute(returnId: string, trackingNumber?: string, trackingUrl?: string, organizationId?: string): Promise<ReturnRequest> {
    const returnRequest = await this.returnRepo.findById(returnId, organizationId);
    if (!returnRequest) throw new ReturnNotFoundError(returnId);

    returnRequest.markInTransit(trackingNumber, trackingUrl);
    const updated = await this.returnRepo.update(returnRequest);
    if (!updated) throw new ReturnNotFoundError(returnId);

    eventBus.emit('return.in_transit', {
      orderReturnId: updated.orderReturnId,
      returnNumber: updated.returnNumber,
      trackingNumber: updated.returnTrackingNumber,
    });

    return updated;
  }
}
