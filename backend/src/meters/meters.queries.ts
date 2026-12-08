import { getAppTimezone } from '../database/timezone';

const TZ = getAppTimezone();

export const METER_LIST_BASE_SQL = `
  WITH latest AS (
    SELECT DISTINCT ON (meter_id) meter_id, reading_value, recorded_at
    FROM readings ORDER BY meter_id, recorded_at DESC
  ),
  latest_received AS (
    SELECT DISTINCT ON (meter_id) meter_id, received_at
    FROM readings ORDER BY meter_id, received_at DESC
  ),
  totals AS (
    SELECT m.id,
      COALESCE((SELECT SUM(amount) FROM topups t WHERE t.meter_id = m.id), 0)::numeric AS topups,
      COALESCE((SELECT GREATEST(last.reading_value - first.reading_value, 0)
        FROM (
          SELECT DISTINCT ON (r.meter_id) r.meter_id, r.reading_value
          FROM readings r WHERE r.meter_id = m.id ORDER BY r.meter_id, r.recorded_at ASC
        ) first
        JOIN (
          SELECT DISTINCT ON (r.meter_id) r.meter_id, r.reading_value
          FROM readings r WHERE r.meter_id = m.id ORDER BY r.meter_id, r.recorded_at DESC
        ) last ON true
      ), 0)::numeric AS consumption
    FROM meters m
  ),
  leak_meters AS (
    SELECT meter_id
    FROM (
      SELECT meter_id, local_date, local_hour
      FROM (
        SELECT r.meter_id,
          (timezone('${TZ}', r.recorded_at))::date AS local_date,
          extract(hour from timezone('${TZ}', r.recorded_at))::int AS local_hour,
          GREATEST(r.reading_value - lag(r.reading_value) OVER (
            PARTITION BY r.meter_id ORDER BY r.recorded_at
          ), 0) AS litres
        FROM readings r
        WHERE r.recorded_at >= timezone('${TZ}', now())::date - interval '4 days'
      ) hourly
      WHERE local_date >= (timezone('${TZ}', now())::date - 3)
        AND local_date < timezone('${TZ}', now())::date
        AND local_hour BETWEEN 0 AND 5
        AND litres > 0
      GROUP BY meter_id, local_date, local_hour
    ) qualifying
    GROUP BY meter_id
    HAVING COUNT(DISTINCT local_date) = 3 AND COUNT(*) = 18
  ),
  stats AS (
    SELECT m.id, m.serial_number, m.customer_id,
      concat(c.first_name, ' ', c.last_name) AS customer_name,
      l.recorded_at AS last_reading_at, l.reading_value AS cumulative_reading,
      totals.topups,
      totals.consumption,
      totals.topups - totals.consumption * 2 AS balance,
      EXISTS (SELECT 1 FROM leak_meters lm WHERE lm.meter_id = m.id) AS leaking,
      (lr.received_at IS NULL OR lr.received_at < now() - interval '24 hours') AS offline
    FROM meters m
    JOIN customers c ON c.id = m.customer_id
    JOIN totals ON totals.id = m.id
    LEFT JOIN latest l ON l.meter_id = m.id
    LEFT JOIN latest_received lr ON lr.meter_id = m.id
  ),
  monitored AS (
    SELECT *, CASE
      WHEN leaking THEN 'leak'
      WHEN offline THEN 'offline'
      WHEN balance < 5000 THEN 'low_balance'
      ELSE 'ok'
    END AS monitoring_status
    FROM stats
  )
`;

export const METER_DETAIL_SQL = `
  SELECT m.id, m.serial_number, m.location, m.installed_at, m.status,
         m.customer_id, c.first_name, c.last_name, c.phone_number
  FROM meters m
  JOIN customers c ON c.id = m.customer_id
  WHERE m.id = $1
`;

export const LAST_METER_READING_SQL = `
  SELECT reading_value, recorded_at, received_at
  FROM readings
  WHERE meter_id = $1
  ORDER BY recorded_at DESC
  LIMIT 1
`;

export const METER_TOTALS_SQL = `
  SELECT
    COALESCE((SELECT SUM(amount) FROM topups WHERE meter_id = $1), 0)::numeric AS topups,
    COALESCE((SELECT GREATEST(MAX(reading_value) - MIN(reading_value), 0)
      FROM readings WHERE meter_id = $1), 0)::numeric AS consumption
`;

