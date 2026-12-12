// server/src/db.ts
import { Pool } from 'pg';

if (!process.env.DATABASE_URL) {
  console.warn('DATABASE_URL is not set; database queries will fail.');
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  // An idle client errored (e.g. Postgres restarted). Log it; pg will reconnect.
  console.error('Unexpected Postgres pool error:', err.message);
});
