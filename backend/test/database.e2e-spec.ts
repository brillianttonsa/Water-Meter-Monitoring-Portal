import 'dotenv/config';
import { resolve } from 'node:path';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Pool } from 'pg';
import request from 'supertest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { AppModule } from '../src/app.module';
import { DATABASE_POOL } from '../src/database/db.module';
import { getAppTimezone } from '../src/database/timezone';
import { hashPassword } from '../src/auth/auth.utils';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const appTimezone = getAppTimezone();
const testDatabaseName = testDatabaseUrl
  ? new URL(testDatabaseUrl).pathname.replace(/^\/+/, '')
  : '';
const configuredDatabaseUrl = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL)
  : null;
const testUrl = testDatabaseUrl ? new URL(testDatabaseUrl) : null;
const targetsConfiguredDatabase = Boolean(
  configuredDatabaseUrl
  && testUrl
  && configuredDatabaseUrl.host === testUrl.host
  && configuredDatabaseUrl.pathname === testUrl.pathname,
);

if (
  testDatabaseUrl
  && (
    !testDatabaseName.toLowerCase().endsWith('_test')
    || targetsConfiguredDatabase
  )
) {
  throw new Error(
    'Database e2e tests require a separate TEST_DATABASE_URL whose database name ends in _test',
  );
}

const describeWithTestDatabase = testDatabaseUrl ? describe : describe.skip;

