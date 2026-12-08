import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DATABASE_POOL } from '../database/db.module';
import { ALERT_METERS_SQL, IS_ALERT_METER_LEAKING_SQL } from './alerts.queries';

@Injectable()
export class AlertsService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async list() {
    const result = await this.pool.query(ALERT_METERS_SQL);

    const alerts: Array<Record<string, unknown>> = [];
    for (const row of result.rows) {
      const balance = Number(row.balance);
      if (row.last_received_at === null || new Date(row.last_received_at).getTime() < Date.now() - 86400000) {
        alerts.push({
          meterId: row.id, serialNumber: row.serial_number, customerName: row.customer_name,
          alertType: 'offline', explanation: 'No reading was received in the last 24 hours.',
          currentBalance: balance, lastReadingTimestamp: row.last_reading_at,
        });
      }
      if (balance < 5000) {
        alerts.push({
          meterId: row.id, serialNumber: row.serial_number, customerName: row.customer_name,
          alertType: 'low_balance', explanation: 'Current balance is below TZS 5,000.',
          currentBalance: balance, lastReadingTimestamp: row.last_reading_at,
        });
      }
      const leak = await this.pool.query(IS_ALERT_METER_LEAKING_SQL, [row.id]);
      if (leak.rows[0]?.leaking) {
        alerts.push({
          meterId: row.id, serialNumber: row.serial_number, customerName: row.customer_name,
          alertType: 'leak', explanation: 'Consumption occurred in every 00:00-05:00 hour across the last three local nights.',
          currentBalance: balance, lastReadingTimestamp: row.last_reading_at,
        });
      }
    }
    return alerts;
  }
}
