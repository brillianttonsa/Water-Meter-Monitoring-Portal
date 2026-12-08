import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DATABASE_POOL } from '../database/db.module';
import { CreateReadingDto } from './dto/reading.dto';
import { CreateTopupDto } from './dto/topup.dto';
import { MeterListDto } from './dto/meter-list.dto';
import {
  FIND_DUPLICATE_READING_SQL,
  FIND_NEXT_READING_SQL,
  FIND_PREVIOUS_READING_SQL,
  FIND_METER_SQL,
  INSERT_READING_SQL,
  INSERT_TOPUP_SQL,
  IS_METER_LEAKING_SQL,
  LAST_METER_READING_SQL,
  LOCK_METER_SQL,
  METER_CONSUMPTION_SQL,
  METER_DETAIL_SQL,
  METER_LIST_BASE_SQL,
  METER_LIST_SELECT_SQL,
  METER_COUNT_SQL,
  METER_TOTALS_SQL,
  TOPUP_CONSUMPTION_SQL,
  TOPUP_TOTAL_SQL,
  BEGIN_TRANSACTION_SQL,
  COMMIT_TRANSACTION_SQL,
  ROLLBACK_TRANSACTION_SQL,
} from './meters.queries';

@Injectable()
export class MetersService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async list(query: MeterListDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    const params: unknown[] = [];
    const filters: string[] = [];

    if (query.search) {
      params.push(`%${query.search}%`);
      filters.push(`(serial_number ILIKE $${params.length} OR customer_name ILIKE $${params.length})`);
    }

    if (query.status) {
      params.push(query.status);
      filters.push(`monitoring_status = $${params.length}`);
    }

    const where = filters.length ? ` WHERE ${filters.join(' AND ')}` : '';
    params.push(limit, offset);
    const sql = `${METER_LIST_BASE_SQL} ${METER_LIST_SELECT_SQL}${where}
      ORDER BY serial_number
      LIMIT $${params.length - 1} OFFSET $${params.length}`;
    const countSql = `${METER_LIST_BASE_SQL} ${METER_COUNT_SQL}${where}`;

    const [rows, count] = await Promise.all([
      this.pool.query(sql, params),
      this.pool.query(countSql, params.slice(0, params.length - 2)),
    ]);
    return {
      data: rows.rows,
      pagination: { page, limit, total: count.rows[0]?.count ?? 0 },
    };
  }

  async detail(id: string) {
    const meter = await this.pool.query(METER_DETAIL_SQL, [id]);
    if (!meter.rows.length) throw new NotFoundException('Meter not found');

    const [reading, totals] = await Promise.all([
      this.pool.query(LAST_METER_READING_SQL, [id]),
      this.pool.query(METER_TOTALS_SQL, [id]),
    ]);
    const topups = Number(totals.rows[0].topups);
    const consumption = Number(totals.rows[0].consumption);
    const balance = topups - consumption * 2;
    const leak = await this.isLeaking(id);
    const last = reading.rows[0] ?? null;
    const status = this.resolveStatus(balance, last?.recorded_at ?? null, leak);
    return {
      meter: {
        id: meter.rows[0].id,
        serialNumber: meter.rows[0].serial_number,
        location: meter.rows[0].location,
        installedAt: meter.rows[0].installed_at,
        status: meter.rows[0].status,
      },
      customer: {
        id: meter.rows[0].customer_id,
        firstName: meter.rows[0].first_name,
        lastName: meter.rows[0].last_name,
        phoneNumber: meter.rows[0].phone_number,
      },
      currentCumulativeReading: last?.reading_value ?? null,
      lastReadingTimestamp: last?.recorded_at ?? null,
      totalTopups: topups,
      totalConsumption: consumption,
      currentBalance: balance,
      monitoringStatus: status,
    };
  }

  async consumption(id: string, from?: string, to?: string) {
    await this.ensureMeter(id);
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new BadRequestException('from and to must be valid YYYY-MM-DD dates');
    }
    if (from > to) throw new BadRequestException('from must be before or equal to to');

    const result = await this.pool.query(METER_CONSUMPTION_SQL, [id, from, to]);
    return result.rows;
  }

  async createReading(id: string, dto: CreateReadingDto) {
    const client = await this.pool.connect();
    try {
      await client.query(BEGIN_TRANSACTION_SQL);
      await client.query(LOCK_METER_SQL, [id]);
      const meter = await client.query(FIND_METER_SQL, [id]);
      if (!meter.rows.length) throw new NotFoundException('Meter not found');

      const recordedAt = new Date(dto.recordedAt);
      if (Number.isNaN(recordedAt.getTime())) throw new BadRequestException('Invalid recordedAt');
      const readingValue = Number(dto.readingValue);
      if (!Number.isFinite(readingValue) || readingValue < 0) {
        throw new BadRequestException('Reading value must be non-negative');
      }

      const duplicate = await client.query(FIND_DUPLICATE_READING_SQL, [id, recordedAt]);
      if (duplicate.rows.length) throw new ConflictException('A reading already exists for this timestamp');

      const previous = await client.query(FIND_PREVIOUS_READING_SQL, [id, recordedAt]);
      const next = await client.query(FIND_NEXT_READING_SQL, [id, recordedAt]);
      if (previous.rows[0] && readingValue < Number(previous.rows[0].reading_value)) {
        throw new ConflictException('Reading cannot be lower than the previous chronological reading');
      }
      if (next.rows[0] && readingValue > Number(next.rows[0].reading_value)) {
        throw new ConflictException('Reading cannot exceed the next chronological reading');
      }

      const inserted = await client.query(
        INSERT_READING_SQL,
        [id, dto.readingValue, recordedAt],
      );
      await client.query(COMMIT_TRANSACTION_SQL);
      return inserted.rows[0];
    } catch (error) {
      await client.query(ROLLBACK_TRANSACTION_SQL);
      throw error;
    } finally {
      client.release();
    }
  }

  async createTopup(id: string, dto: CreateTopupDto) {
    const client = await this.pool.connect();
    try {
      await client.query(BEGIN_TRANSACTION_SQL);
      await client.query(LOCK_METER_SQL, [id]);
      const meter = await client.query(FIND_METER_SQL, [id]);
      if (!meter.rows.length) throw new NotFoundException('Meter not found');
      await client.query(INSERT_TOPUP_SQL, [id, dto.amount]);
      const [topups, consumption] = await Promise.all([
        client.query(TOPUP_TOTAL_SQL, [id]),
        client.query(TOPUP_CONSUMPTION_SQL, [id]),
      ]);
      const balance = Number(topups.rows[0].total) - Number(consumption.rows[0].consumption) * 2;
      await client.query(COMMIT_TRANSACTION_SQL);
      return { newBalance: balance };
    } catch (error) {
      await client.query(ROLLBACK_TRANSACTION_SQL);
      throw error;
    } finally {
      client.release();
    }
  }

  private async ensureMeter(id: string): Promise<void> {
    const result = await this.pool.query(FIND_METER_SQL, [id]);
    if (!result.rows.length) throw new NotFoundException('Meter not found');
  }

  private resolveStatus(balance: number, lastReadingAt: Date | string | null, leaking: boolean): string {
    if (leaking) return 'leak';
    if (!lastReadingAt || new Date(lastReadingAt).getTime() < Date.now() - 24 * 60 * 60 * 1000) return 'offline';
    if (balance < 5000) return 'low_balance';
    return 'ok';
  }

  private async isLeaking(id: string): Promise<boolean> {
    const result = await this.pool.query(IS_METER_LEAKING_SQL, [id]);
    return Boolean(result.rows[0]?.leaking);
  }
}
