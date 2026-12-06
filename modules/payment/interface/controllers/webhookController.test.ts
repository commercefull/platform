import type { HttpRequest, HttpResponse } from '../../../../libs/http';

jest.mock('../../../../libs/logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../application/wired', () => ({
  gatewayWebhookPort: {
    verifySignature: jest.fn(),
  },
}));

jest.mock('../../application/useCases/wired', () => ({
  managePaymentRecordsUseCase: {
    getDefaultGateway: jest.fn(),
  },
  applyGatewayWebhookEventUseCase: {
    execute: jest.fn().mockResolvedValue(undefined),
  },
}));

import { handleGatewayWebhook } from './webhookController';
import { gatewayWebhookPort } from '../../application/wired';
import { managePaymentRecordsUseCase, applyGatewayWebhookEventUseCase } from '../../application/useCases/wired';

function createMockRes() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  return res as unknown as HttpResponse & { status: jest.Mock; json: jest.Mock };
}

describe('handleGatewayWebhook security controls (BIZ-01)', () => {
  const originalSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.PAYMENT_WEBHOOK_SECRET;
    process.env.NODE_ENV = 'test';
  });

  afterAll(() => {
    process.env.PAYMENT_WEBHOOK_SECRET = originalSecret;
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('should fail closed (503) when no webhook secret is configured', async () => {
    (managePaymentRecordsUseCase.getDefaultGateway as jest.Mock).mockResolvedValue(null);

    const req = {
      body: Buffer.from(JSON.stringify({ type: 'payment_succeeded', externalTransactionId: 'tx-1' })),
      query: {},
      headers: {},
    } as unknown as HttpRequest;
    const res = createMockRes();

    await handleGatewayWebhook(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(applyGatewayWebhookEventUseCase.execute).not.toHaveBeenCalled();
  });

  it('should fail closed (503) in production when secret is a known placeholder', async () => {
    process.env.NODE_ENV = 'production';
    process.env.PAYMENT_WEBHOOK_SECRET = 'test-secret-key';
    (managePaymentRecordsUseCase.getDefaultGateway as jest.Mock).mockResolvedValue(null);

    const req = {
      body: Buffer.from(JSON.stringify({ type: 'payment_succeeded', externalTransactionId: 'tx-1' })),
      query: {},
      headers: {},
    } as unknown as HttpRequest;
    const res = createMockRes();

    await handleGatewayWebhook(req, res);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(applyGatewayWebhookEventUseCase.execute).not.toHaveBeenCalled();
  });

  it('should reject invalid signature with 400', async () => {
    process.env.PAYMENT_WEBHOOK_SECRET = 'real-production-webhook-secret-32chars';
    (managePaymentRecordsUseCase.getDefaultGateway as jest.Mock).mockResolvedValue(null);
    (gatewayWebhookPort.verifySignature as jest.Mock).mockReturnValue(false);

    const req = {
      body: Buffer.from(JSON.stringify({ type: 'payment_succeeded', externalTransactionId: 'tx-1' })),
      query: {},
      headers: { 'x-webhook-signature': 'bad-sig' },
    } as unknown as HttpRequest;
    const res = createMockRes();

    await handleGatewayWebhook(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(applyGatewayWebhookEventUseCase.execute).not.toHaveBeenCalled();
  });

  it('should process event when secret is configured and signature is valid', async () => {
    process.env.PAYMENT_WEBHOOK_SECRET = 'real-production-webhook-secret-32chars';
    (managePaymentRecordsUseCase.getDefaultGateway as jest.Mock).mockResolvedValue(null);
    (gatewayWebhookPort.verifySignature as jest.Mock).mockReturnValue(true);

    const payload = { type: 'payment_succeeded', externalTransactionId: 'tx-1' };
    const req = {
      body: Buffer.from(JSON.stringify(payload)),
      query: {},
      headers: { 'x-webhook-signature': 'valid-sig' },
    } as unknown as HttpRequest;
    const res = createMockRes();

    await handleGatewayWebhook(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(applyGatewayWebhookEventUseCase.execute).toHaveBeenCalledWith('generic', payload);
  });
});
