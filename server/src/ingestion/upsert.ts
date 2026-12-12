// server/src/ingestion/upsert.ts
import type { Pool } from 'pg';
import type { PropertyRowInput } from './reso';

const COLUMNS = [
  'id', 'title', 'street', 'city', 'state', 'zip_code', 'price', 'bedrooms',
  'bathrooms', 'square_feet', 'image_url', 'image_alt', 'property_type',
] as const;

/**
 * Inserts or updates listings in one transaction. It never deletes: a failed or
 * partial feed can only add or refresh rows, so existing listings stay intact.
 */
export async function upsertProperties(pool: Pool, rows: PropertyRowInput[]): Promise<number> {
  if (rows.length === 0) return 0;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updates = COLUMNS.filter((c) => c !== 'id').map((c) => `${c} = EXCLUDED.${c}`).join(', ');
    const sql = `INSERT INTO properties (${COLUMNS.join(', ')})
                 VALUES (${COLUMNS.map((_, i) => `$${i + 1}`).join(', ')})
                 ON CONFLICT (id) DO UPDATE SET ${updates}`;
    for (const row of rows) {
      await client.query(sql, COLUMNS.map((c) => row[c]));
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
