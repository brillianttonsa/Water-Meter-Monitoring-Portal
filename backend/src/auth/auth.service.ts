import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Pool } from 'pg';
import { DATABASE_POOL } from '../database/db.module';
import {
  DUMMY_PASSWORD_HASH,
  isValidUsername,
  normalizeUsername,
  verifyPassword,
} from './auth.utils';
import type { StaffIdentity } from './auth.types';

const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class AuthService {
  constructor(@Inject(DATABASE_POOL) private readonly pool: Pool) {}

  async login(
    username: string,
    password: string,
  ): Promise<{ staff: StaffIdentity; session: string }> {
    const normalizedUsername = normalizeUsername(username);
    const result = await this.pool.query(
      `SELECT id, username, password_hash
       FROM staff_users
       WHERE username = $1`,
      [normalizedUsername],
    );
    const account = result.rows[0] as
      | { id: string; username: string; password_hash: string }
      | undefined;
    const validPassword = await verifyPassword(
      password,
      account?.password_hash ?? DUMMY_PASSWORD_HASH,
    );

    if (!account || !isValidUsername(username) || !validPassword) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const staff = { id: account.id, username: account.username };
    return { staff, session: this.createSession(staff.id) };
  }

  async authenticate(session: string): Promise<StaffIdentity | null> {
    const userId = this.readSession(session);
    if (!userId) return null;

    const result = await this.pool.query(
      'SELECT id, username FROM staff_users WHERE id = $1',
      [userId],
    );
    return result.rows[0]
      ? { id: result.rows[0].id, username: result.rows[0].username }
      : null;
  }

  private createSession(userId: string): string {
    const payload = Buffer.from(JSON.stringify({
      sub: userId,
      exp: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
    })).toString('base64url');
    return `${payload}.${this.sign(payload)}`;
  }

  private readSession(session: string): string | null {
    if (session.length > 1024) return null;
    const [payload, signature, extra] = session.split('.');
    if (!payload || !signature || extra !== undefined) return null;

    const expected = Buffer.from(this.sign(payload), 'base64url');
    const received = Buffer.from(signature, 'base64url');
    if (
      expected.length !== received.length
      || !timingSafeEqual(expected, received)
    ) {
      return null;
    }

    try {
      const claims: unknown = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      );
      if (
        typeof claims !== 'object'
        || claims === null
        || !('sub' in claims)
        || !('exp' in claims)
        || typeof claims.sub !== 'string'
        || !UUID_PATTERN.test(claims.sub)
        || typeof claims.exp !== 'number'
        || !Number.isSafeInteger(claims.exp)
        || claims.exp <= Math.floor(Date.now() / 1000)
      ) {
        return null;
      }
      return claims.sub;
    } catch {
      return null;
    }
  }

  private sign(payload: string): string {
    const secret = process.env.AUTH_SECRET;
    if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new Error('AUTH_SECRET must contain at least 32 bytes');
    }
    return createHmac('sha256', secret).update(payload).digest('base64url');
  }
}
