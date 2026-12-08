import 'dotenv/config';
import { Pool } from 'pg';
import {
  hashPassword,
  isValidPassword,
  isValidUsername,
  normalizeUsername,
} from './auth.utils';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const username = process.env.STAFF_USERNAME;
  const password = process.env.STAFF_PASSWORD;

  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  if (!username || !isValidUsername(username)) {
    throw new Error('STAFF_USERNAME must be 3-100 letters, digits, dots, underscores, or hyphens');
  }
  if (!password || !isValidPassword(password)) {
    throw new Error('STAFF_PASSWORD must be at least 12 characters and no more than 128 UTF-8 bytes');
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });
  try {
    const passwordHash = await hashPassword(password);
    const result = await pool.query(
      `INSERT INTO staff_users (username, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (username) DO NOTHING
       RETURNING id`,
      [normalizeUsername(username), passwordHash],
    );
    if (!result.rows.length) {
      throw new Error(`Staff account "${normalizeUsername(username)}" already exists`);
    }
    console.log(`Created staff account "${normalizeUsername(username)}".`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
