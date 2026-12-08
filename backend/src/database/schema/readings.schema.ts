
import {
  pgTable,
  uuid,
  numeric,
  timestamp,
  unique,
  check,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { meters } from './meters.schema';

export const readings = pgTable(
  'readings',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    meterId: uuid('meter_id')
      .notNull()
      .references(() => meters.id),

    readingValue: numeric('reading_value', {
      precision: 14,
      scale: 3,
    }).notNull(),

    recordedAt: timestamp('recorded_at', {
      withTimezone: true,
    }).notNull(),

    receivedAt: timestamp('received_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('uq_meter_reading_time').on(
      table.meterId,
      table.recordedAt,
    ),

    index('idx_readings_meter_received').on(
      table.meterId,
      table.receivedAt.desc(),
    ),

    check(
      'chk_reading_value',
      sql`${table.readingValue} >= 0`,
    ),
  ],
);
