import 'dotenv/config';
import { Pool } from 'pg';
import { getAppTimezone } from './timezone';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

  const timezone = getAppTimezone();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const failures: string[] = [];

  try {
    const meterCount = await pool.query('SELECT count(*)::int AS count FROM meters');
    if (meterCount.rows[0].count < 20) {
      failures.push(`Expected at least 20 meters, found ${meterCount.rows[0].count}`);
    }

    const readingCoverage = await pool.query(`
      SELECT m.id, m.serial_number,
             count(r.id)::int AS reading_count,
             min(r.recorded_at) AS first_recorded_at,
             max(r.recorded_at) AS last_recorded_at
      FROM meters m
      LEFT JOIN readings r ON r.meter_id = m.id
      GROUP BY m.id, m.serial_number
      ORDER BY m.serial_number
    `);
    for (const row of readingCoverage.rows) {
      if (row.reading_count !== 336) {
        failures.push(`${row.serial_number}: expected 336 hourly readings, found ${row.reading_count}`);
      }
    }

    const chronology = await pool.query(`
      SELECT count(*)::int AS inconsistent_count
      FROM (
        SELECT meter_id,
               reading_value,
               lag(reading_value) OVER (
                 PARTITION BY meter_id ORDER BY recorded_at
               ) AS previous_value
        FROM readings
      ) ordered
      WHERE previous_value IS NOT NULL AND reading_value < previous_value
    `);
    if (chronology.rows[0].inconsistent_count !== 0) {
      failures.push(`Found ${chronology.rows[0].inconsistent_count} decreasing cumulative readings`);
    }

    const hourlyLeaks = await pool.query(`
      WITH hourly AS (
        SELECT r.meter_id,
               (timezone($1, r.recorded_at))::date AS local_date,
               extract(hour from timezone($1, r.recorded_at))::int AS local_hour,
               GREATEST(
                 r.reading_value -
                 lag(r.reading_value) OVER (PARTITION BY r.meter_id ORDER BY r.recorded_at),
                 0
               ) AS litres
        FROM readings r
      ),
      qualifying AS (
        SELECT DISTINCT meter_id, local_date, local_hour
        FROM hourly
        WHERE local_date >= timezone($1, now())::date - 3
          AND local_date < timezone($1, now())::date
          AND local_hour BETWEEN 0 AND 5
          AND litres > 0
      ),
      detected AS (
        SELECT meter_id
        FROM qualifying
        GROUP BY meter_id
        HAVING count(DISTINCT local_date) = 3
           AND count(*) = 18
      )
      SELECT m.serial_number
      FROM detected d
      JOIN meters m ON m.id = d.meter_id
      ORDER BY m.serial_number
    `, [timezone]);
    const leakMeters = hourlyLeaks.rows.map((row) => row.serial_number);
    const expectedLeakMeters = ['AM-0001', 'AM-0002'];
    if (JSON.stringify(leakMeters) !== JSON.stringify(expectedLeakMeters)) {
      failures.push(`Expected leak meters ${expectedLeakMeters.join(', ')}, found ${leakMeters.join(', ') || 'none'}`);
    }

    const offline = await pool.query(`
      SELECT m.serial_number,
             max(r.received_at) AS latest_received_at
      FROM meters m
      JOIN readings r ON r.meter_id = m.id
      GROUP BY m.id, m.serial_number
      HAVING max(r.received_at) < now() - interval '24 hours'
      ORDER BY m.serial_number
    `);
    const offlineMeters = offline.rows.map((row) => row.serial_number);
    if (JSON.stringify(offlineMeters) !== JSON.stringify(['AM-0020'])) {
      failures.push(`Expected only AM-0020 to be offline, found ${offlineMeters.join(', ') || 'none'}`);
    }

    const balances = await pool.query(`
      SELECT m.serial_number,
             COALESCE((SELECT sum(t.amount) FROM topups t WHERE t.meter_id = m.id), 0)
             - COALESCE((SELECT greatest(max(r.reading_value) - min(r.reading_value), 0)
                         FROM readings r WHERE r.meter_id = m.id), 0) * 2 AS balance
      FROM meters m
      ORDER BY m.serial_number
    `);
    const lowBalanceMeters = balances.rows
      .filter((row) => Number(row.balance) < 5000)
      .map((row) => row.serial_number);
    if (lowBalanceMeters.length < 1) {
      failures.push('Expected at least one meter with a balance below TZS 5,000');
    }

    const lowBalanceNames = new Set(lowBalanceMeters);
    const detectedLeakNames = new Set(leakMeters);
    const offlineNames = new Set(offlineMeters);

    if (!offlineNames.has('AM-0020')) failures.push('Offline detection did not identify AM-0020');
    if (!lowBalanceNames.has('AM-0020')) failures.push('Low-balance detection did not identify AM-0020');
    if (detectedLeakNames.size !== 2) failures.push('Leak detection did not identify exactly two meters');

    if (failures.length) {
      throw new Error(`Seed verification failed:\n- ${failures.join('\n- ')}`);
    }

    console.log('Seed verification passed.');
    console.log(`Meters: ${meterCount.rows[0].count}`);
    console.log(`Leak meters: ${leakMeters.join(', ')}`);
    console.log(`Offline meters: ${offlineMeters.join(', ')}`);
    console.log(`Low-balance meters: ${lowBalanceMeters.join(', ')}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