describeWithTestDatabase('Database-backed API (e2e)', () => {
  let app: INestApplication;
  let setupPool: Pool;
  let apiPool: Pool;
  let agent: ReturnType<typeof request.agent>;
  let meterId: string;
  let staffId: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = testDatabaseUrl!;
    setupPool = new Pool({ connectionString: testDatabaseUrl });
    await migrate(drizzle(setupPool), {
      migrationsFolder: resolve(process.cwd(), 'src', 'database', 'migrations'),
    });

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    await app.init();
    apiPool = app.get<Pool>(DATABASE_POOL);
  });

  beforeEach(async () => {
    await setupPool.query(
      'TRUNCATE TABLE readings, topups, meters, customers, staff_users RESTART IDENTITY CASCADE',
    );
    const customer = await setupPool.query(
      `INSERT INTO customers (first_name, last_name)
       VALUES ('Test', 'Customer') RETURNING id`,
    );
    const meter = await setupPool.query(
      `INSERT INTO meters (customer_id, serial_number, installed_at)
       VALUES ($1, 'TEST-0001', now()) RETURNING id`,
      [customer.rows[0].id],
    );
    meterId = meter.rows[0].id;

    const staff = await setupPool.query(
      `INSERT INTO staff_users (username, password_hash)
       VALUES ($1, $2) RETURNING id`,
      ['test.staff', await hashPassword('TestStaffPassword123!')],
    );
    staffId = staff.rows[0].id;
    agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .send({ username: 'test.staff', password: 'TestStaffPassword123!' })
      .expect(200);
  });

  afterAll(async () => {
    if (app) await app.close();
    if (apiPool) await apiPool.end();
    if (setupPool) await setupPool.end();
  });

  it('requires authentication and exposes only the staff identity', async () => {
    await request(app.getHttpServer())
      .get('/api/meters')
      .expect(401);

    const validLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'test.staff', password: 'TestStaffPassword123!' })
      .expect(200);
    expect(validLogin.body).toEqual({
      staff: { id: staffId, username: 'test.staff' },
    });
    expect(validLogin.headers['set-cookie'][0]).toMatch(/HttpOnly/i);

    await agent
      .get('/api/auth/me')
      .expect(200)
      .expect({ staff: { id: staffId, username: 'test.staff' } });

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'test.staff', password: 'incorrect-password' })
      .expect(401);
    expect(login.headers['set-cookie']).toBeUndefined();
  });

  it('clears the staff session on logout', async () => {
    await agent.post('/api/auth/logout').expect(200);
    await agent.get('/api/auth/me').expect(401);
  });

  it('calculates cumulative consumption, treats the first reading as zero, and fills missing dates', async () => {
    await setupPool.query(
      `INSERT INTO readings (meter_id, reading_value, recorded_at)
       VALUES
         ($1, 100, timezone($2, '2026-11-30 06:00'::timestamp)),
         ($1, 125, timezone($2, '2026-12-01 06:00'::timestamp)),
         ($1, 160, timezone($2, '2026-12-03 06:00'::timestamp))`,
      [meterId, appTimezone],
    );

    await agent
      .get(`/api/meters/${meterId}/consumption?from=2026-11-30&to=2026-12-03`)
      .expect(200)
      .expect([
        { date: '2026-11-30', consumedLitres: '0' },
        { date: '2026-12-01', consumedLitres: '25' },
        { date: '2026-12-02', consumedLitres: '0' },
        { date: '2026-12-03', consumedLitres: '35' },
      ]);
  });

  it('rejects lower and duplicate readings with HTTP 409 responses', async () => {
    const recordedAt = '2026-12-01T10:00:00Z';
    await setupPool.query(
      'INSERT INTO readings (meter_id, reading_value, recorded_at) VALUES ($1, 100, $2)',
      [meterId, recordedAt],
    );

    await agent
      .post(`/api/meters/${meterId}/readings`)
      .send({ readingValue: '99', recordedAt: '2026-12-01T11:00:00Z' })
      .expect(409);

    await agent
      .post(`/api/meters/${meterId}/readings`)
      .send({ readingValue: '100', recordedAt })
      .expect(409);

    await expect(setupPool.query(
      'INSERT INTO readings (meter_id, reading_value, recorded_at) VALUES ($1, 100, $2)',
      [meterId, recordedAt],
    )).rejects.toMatchObject({ code: '23505' });
  });

  it('allows only one concurrent reading at a meter timestamp', async () => {
    const reading = {
      readingValue: '100',
      recordedAt: '2026-12-01T10:00:00Z',
    };
    const responses = await Promise.all([
      agent.post(`/api/meters/${meterId}/readings`).send(reading),
      agent.post(`/api/meters/${meterId}/readings`).send(reading),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const count = await setupPool.query(
      'SELECT count(*)::int AS count FROM readings WHERE meter_id = $1',
      [meterId],
    );
    expect(count.rows[0].count).toBe(1);
  });

  it('persists positive top-ups and returns the derived balance', async () => {
    await setupPool.query(
      `INSERT INTO readings (meter_id, reading_value, recorded_at)
       VALUES ($1, 100, '2026-12-01T10:00:00Z'),
              ($1, 150, '2026-12-02T10:00:00Z')`,
      [meterId],
    );

    await agent
      .post(`/api/meters/${meterId}/topups`)
      .send({ amount: '1000.00' })
      .expect(201)
      .expect({ newBalance: 900 });

    const persisted = await setupPool.query(
      'SELECT amount FROM topups WHERE meter_id = $1',
      [meterId],
    );
    expect(persisted.rows).toEqual([{ amount: '1000.00' }]);
  });

  it('rejects zero and negative top-ups with HTTP 400 and stores neither', async () => {
    for (const amount of ['0', '-10']) {
      await agent
        .post(`/api/meters/${meterId}/topups`)
        .send({ amount })
        .expect(400);
    }

    const persisted = await setupPool.query(
      'SELECT count(*)::int AS count FROM topups WHERE meter_id = $1',
      [meterId],
    );
    expect(persisted.rows[0].count).toBe(0);
  });

  it('rolls back a top-up when the database rejects its insert', async () => {
    await setupPool.query(`
      CREATE OR REPLACE FUNCTION aqua_test_reject_topup()
      RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'intentional integration-test failure';
      END;
      $$
    `);
    await setupPool.query(`
      CREATE TRIGGER aqua_test_reject_topup
      BEFORE INSERT ON topups
      FOR EACH ROW EXECUTE FUNCTION aqua_test_reject_topup()
    `);

    try {
      await agent
        .post(`/api/meters/${meterId}/topups`)
        .send({ amount: '100.00' })
        .expect(500);
    } finally {
      await setupPool.query('DROP TRIGGER IF EXISTS aqua_test_reject_topup ON topups');
      await setupPool.query('DROP FUNCTION IF EXISTS aqua_test_reject_topup()');
    }

    const persisted = await setupPool.query(
      'SELECT count(*)::int AS count FROM topups WHERE meter_id = $1',
      [meterId],
    );
    expect(persisted.rows[0].count).toBe(0);
  });
});
