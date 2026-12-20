jest.mock('../../../../libs/events/eventBus', () => ({
  __esModule: true,
  eventBus: { emit: jest.fn() },
}));

import { eventBus } from '../../../../libs/events/eventBus';
import { ManageStockAlertsUseCase, type AlertPort, type NotificationSchedulerPort } from './ManageStockAlerts';

const emitMock = jest.mocked(eventBus.emit);

const createAlertPort = (): jest.Mocked<AlertPort> => ({
  getStockAlerts: jest.fn(),
  getPriceAlerts: jest.fn(),
  getActiveStockAlertsForProduct: jest.fn(),
  getPriceAlertsToNotify: jest.fn(),
  notifyStockAlert: jest.fn(),
  notifyPriceAlert: jest.fn(),
  updatePriceAlertCurrentPrice: jest.fn(),
  getStockAlert: jest.fn(),
  createStockAlert: jest.fn(),
  cancelStockAlert: jest.fn(),
  getPriceAlert: jest.fn(),
  createPriceAlert: jest.fn(),
  cancelPriceAlert: jest.fn(),
});

const createScheduler = (): jest.Mocked<NotificationSchedulerPort> => ({ scheduleNotification: jest.fn() });

describe('ManageStockAlertsUseCase', () => {
  let alerts: jest.Mocked<AlertPort>;
  let scheduler: jest.Mocked<NotificationSchedulerPort>;
  let useCase: ManageStockAlertsUseCase;

  beforeEach(() => {
    alerts = createAlertPort();
    scheduler = createScheduler();
    useCase = new ManageStockAlertsUseCase(alerts, scheduler);
    emitMock.mockClear();
  });

  it('should delegate list and CRUD operations', async () => {
    alerts.getStockAlerts.mockResolvedValue({ data: [{}], total: 1 });
    alerts.getPriceAlerts.mockResolvedValue({ data: [], total: 0 });
    alerts.getStockAlert.mockResolvedValue({ stockAlertId: 'sa-1' });
    alerts.getPriceAlert.mockResolvedValue({ priceAlertId: 'pa-1' });

    expect(await useCase.listStockAlerts({ customerId: 'c-1' }, { limit: 10 })).toEqual({ data: [{}], total: 1 });
    expect(alerts.getStockAlerts).toHaveBeenCalledWith({ customerId: 'c-1' }, { limit: 10 });
    expect(await useCase.listPriceAlerts({}, { limit: 10 })).toEqual({ data: [], total: 0 });
    expect(await useCase.getStockAlert('sa-1')).toEqual({ stockAlertId: 'sa-1' });
    expect(await useCase.getPriceAlert('pa-1')).toEqual({ priceAlertId: 'pa-1' });

    await useCase.cancelStockAlert('sa-1');
    expect(alerts.cancelStockAlert).toHaveBeenCalledWith('sa-1');

    const priceInput = { productId: 'p-1', targetPriceCents: 500 };
    alerts.createPriceAlert.mockResolvedValue({ priceAlertId: 'pa-2' });
    await useCase.createPriceAlert(priceInput);
    expect(alerts.createPriceAlert).toHaveBeenCalledWith(priceInput);

    await useCase.cancelPriceAlert('pa-2');
    expect(alerts.cancelPriceAlert).toHaveBeenCalledWith('pa-2');
  });

  it('should create a stock alert and emit alert.stock.created', async () => {
    alerts.createStockAlert.mockResolvedValue({ stockAlertId: 'sa-1' });

    await useCase.createStockAlert({ productId: 'p-1', customerId: 'c-1' });

    expect(emitMock).toHaveBeenCalledWith('alert.stock.created', { alertId: 'sa-1', productId: 'p-1', customerId: 'c-1' });
  });

  describe('notifyStockAlerts', () => {
    it('should mark each alert notified and schedule a notification per customer', async () => {
      alerts.getActiveStockAlertsForProduct.mockResolvedValue([
        { stockAlertId: 'sa-1', customerId: 'c-1' },
        { stockAlertId: 'sa-2', customerId: 'c-2' },
      ]);

      const count = await useCase.notifyStockAlerts('p-1', 'pv-1');

      expect(count).toBe(2);
      expect(alerts.getActiveStockAlertsForProduct).toHaveBeenCalledWith('p-1', 'pv-1');
      expect(alerts.notifyStockAlert).toHaveBeenCalledWith('sa-1');
      expect(alerts.notifyStockAlert).toHaveBeenCalledWith('sa-2');
      expect(scheduler.scheduleNotification).toHaveBeenCalledTimes(2);
      expect(scheduler.scheduleNotification).toHaveBeenCalledWith({
        userId: 'c-1',
        type: 'stock_alert',
        title: 'Back in Stock',
        message: 'Your saved item is back in stock!',
        data: { productId: 'p-1', productVariantId: 'pv-1', alertId: 'sa-1' },
        channels: ['email', 'in_app'],
      });
    });

    it('should skip alerts without a customerId but still count them', async () => {
      alerts.getActiveStockAlertsForProduct.mockResolvedValue([{ stockAlertId: 'sa-1', customerId: null }]);

      const count = await useCase.notifyStockAlerts('p-1');

      expect(count).toBe(1);
      expect(alerts.notifyStockAlert).not.toHaveBeenCalled();
      expect(scheduler.scheduleNotification).not.toHaveBeenCalled();
    });
  });

  describe('notifyPriceAlerts', () => {
    it('should notify eligible alerts in cents and sync the current price', async () => {
      alerts.getPriceAlertsToNotify.mockResolvedValue([{ priceAlertId: 'pa-1', customerId: 'c-1' }]);

      const count = await useCase.notifyPriceAlerts('p-1', 9.99);

      expect(count).toBe(1);
      expect(alerts.getPriceAlertsToNotify).toHaveBeenCalledWith('p-1', 999);
      expect(alerts.notifyPriceAlert).toHaveBeenCalledWith('pa-1', 999);
      expect(scheduler.scheduleNotification).toHaveBeenCalledWith({
        userId: 'c-1',
        type: 'price_alert',
        title: 'Price Drop Alert',
        message: 'The price has dropped to $9.99!',
        data: { productId: 'p-1', newPrice: 9.99, alertId: 'pa-1' },
        channels: ['email', 'in_app'],
      });
      expect(alerts.updatePriceAlertCurrentPrice).toHaveBeenCalledWith('p-1', 999);
    });

    it('should still sync the current price when no alerts qualify', async () => {
      alerts.getPriceAlertsToNotify.mockResolvedValue([]);

      const count = await useCase.notifyPriceAlerts('p-1', 10);

      expect(count).toBe(0);
      expect(alerts.updatePriceAlertCurrentPrice).toHaveBeenCalledWith('p-1', 1000);
      expect(scheduler.scheduleNotification).not.toHaveBeenCalled();
    });
  });
});
