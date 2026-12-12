import request from 'supertest';

// Rate limits get their own suite (security.test.ts); keep them out of the way here.
process.env.RATE_LIMIT_PUBLIC_MAX = '10000';
process.env.RATE_LIMIT_STRICT_MAX = '10000';

// Mock the pg pool so these tests need no database (CI integration covers the real DB).
const query = jest.fn();
jest.mock('../src/db', () => ({ pool: { query: (...args: unknown[]) => query(...args) } }));

const add = jest.fn();
jest.mock('../src/ingestion/syncWorker', () => ({ syncQueue: { add: (...a: unknown[]) => add(...a) }, JOB_NAME: 'mls-sync' }));

import { app } from '../src/app';

const row = {
  id: 'prop-1',
  title: 'Test Home',
  street: '1 Main St',
  city: 'Pasadena',
  state: 'CA',
  zip_code: '91104',
  price: 500000,
  bedrooms: 2,
  bathrooms: '1.5',
  square_feet: 1000,
  image_url: 'https://example.com/a.jpg',
  image_alt: 'A home',
  property_type: 'condo',
};

beforeEach(() => {
  query.mockReset();
  add.mockReset();
});

describe('GET /health', () => {
  it('reports healthy when the database answers', async () => {
    query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'healthy', database: 'connected' });
  });

  it('returns 503 when the database is down', async () => {
    query.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('unhealthy');
  });

  it('hides driver error details in production', async () => {
    process.env.NODE_ENV = 'production';
    query.mockRejectedValueOnce(new Error('connect ECONNREFUSED 10.0.0.5:5432 user prod_re_admin'));
    const res = await request(app).get('/health');
    process.env.NODE_ENV = 'test';
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toMatch(/10\.0\.0\.5|prod_re_admin/);
  });
});

describe('GET /api/properties', () => {
  it('maps rows to the shared Property contract', async () => {
    query.mockResolvedValueOnce({ rows: [row] });
    const res = await request(app).get('/api/properties');
    expect(res.status).toBe(200);
    expect(res.body[0]).toEqual({
      id: 'prop-1',
      title: 'Test Home',
      price: 500000,
      bedrooms: 2,
      bathrooms: 1.5,
      squareFeet: 1000,
      imageUrl: 'https://example.com/a.jpg',
      imageAlt: 'A home',
      propertyType: 'condo',
      address: { street: '1 Main St', city: 'Pasadena', state: 'CA', zipCode: '91104' },
    });
  });

  it('builds a parameterized query from all filters', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/api/properties').query({
      q: 'pasa',
      minPrice: '100',
      maxPrice: '900',
      propertyType: 'condo',
    });
    const [sql, values] = query.mock.calls[0];
    expect(sql).toContain('ILIKE $1');
    expect(sql).toContain('price >= $2');
    expect(sql).toContain('price <= $3');
    expect(sql).toContain('property_type = $4');
    expect(values).toEqual(['%pasa%', 100, 900, 'condo']);
  });

  it('accepts propertyType case-insensitively and caps results at 50 rows', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/api/properties?propertyType=Condo');
    const [sql, values] = query.mock.calls[0];
    expect(values).toEqual(['condo']);
    expect(sql).toMatch(/LIMIT 50$/);
  });

  it('treats propertyType=all as no type filter', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/api/properties?propertyType=all');
    expect(query.mock.calls[0][0]).not.toContain('property_type =');
  });

  it('escapes LIKE wildcards and never concatenates input into SQL', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    await request(app).get('/api/properties').query({ q: "100%_x' OR 1=1--" });
    const [sql, values] = query.mock.calls[0];
    expect(sql).not.toContain('OR 1=1');
    expect(values[0]).toBe("%100\\%\\_x' OR 1=1--%");
  });

  it.each([
    ['minPrice=abc', /^Invalid minPrice parameter\.$/],
    ['minPrice=-500', /^Invalid minPrice parameter\.$/],
    ['maxPrice=-5', /^Invalid maxPrice parameter\.$/],
    ['minPrice=1.5', /^Invalid minPrice parameter\.$/],
    ['minPrice=1e5', /^Invalid minPrice parameter\.$/],
    ['minPrice=100000001', /^Invalid minPrice parameter\.$/],
    ['minPrice=1&minPrice=2', /^Invalid minPrice parameter\.$/],
    ['minPrice=900&maxPrice=100', /less than or equal/],
    ['propertyType=castle', /^Invalid propertyType parameter\.$/],
    ['propertyType=condo&propertyType=all', /^Invalid propertyType parameter\.$/],
    ['q=a&q=b', /single string/],
    [`q=${'x'.repeat(101)}`, /at most 100/],
  ])('rejects %s with 400', async (qs, msg) => {
    const res = await request(app).get(`/api/properties?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(msg);
    expect(query).not.toHaveBeenCalled();
  });

  it('hides database error details from clients', async () => {
    query.mockRejectedValueOnce(new Error('relation "properties" does not exist'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/api/properties');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('relation');
  });
});

describe('GET /api/sponsors', () => {
  it('returns 404 when there are no sponsors', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/api/sponsors');
    expect(res.status).toBe(404);
  });

  it('maps the sponsor row', async () => {
    query.mockResolvedValueOnce({
      rows: [{ id: 's', business_name: 'B', headline: 'H', cta_text: 'C', target_url: 'u', logo_url: 'l', logo_alt: 'a' }],
    });
    const res = await request(app).get('/api/sponsors');
    expect(res.body).toEqual({ id: 's', businessName: 'B', headline: 'H', ctaText: 'C', targetUrl: 'u', logoUrl: 'l', logoAlt: 'a' });
  });
});

it('returns JSON 404 for unknown routes', async () => {
  const res = await request(app).get('/nope');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: 'Not found' });
});

describe('POST /api/admin/trigger-sync', () => {
  const KEY = 'test-admin-key-123';
  afterEach(() => {
    delete process.env.ADMIN_API_KEY;
  });

  it('is disabled when ADMIN_API_KEY is not configured', async () => {
    const res = await request(app).post('/api/admin/trigger-sync').set('x-admin-api-key', 'anything');
    expect(res.status).toBe(503);
    expect(add).not.toHaveBeenCalled();
  });

  it.each([[undefined], ['wrong-key'], [`${KEY}x`]])('rejects key %p with 401', async (key) => {
    process.env.ADMIN_API_KEY = KEY;
    const req = request(app).post('/api/admin/trigger-sync');
    const res = await (key ? req.set('x-admin-api-key', key) : req);
    expect(res.status).toBe(401);
    expect(add).not.toHaveBeenCalled();
  });

  it('queues a sync job with the right key', async () => {
    process.env.ADMIN_API_KEY = KEY;
    add.mockResolvedValueOnce({ id: '7' });
    const res = await request(app).post('/api/admin/trigger-sync').set('x-admin-api-key', KEY);
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ jobId: '7', status: 'queued' });
    expect(add).toHaveBeenCalledWith('mls-sync', expect.objectContaining({ requestedAt: expect.any(String) }));
  });

  it('returns 503 when Redis is unavailable', async () => {
    process.env.ADMIN_API_KEY = KEY;
    add.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).post('/api/admin/trigger-sync').set('x-admin-api-key', KEY);
    expect(res.status).toBe(503);
  });
});
