
import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    firstName: varchar('first_name', { length: 100 }).notNull(),

    lastName: varchar('last_name', { length: 100 }).notNull(),

    phoneNumber: varchar('phone_number', { length: 20 }),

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
    check(
      'chk_customer_status',
      sql`${table.status} IN ('ACTIVE', 'INACTIVE')`,
    ),
  ],
);
