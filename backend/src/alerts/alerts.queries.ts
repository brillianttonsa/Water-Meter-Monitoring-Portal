import { getAppTimezone } from '../database/timezone';

const TZ = getAppTimezone();

export const ALERT_METERS_SQL = `
  WITH latest AS (
    SELECT DISTINCT ON (meter_id) meter_id, reading_value, recorded_at
    FROM readings
    ORDER BY meter_id, recorded_at DESC
  ),
  latest_received AS (
    SELECT DISTINCT ON (meter_id) meter_id, received_at
    FROM readings
    ORDER BY meter_id, received_at DESC
  ),
  totals AS (
    SELECT m.id,
      COALESCE((SELECT SUM(t.amount) FROM topups t WHERE t.meter_id = m.id), 0)::numeric AS topups,
      COALESCE((SELECT GREATEST(MAX(r.reading_value) - MIN(r.reading_value), 0)
        FROM readings r WHERE r.meter_id = m.id), 0)::numeric AS consumption
    FROM meters m
  ),
  monitored AS (
    SELECT m.id,
           m.serial_number,
           concat(c.first_name, ' ', c.last_name) AS customer_name,
           l.recorded_at AS last_reading_at,
           lr.received_at AS last_received_at,
           t.topups - t.consumption * 2 AS balance
    FROM meters m
    JOIN customers c ON c.id = m.customer_id
    JOIN totals t ON t.id = m.id
    LEFT JOIN latest l ON l.meter_id = m.id
    LEFT JOIN latest_received lr ON lr.meter_id = m.id
  )
  SELECT * FROM monitored
`;

export const IS_ALERT_METER_LEAKING_SQL = `
  WITH hourly AS (
    SELECT (timezone('${TZ}', recorded_at))::date AS local_date,
           extract(hour from timezone('${TZ}', recorded_at))::int AS local_hour,
           GREATEST(reading_value - lag(reading_value) OVER (ORDER BY recorded_at), 0) AS litres
    FROM readings
    WHERE meter_id = $1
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
