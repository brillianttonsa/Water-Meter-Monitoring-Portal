
import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
  unique,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { customers } from './customers.schema';

export const meters = pgTable(
  'meters',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),

    serialNumber: varchar('serial_number', { length: 50 })
      .notNull(),

    location: text('location'),

    installedAt: timestamp('installed_at', {
      withTimezone: true,
    }).notNull(),

    status: varchar('status', { length: 20 })
      .notNull()
      .default('ACTIVE'),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique('uq_meter_serial_number').on(table.serialNumber),

    index('idx_meters_customer_id').on(table.customerId),

    check(
      'chk_meter_status',
      sql`${table.status} IN ('ACTIVE', 'INACTIVE')`,
    ),
  ],
);
