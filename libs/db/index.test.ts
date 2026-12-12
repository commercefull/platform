jest.mock('./pool', () => ({ query: jest.fn(), queryOne: jest.fn() }));
jest.mock('./client', () => ({ query: jest.fn(), queryOne: jest.fn() }));

import { query as poolQuery, queryOne as poolQueryOne } from './pool';
import { query as clientQuery, queryOne as clientQueryOne } from './client';
import { query, queryOne } from './index';

const poolQueryMock = poolQuery as jest.Mock;
const poolQueryOneMock = poolQueryOne as jest.Mock;
const clientQueryMock = clientQuery as jest.Mock;
const clientQueryOneMock = clientQueryOne as jest.Mock;

describe('libs/db index dispatch', () => {
  const savedServerless = process.env.SERVERLESS;

  afterEach(() => {
    jest.clearAllMocks();
    if (savedServerless === undefined) delete process.env.SERVERLESS;
    else process.env.SERVERLESS = savedServerless;
  });

  it('routes query to the pool when not serverless', async () => {
    delete process.env.SERVERLESS;
    poolQueryMock.mockResolvedValue([{ id: 1 }]);
    await query('SELECT 1', ['a']);
    expect(poolQueryMock).toHaveBeenCalledWith('SELECT 1', ['a']);
    expect(clientQueryMock).not.toHaveBeenCalled();
  });

  it('routes query to the client when SERVERLESS=1', async () => {
    process.env.SERVERLESS = '1';
    clientQueryMock.mockResolvedValue([{ id: 1 }]);
    await query('SELECT 1', ['a']);
    expect(clientQueryMock).toHaveBeenCalledWith('SELECT 1', ['a']);
    expect(poolQueryMock).not.toHaveBeenCalled();
  });

  it('routes queryOne to the client and defaults params to [] when serverless', async () => {
    process.env.SERVERLESS = '1';
    clientQueryOneMock.mockResolvedValue({ id: 1 });
    await queryOne('SELECT 1');
    expect(clientQueryOneMock).toHaveBeenCalledWith('SELECT 1', []);
  });

  it('routes queryOne to the pool and passes params through when not serverless', async () => {
    delete process.env.SERVERLESS;
    poolQueryOneMock.mockResolvedValue({ id: 1 });
    await queryOne('SELECT 1', ['a']);
    expect(poolQueryOneMock).toHaveBeenCalledWith('SELECT 1', ['a']);
  });
});