export const METER_CONSUMPTION_SQL = `
  WITH ordered AS (
    SELECT reading_value, recorded_at,
      lag(reading_value) OVER (ORDER BY recorded_at) AS previous_value
    FROM readings
    WHERE meter_id = $1
      AND recorded_at < (($3::date + 1) AT TIME ZONE '${TZ}')
  ),
  diffs AS (
    SELECT (timezone('${TZ}', recorded_at))::date AS local_date,
           GREATEST(reading_value - COALESCE(previous_value, reading_value), 0)::numeric AS litres
    FROM ordered
    WHERE recorded_at >= (($2::date) AT TIME ZONE '${TZ}')
  ),
  days AS (
    SELECT generate_series($2::date, $3::date, interval '1 day')::date AS date
  )
  SELECT d.date,
         COALESCE(SUM(diffs.litres), 0)::numeric AS "consumedLitres"
  FROM days d
  LEFT JOIN diffs ON diffs.local_date = d.date
  GROUP BY d.date
  ORDER BY d.date
`;

export const LOCK_METER_SQL = 'SELECT id FROM meters WHERE id = $1 FOR UPDATE';
export const FIND_METER_SQL = 'SELECT id FROM meters WHERE id = $1';
export const FIND_DUPLICATE_READING_SQL =
  'SELECT id FROM readings WHERE meter_id = $1 AND recorded_at = $2';
export const FIND_PREVIOUS_READING_SQL = `
  SELECT reading_value
  FROM readings
  WHERE meter_id = $1 AND recorded_at < $2
  ORDER BY recorded_at DESC
  LIMIT 1
`;
export const FIND_NEXT_READING_SQL = `
  SELECT reading_value
  FROM readings
  WHERE meter_id = $1 AND recorded_at > $2
  ORDER BY recorded_at ASC
  LIMIT 1
`;
export const INSERT_READING_SQL = `
  INSERT INTO readings (meter_id, reading_value, recorded_at)
  VALUES ($1, $2, $3)
  RETURNING id, meter_id, reading_value, recorded_at, received_at
`;
export const INSERT_TOPUP_SQL =
  'INSERT INTO topups (meter_id, amount) VALUES ($1, $2)';
export const TOPUP_TOTAL_SQL = `
  SELECT COALESCE(SUM(amount), 0)::numeric AS total
  FROM topups
  WHERE meter_id = $1
`;
export const TOPUP_CONSUMPTION_SQL = `
  SELECT COALESCE(GREATEST(MAX(reading_value) - MIN(reading_value), 0), 0)::numeric AS consumption
  FROM readings
  WHERE meter_id = $1
`;
export const IS_METER_LEAKING_SQL = `
  WITH hourly AS (
    SELECT (timezone('${TZ}', r.recorded_at))::date AS local_date,
           extract(hour from timezone('${TZ}', r.recorded_at))::int AS local_hour,
           GREATEST(r.reading_value - lag(r.reading_value) OVER (ORDER BY r.recorded_at), 0) AS litres
    FROM readings r
    WHERE r.meter_id = $1
  ),
  qualifying AS (
    SELECT DISTINCT local_date, local_hour
    FROM hourly
    WHERE local_date >= timezone('${TZ}', now())::date - 3
      AND local_date < timezone('${TZ}', now())::date
      AND local_hour BETWEEN 0 AND 5
      AND litres > 0
  )
  SELECT count(DISTINCT local_date) = 3 AND count(*) = 18 AS leaking
  FROM qualifying
`;

export const METER_LIST_SELECT_SQL =
  'SELECT id AS "meterId", serial_number AS "serialNumber", customer_name AS "customerName", customer_id AS "customerId", last_reading_at AS "lastReadingTimestamp", cumulative_reading AS "cumulativeReading", balance AS "currentBalance", monitoring_status AS "monitoringStatus" FROM monitored';

export const METER_COUNT_SQL =
  'SELECT count(*)::int AS count FROM monitored';

export const BEGIN_TRANSACTION_SQL = 'BEGIN';
export const COMMIT_TRANSACTION_SQL = 'COMMIT';
export const ROLLBACK_TRANSACTION_SQL = 'ROLLBACK';
