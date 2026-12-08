
import {
  pgTable,
  uuid,
  numeric,
  timestamp,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { meters } from './meters.schema';

export const topups = pgTable(
  'topups',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    meterId: uuid('meter_id')
      .notNull()
      .references(() => meters.id),

    amount: numeric('amount', {
      precision: 14,
      scale: 2,
    }).notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('idx_topups_meter_id').on(table.meterId),

    check(
      'chk_topup_amount',
      sql`${table.amount} > 0`,
    ),
  ],
);
