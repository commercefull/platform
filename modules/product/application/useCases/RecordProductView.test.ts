import '../../tests/testUtils';
import { emitMock } from '../../tests/testUtils';
import { RecordProductViewCommand, RecordProductViewUseCase } from './RecordProductView';

describe('RecordProductViewUseCase', () => {
  beforeEach(() => {
    emitMock.mockClear();
  });

  it('should emit product.viewed with the command context', async () => {
    await new RecordProductViewUseCase().execute(
      new RecordProductViewCommand('p1', { customerId: 'c-1', sessionId: 's-1', organizationId: 'o-1', storeId: 'st-1' }),
    );

    expect(emitMock).toHaveBeenCalledWith('product.viewed', {
      productId: 'p1',
      customerId: 'c-1',
      sessionId: 's-1',
      organizationId: 'o-1',
      storeId: 'st-1',
    });
  });

  it('should emit with undefined context fields when no context is given', async () => {
    await new RecordProductViewUseCase().execute(new RecordProductViewCommand('p1'));

    expect(emitMock).toHaveBeenCalledWith('product.viewed', {
      productId: 'p1',
      customerId: undefined,
      sessionId: undefined,
      organizationId: undefined,
      storeId: undefined,
    });
  });

  it('should not emit when the product id is empty', async () => {
    await new RecordProductViewUseCase().execute(new RecordProductViewCommand(''));

    expect(emitMock).not.toHaveBeenCalled();
  });
});
