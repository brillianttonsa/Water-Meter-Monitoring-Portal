import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PoolClient, QueryResult } from 'pg';
import { MetersService } from './meters.service';
import { INSERT_TOPUP_SQL, ROLLBACK_TRANSACTION_SQL } from './meters.queries';

/** Produces a minimal pg result that the service can consume in unit tests. */
function result(rows: Record<string, unknown>[] = []): QueryResult<Record<string, unknown>> {
  return { rows, command: 'SELECT', rowCount: rows.length, oid: 0, fields: [] };
}

/** Creates a pool-like test double with a transaction client and deterministic query responses. */
function createPool(queryResponses: QueryResult<Record<string, unknown>>[]) {
  const query = jest.fn<Promise<QueryResult<Record<string, unknown>>>, unknown[]>()
    .mockImplementation(async () => queryResponses.shift() ?? result());
  const client = { query, release: jest.fn() } as unknown as PoolClient;
  const pool = { query, connect: jest.fn().mockResolvedValue(client) };
  return { pool, query, client };
}

describe('MetersService', () => {
  it('returns zero-consumption dates from the database query unchanged', async () => {
    const { pool } = createPool([
      result([{ id: 'meter-1' }]),
      result([
        { date: '2026-12-01', consumedLitres: '0' },
        { date: '2026-12-02', consumedLitres: '35' },
      ]),
    ]);
    const service = new MetersService(pool as never);

    await expect(service.consumption('meter-1', '2026-12-01', '2026-12-02')).resolves.toEqual([
      { date: '2026-12-01', consumedLitres: '0' },
      { date: '2026-12-02', consumedLitres: '35' },
    ]);
  });

  it('rejects a malformed consumption date range before querying consumption', async () => {
    const { pool } = createPool([result([{ id: 'meter-1' }])]);
    const service = new MetersService(pool as never);

    await expect(service.consumption('meter-1', '2026/12/01', '2026-12-02'))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects duplicate readings and rolls back the transaction', async () => {
    const { pool, query } = createPool([
      result(),
      result(),
      result([{ id: 'meter-1' }]),
      result([{ id: 'existing-reading' }]),
      result(),
    ]);
    const service = new MetersService(pool as never);

    await expect(service.createReading('meter-1', {
      readingValue: '100.000',
      recordedAt: '2026-12-01T10:00:00Z',
    })).rejects.toBeInstanceOf(ConflictException);
    expect(query).toHaveBeenCalledWith(ROLLBACK_TRANSACTION_SQL);
  });

  it('rejects a reading lower than its previous chronological reading', async () => {
    const { pool } = createPool([
      result(),
      result(),
      result([{ id: 'meter-1' }]),
      result(),
      result([{ reading_value: '200' }]),
      result(),
      result(),
    ]);
    const service = new MetersService(pool as never);

    await expect(service.createReading('meter-1', {
      readingValue: '199.000',
      recordedAt: '2026-12-01T10:00:00Z',
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it('persists a valid top-up and returns the transaction-derived balance', async () => {
    const { pool, query } = createPool([
      result(),
      result(),
      result([{ id: 'meter-1' }]),
      result(),
      result([{ total: '30000' }]),
      result([{ consumption: '200' }]),
      result(),
    ]);
    const service = new MetersService(pool as never);

    await expect(service.createTopup('meter-1', { amount: '5000.00' })).resolves.toEqual({ newBalance: 29600 });
    expect(query).toHaveBeenCalledWith(INSERT_TOPUP_SQL, ['meter-1', '5000.00']);
  });

  it('rolls back when a top-up targets a missing meter', async () => {
    const { pool } = createPool([result(), result(), result(), result()]);
    const service = new MetersService(pool as never);

    await expect(service.createTopup('missing-meter', { amount: '5000.00' }))
      .rejects.toBeInstanceOf(NotFoundException);
  });
});
