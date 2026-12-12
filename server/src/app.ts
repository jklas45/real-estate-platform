// server/src/app.ts
import { createHash, timingSafeEqual } from 'node:crypto';
import express, { Request, Response } from 'express';
import { pool } from './db';
import {
  applySecurityMiddleware,
  jsonBodyLimit,
  jsonErrorHandler,
  publicApiLimiter,
  strictActionLimiter,
} from './security';
import type { HealthResponse, Property, PropertyType, Sponsor } from '../../shared/types';

// Not imported from shared/types: that file is type-only for the server build.
export const PROPERTY_TYPES: readonly PropertyType[] = ['single-family', 'condo', 'townhouse'];
const MAX_Q_LENGTH = 100;
const MAX_PRICE = 100_000_000;
/** Hard cap on rows per response so scrapers can't dump the table in one request. */
export const MAX_RESULTS = 50;

/** Escapes LIKE wildcards so user text matches literally. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

interface PropertyRow {
  id: string;
  title: string;
  street: string;
  city: string;
  state: string;
  zip_code: string;
  price: number;
  bedrooms: number;
  bathrooms: string; // DECIMAL comes back from pg as a string
  square_feet: number;
  image_url: string;
  image_alt: string;
  property_type: PropertyType;
}

interface SponsorRow {
  id: string;
  business_name: string;
  headline: string;
  cta_text: string;
  target_url: string;
  logo_url: string;
  logo_alt: string;
}

const toProperty = (row: PropertyRow): Property => ({
  id: row.id,
  title: row.title,
  price: row.price,
  bedrooms: row.bedrooms,
  bathrooms: parseFloat(row.bathrooms),
  squareFeet: row.square_feet,
  imageUrl: row.image_url,
  imageAlt: row.image_alt,
  propertyType: row.property_type,
  address: {
    street: row.street,
    city: row.city,
    state: row.state,
    zipCode: row.zip_code,
  },
});

const toSponsor = (row: SponsorRow): Sponsor => ({
  id: row.id,
  businessName: row.business_name,
  headline: row.headline,
  ctaText: row.cta_text,
  targetUrl: row.target_url,
  logoUrl: row.logo_url,
  logoAlt: row.logo_alt,
});

/** Parses an optional price: a whole number from 0 to MAX_PRICE. Returns null when absent, NaN when invalid. */
const parsePrice = (value: unknown): number | null => {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return NaN; // rejects arrays, "1e5", "-500", " 5"
  const n = Number(value);
  return n <= MAX_PRICE ? n : NaN;
};

export const app = express();

applySecurityMiddleware(app);
app.use(express.json({ limit: jsonBodyLimit }));
// Tiered rate limits: every /api route, plus a much stricter one on admin actions.
app.use('/api/', publicApiLimiter());
const adminLimiter = strictActionLimiter();

// Health check: used by the Docker healthcheck and scripts/verify.sh
app.get('/health', async (_req: Request, res: Response<HealthResponse>) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'healthy', database: 'connected' });
  } catch (err) {
    // Raw driver errors reveal internals (hosts, ports, users): only expose them in development.
    res.status(503).json({
      status: 'unhealthy',
      database: 'disconnected',
      ...(process.env.NODE_ENV === 'production' ? {} : { error: (err as Error).message }),
    });
  }
});

