import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();
const { Pool } = pg;

const { DATABASE_URL = '' } = process.env;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Please add it to your .env file.');
}

// Neon عادة يحتاج SSL، نتحقق من الرابط
const needsSSL = /neon\.tech|sslmode=require/i.test(DATABASE_URL);

export const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: needsSSL ? { rejectUnauthorized: false } : false,
});

export async function query(text, params) {
  return pool.query(text, params);
}