import '../../tests/testUtils';
import { createSalesSummary, createCustomerCohort, createProductPerformance } from '../../tests/testUtils';
import { ManageAnalyticsReportingUseCase } from './ManageAnalyticsReporting';

type AnalyticsPort = ConstructorParameters<typeof ManageAnalyticsReportingUseCase>[0];
type ReportingPort = ConstructorParameters<typeof ManageAnalyticsReportingUseCase>[1];

const analyticsPort = (): jest.Mocked<AnalyticsPort> =>
  ({
    getSalesSummary: jest.fn(),
    getSalesDaily: jest.fn(),
    getProductPerformance: jest.fn(),
    getTopProducts: jest.fn(),
    getSearchQueries: jest.fn(),
    getCustomerCohorts: jest.fn(),
  }) as jest.Mocked<AnalyticsPort>;

const reportingPort = (): jest.Mocked<ReportingPort> =>
  ({
    getEvents: jest.fn(),
    getEventCounts: jest.fn(),
    getSnapshots: jest.fn(),
    getLatestSnapshot: jest.fn(),
    getDashboards: jest.fn(),
    getDashboard: jest.fn(),
    saveDashboard: jest.fn(),
    deleteDashboard: jest.fn(),
    getRealTimeMetrics: jest.fn(),
  }) as jest.Mocked<ReportingPort>;

describe('ManageAnalyticsReportingUseCase', () => {
  let analytics: jest.Mocked<AnalyticsPort>;
  let reporting: jest.Mocked<ReportingPort>;
  let useCase: ManageAnalyticsReportingUseCase;

  beforeEach(() => {
    analytics = analyticsPort();
    reporting = reportingPort();
    useCase = new ManageAnalyticsReportingUseCase(analytics, reporting);
  });

  it('should delegate sales summary to the analytics port with the organization scope', async () => {
    const summary = createSalesSummary({ totalOrders: 42 });
    analytics.getSalesSummary.mockResolvedValue(summary);

    const start = new Date('2024-01-01');
    const end = new Date('2024-02-01');
    const result = await useCase.getSalesSummary(start, end, 'org-1');

    expect(result).toBe(summary);
    expect(analytics.getSalesSummary).toHaveBeenCalledWith(start, end, 'org-1');
    expect(reporting.getEvents).not.toHaveBeenCalled();
  });

  it('should pass sales daily filters and pagination through to the analytics port', async () => {
    analytics.getSalesDaily.mockResolvedValue({ data: [], total: 0 });
    const filters = { startDate: new Date('2024-01-01'), channel: 'web' };

    await useCase.getSalesDaily(filters, { limit: 10, offset: 20 });

    expect(analytics.getSalesDaily).toHaveBeenCalledWith(filters, { limit: 10, offset: 20 });
  });

  it('should delegate product performance and top products to the analytics port', async () => {
    const performance = createProductPerformance();
    analytics.getProductPerformance.mockResolvedValue({ data: [performance], total: 1 });
    analytics.getTopProducts.mockResolvedValue([performance]);

    const filters = { productId: 'p1' };
    await useCase.getProductPerformance(filters, { limit: 5 });
    await useCase.getTopProducts(new Date('2024-01-01'), new Date('2024-02-01'), 'revenue', 3);

    expect(analytics.getProductPerformance).toHaveBeenCalledWith(filters, { limit: 5 });
    expect(analytics.getTopProducts).toHaveBeenCalledWith(new Date('2024-01-01'), new Date('2024-02-01'), 'revenue', 3);
  });

  it('should delegate search queries and customer cohorts to the analytics port', async () => {
    analytics.getSearchQueries.mockResolvedValue({ data: [], total: 0 });
    const cohort = createCustomerCohort();
    analytics.getCustomerCohorts.mockResolvedValue([cohort]);

    const filters = { isZeroResult: true };
    await useCase.getSearchQueries(filters);
    const cohorts = await useCase.getCustomerCohorts(new Date('2024-01-01'), new Date('2024-06-01'));

    expect(analytics.getSearchQueries).toHaveBeenCalledWith(filters, undefined);
    expect(cohorts).toEqual([cohort]);
  });

  it('should delegate event reads to the reporting port', async () => {
    const events = { data: [], total: 0 };
    reporting.getEvents.mockResolvedValue(events);
    reporting.getEventCounts.mockResolvedValue([{ period: '2024-01-01', eventType: 'page_view', count: 10 }]);

    const filters = { eventType: 'page_view' };
    const result = await useCase.getEvents(filters, { limit: 50 });
    const counts = await useCase.getEventCounts(new Date('2024-01-01'), new Date('2024-02-01'), 'day');

    expect(result).toBe(events);
    expect(reporting.getEvents).toHaveBeenCalledWith(filters, { limit: 50 });
    expect(reporting.getEventCounts).toHaveBeenCalledWith(new Date('2024-01-01'), new Date('2024-02-01'), 'day');
    expect(counts).toHaveLength(1);
    expect(analytics.getSalesSummary).not.toHaveBeenCalled();
  });

  it('should delegate snapshot reads to the reporting port', async () => {
    reporting.getSnapshots.mockResolvedValue([]);
    reporting.getLatestSnapshot.mockResolvedValue(null);

    await useCase.getSnapshots('daily', new Date('2024-01-01'), new Date('2024-02-01'), 'org-1');
    const latest = await useCase.getLatestSnapshot('hourly', 'org-1');

    expect(reporting.getSnapshots).toHaveBeenCalledWith('daily', new Date('2024-01-01'), new Date('2024-02-01'), 'org-1');
    expect(reporting.getLatestSnapshot).toHaveBeenCalledWith('hourly', 'org-1');
    expect(latest).toBeNull();
  });

  it('should delegate dashboard CRUD to the reporting port', async () => {
    const dashboard = { analyticsReportDashboardId: 'd1', name: 'Sales' } as never;
    reporting.getDashboards.mockResolvedValue([dashboard]);
    reporting.getDashboard.mockResolvedValue(dashboard);
    reporting.saveDashboard.mockResolvedValue(dashboard);
    reporting.deleteDashboard.mockResolvedValue(undefined);

    await useCase.getDashboards('org-1');
    await useCase.getDashboard('d1');
    await useCase.saveDashboard({ name: 'Sales' });
    await useCase.deleteDashboard('d1');

    expect(reporting.getDashboards).toHaveBeenCalledWith('org-1');
    expect(reporting.getDashboard).toHaveBeenCalledWith('d1');
    expect(reporting.saveDashboard).toHaveBeenCalledWith({ name: 'Sales' });
    expect(reporting.deleteDashboard).toHaveBeenCalledWith('d1');
  });

  it('should delegate real-time metrics to the reporting port', async () => {
    reporting.getRealTimeMetrics.mockResolvedValue({
      activeVisitors: 5,
      ordersLastHour: 2,
      revenueLastHour: 1000,
      cartsCreated: 3,
      checkoutsStarted: 2,
    });

    const result = await useCase.getRealTimeMetrics('org-1', 30);

    expect(reporting.getRealTimeMetrics).toHaveBeenCalledWith('org-1', 30);
    expect(result.activeVisitors).toBe(5);
  });
});