// GET /api/properties?q=&minPrice=&maxPrice=&propertyType=
app.get('/api/properties', async (req: Request, res: Response) => {
  const rawQ = req.query.q;
  if (rawQ !== undefined && typeof rawQ !== 'string') {
    return res.status(400).json({ error: 'q must be a single string' });
  }
  const q = (rawQ ?? '').trim();
  if (q.length > MAX_Q_LENGTH) {
    return res.status(400).json({ error: `q must be at most ${MAX_Q_LENGTH} characters` });
  }
  const minPrice = parsePrice(req.query.minPrice);
  const maxPrice = parsePrice(req.query.maxPrice);
  if (Number.isNaN(minPrice)) return res.status(400).json({ error: 'Invalid minPrice parameter.' });
  if (Number.isNaN(maxPrice)) return res.status(400).json({ error: 'Invalid maxPrice parameter.' });
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    return res.status(400).json({ error: 'minPrice must be less than or equal to maxPrice.' });
  }

  // Allowlist (case-insensitive); anything else is rejected before touching PostgreSQL.
  const rawType = req.query.propertyType;
  if (rawType !== undefined && typeof rawType !== 'string') {
    return res.status(400).json({ error: 'Invalid propertyType parameter.' });
  }
  const propertyType = (rawType ?? '').toLowerCase();
  if (propertyType && propertyType !== 'all' && !PROPERTY_TYPES.includes(propertyType as PropertyType)) {
    return res.status(400).json({ error: 'Invalid propertyType parameter.' });
  }

  // Parameterized query: user input is never concatenated into SQL.
  let query = 'SELECT * FROM properties WHERE 1=1';
  const values: Array<string | number> = [];

  if (q) {
    values.push(`%${escapeLike(q)}%`);
    const p = `$${values.length}`;
    query += ` AND (title ILIKE ${p} OR street ILIKE ${p} OR city ILIKE ${p} OR zip_code ILIKE ${p})`;
  }
  if (minPrice !== null) {
    values.push(minPrice);
    query += ` AND price >= $${values.length}`;
  }
  if (maxPrice !== null) {
    values.push(maxPrice);
    query += ` AND price <= $${values.length}`;
  }
  if (propertyType && propertyType !== 'all') {
    values.push(propertyType);
    query += ` AND property_type = $${values.length}`;
  }
  query += ` ORDER BY price ASC, id ASC LIMIT ${MAX_RESULTS}`;

  try {
    const result = await pool.query<PropertyRow>(query, values);
    return res.json(result.rows.map(toProperty));
  } catch (err) {
    console.error('GET /api/properties failed:', (err as Error).message);
    return res.status(500).json({ error: 'Failed to load properties' });
  }
});

app.get('/api/sponsors', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query<SponsorRow>('SELECT * FROM sponsors LIMIT 1');
    const row = result.rows[0];
    if (!row) return res.status(404).json({ message: 'No sponsor available' });
    return res.json(toSponsor(row));
  } catch (err) {
    console.error('GET /api/sponsors failed:', (err as Error).message);
    return res.status(500).json({ error: 'Failed to load sponsor' });
  }
});

/** Constant-time comparison of the admin key (hashing first equalizes lengths). */
const adminKeyMatches = (given: unknown): boolean => {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected || typeof given !== 'string') return false;
  const h = (v: string) => createHash('sha256').update(v).digest();
  return timingSafeEqual(h(given), h(expected));
};

// POST /api/admin/trigger-sync: queue an MLS sync job. Requires the x-admin-api-key header.
app.post('/api/admin/trigger-sync', adminLimiter, async (req: Request, res: Response) => {
  if (!process.env.ADMIN_API_KEY) {
    return res.status(503).json({ error: 'Admin API is disabled (ADMIN_API_KEY not set)' });
  }
  if (!adminKeyMatches(req.get('x-admin-api-key'))) {
    return res.status(401).json({ error: 'Invalid or missing admin API key' });
  }
  try {
    // Loaded on demand so the API (and its tests) never need Redis unless syncing.
    const { syncQueue, JOB_NAME } = await import('./ingestion/syncWorker');
    const job = await syncQueue.add(JOB_NAME, { requestedAt: new Date().toISOString() });
    return res.status(202).json({ jobId: job.id, status: 'queued' });
  } catch (err) {
    console.error('trigger-sync failed:', (err as Error).message);
    return res.status(503).json({ error: 'Sync queue unavailable' });
  }
});

// Unknown routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

app.use(jsonErrorHandler);
