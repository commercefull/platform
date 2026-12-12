import type { AnalyticsSalesDaily } from '../../../../libs/db/types';
import type { ProductPerformance } from '../../domain/types';

interface TrackEventInput {
  eventType: string;
  eventCategory: string;
  eventAction: string;
  organizationId?: string;
  customerId?: string;
  orderId?: string;
  productId?: string;
  basketId?: string;
  sessionId?: string;
  visitorId?: string;
  channel?: string;
  salesChannelId?: string;
  eventData?: Record<string, unknown>;
  eventValueCents?: number;
  eventQuantity?: number;
  currency?: string;
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  deviceType?: string;
  country?: string;
  region?: string;
}

type SalesDailyDelta = Partial<AnalyticsSalesDaily> & {
  date: Date;
  channel?: string;
  salesChannelId?: string;
  organizationId?: string;
};

type ProductPerformanceDelta = Partial<ProductPerformance> & {
  productId: string;
  date: Date;
  salesChannelId?: string;
};

export interface AnalyticsWriteBufferPort {
  trackEvent(event: TrackEventInput): Promise<unknown>;
  upsertSalesDaily(delta: SalesDailyDelta): Promise<void>;
  upsertProductPerformance(delta: ProductPerformanceDelta): Promise<void>;
}
