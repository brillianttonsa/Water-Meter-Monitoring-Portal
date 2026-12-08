import 'dotenv/config';
import { Pool } from 'pg';
import { getAppTimezone } from './timezone';

const timezone = getAppTimezone();
const localDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const localHourFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: timezone,
  hour: '2-digit',
  hourCycle: 'h23',
});

function localDate(date: Date): string {
  const parts = Object.fromEntries(
    localDateFormatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingMeters = await client.query('SELECT count(*)::int AS count FROM meters');
    const resetSeed = process.env.RESET_SEED === 'true';
    if (existingMeters.rows[0].count > 0 && !resetSeed) {
      await client.query('COMMIT');
      console.log('Seed skipped because meter data already exists. Set RESET_SEED=true to replace it.');
      return;
    }
    if (resetSeed) {
      await client.query('TRUNCATE TABLE readings, topups, meters, customers RESTART IDENTITY CASCADE');
    }

    const customers: string[] = [];
    for (let i = 1; i <= 20; i++) {
      const result = await client.query(
        `INSERT INTO customers (first_name, last_name, phone_number, status)
         VALUES ($1,$2,$3,'ACTIVE') RETURNING id`,
        [`Customer${i}`, `Aqua${i}`, `+255700000${i.toString().padStart(3, '0')}`],
      );
      customers.push(result.rows[0].id);
    }

    const meters: string[] = [];
    for (let i = 0; i < 20; i++) {
      const result = await client.query(
        `INSERT INTO meters (customer_id, serial_number, location, installed_at, status)
         VALUES ($1,$2,$3,$4,'ACTIVE') RETURNING id`,
        [customers[i], `AM-${String(i + 1).padStart(4, '0')}`, `Dar es Salaam Zone ${i + 1}`, new Date('2025-01-01T00:00:00Z')],
      );
      meters.push(result.rows[0].id);
    }

    const now = new Date();
    const normalEnd = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      now.getUTCHours(),
      0,
      0,
    ));
    const normalStart = new Date(normalEnd.getTime() - 335 * 60 * 60 * 1000);
    const offlineEnd = new Date(normalEnd.getTime() - 36 * 60 * 60 * 1000);
    const offlineStart = new Date(offlineEnd.getTime() - 335 * 60 * 60 * 1000);
    const currentLocalDate = localDate(normalEnd);

    for (let meterIndex = 0; meterIndex < meters.length; meterIndex++) {
      let cumulative = 8000 + meterIndex * 125;
      const isOffline = meterIndex === 19;
      const start = isOffline ? offlineStart : normalStart;
      const end = isOffline ? offlineEnd : normalEnd;

      for (let sample = 0; sample < 336; sample++) {
        const date = new Date(start.getTime() + sample * 60 * 60 * 1000);
        const localHour = Number(localHourFormatter.format(date));
        const readingLocalDate = localDate(date);
        const ageInLocalDays = Math.round(
          (Date.parse(`${currentLocalDate}T00:00:00Z`) - Date.parse(`${readingLocalDate}T00:00:00Z`)) / 86400000,
        );

        let usage = 8 + ((meterIndex * 7 + sample * 3) % 18);
        if (meterIndex < 2 && ageInLocalDays >= 1 && ageInLocalDays <= 3 && localHour >= 0 && localHour <= 5) {
          usage = 25 + meterIndex + (sample % 3);
        } else if (meterIndex >= 2 && localHour >= 0 && localHour <= 5) {
          usage = 0;
        }

        if (isOffline && date > end) break;
        cumulative += usage;
        const receivedAt = isOffline
          ? new Date(date.getTime() - 12 * 60 * 60 * 1000)
          : date;
        await client.query(
          `INSERT INTO readings (meter_id, reading_value, recorded_at, received_at)
           VALUES ($1,$2,$3,$4)
           ON CONFLICT (meter_id, recorded_at) DO NOTHING`,
          [meters[meterIndex], cumulative.toFixed(3), date, receivedAt],
        );
      }

      await client.query(
        `INSERT INTO topups (meter_id, amount) VALUES ($1,$2),($1,$3)`,
        [meters[meterIndex], meterIndex === 19 ? '500.00' : '30000.00', meterIndex === 19 ? '1000.00' : '15000.00'],
      );
    }

    await client.query('COMMIT');
    console.log(`Seeded 20 customers, 20 meters, readings, and topups.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
