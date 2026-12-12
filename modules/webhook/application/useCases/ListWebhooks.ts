/**
 * List Webhooks Use Case
 *
 * Retrieves webhook endpoints with optional filtering and pagination.
 */

import { WebhookRepositoryInterface, WebhookEndpointFilters } from '../../domain/repositories/WebhookRepository';
import { PaginationOptions } from 'libs/types/pagination';

export class ListWebhooksUseCase {
  constructor(private readonly repo: WebhookRepositoryInterface) {}

  async execute(filters?: WebhookEndpointFilters, pagination: PaginationOptions = { limit: 50, offset: 0 }) {
    return this.repo.findEndpoints(filters, pagination);
  }
}
