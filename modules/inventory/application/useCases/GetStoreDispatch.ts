import { StoreDispatchRepository } from '../../domain/repositories/StoreDispatchRepository';

export class GetStoreDispatchUseCase {
  constructor(private readonly dispatchRepository: StoreDispatchRepository) {}

  async execute(dispatchId: string, organizationId?: string): Promise<Record<string, unknown> | null> {
    const dispatch = await this.dispatchRepository.findById(dispatchId, organizationId);
    return dispatch ? dispatch.toJSON() : null;
  }
}
