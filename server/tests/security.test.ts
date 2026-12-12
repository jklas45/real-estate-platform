import request from 'supertest';

const query = jest.fn(async () => ({ rows: [] }));
jest.mock('../src/db', () => ({ pool: { query: (...a: unknown[]) => query(...(a as [])) } }));
const add = jest.fn(async () => ({ id: '1' }));
jest.mock('../src/ingestion/syncWorker', () => ({ syncQueue: { add: () => add() }, JOB_NAME: 'mls-sync' }));

/** Loads a fresh app (fresh rate-limit counters) with the given environment. */
function loadApp(env: Record<string, string>) {
  Object.assign(process.env, env);
  let app!: import('express').Express;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- fresh module per test
    app = require('../src/app').app;
  });
  return app;
}

const ENV = {
  FRONTEND_URL: 'http://localhost:3000',
  RATE_LIMIT_PUBLIC_MAX: '10000',
  RATE_LIMIT_STRICT_MAX: '10000',
  ADMIN_API_KEY: 'k'.repeat(64),
};

describe('security headers (helmet)', () => {
  const app = loadApp(ENV);

  it('sets protective headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/api/properties');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['strict-transport-security']).toBeDefined();
  });
});

describe('strict CORS', () => {
  const app = loadApp({ ...ENV, FRONTEND_URL: 'http://localhost:3000, https://homes.example' });

  it.each(['http://localhost:3000', 'https://homes.example'])('allows the configured origin %s', async (origin) => {
    const res = await request(app).get('/api/properties').set('Origin', origin);
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
  });

  it('sends no Access-Control-Allow-Origin to other origins (and no wildcard)', async () => {
    const res = await request(app).get('/api/properties').set('Origin', 'https://evil-hacker-site.com');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects a preflight from another origin', async () => {
    const res = await request(app)
      .options('/api/admin/trigger-sync')
      .set('Origin', 'https://evil-hacker-site.com')
      .set('Access-Control-Request-Method', 'POST');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('allows requests with no Origin (curl, server-to-server)', async () => {
    const res = await request(app).get('/api/properties');
    expect(res.status).toBe(200);
  });
});

describe('request bodies', () => {
  const app = loadApp(ENV);

  it('rejects bodies over 10kb with a JSON 413', async () => {
    const res = await request(app)
      .post('/api/admin/trigger-sync')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ pad: 'x'.repeat(11 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Request body too large' });
  });

  it('rejects malformed JSON with a JSON 400 (no HTML stack trace)', async () => {
    const res = await request(app)
      .post('/api/admin/trigger-sync')
      .set('Content-Type', 'application/json')
      .send('{"oops":');
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/json/);
  });
});

describe('rate limits', () => {
  it('returns 429 after 100 public requests in the window (default limit)', async () => {
    const app = loadApp({ ...ENV, RATE_LIMIT_PUBLIC_MAX: '' });
    const codes: number[] = [];
    for (let i = 0; i < 105; i++) codes.push((await request(app).get('/api/properties')).status);
    expect(codes.slice(0, 100).every((c) => c === 200)).toBe(true);
    expect(codes.slice(100)).toEqual([429, 429, 429, 429, 429]);
    const res = await request(app).get('/api/sponsors');
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/Too many requests/);
    expect(res.headers['ratelimit-policy']).toBe('100;w=900');
  });

  it('does not rate-limit /health (container healthchecks)', async () => {
    const app = loadApp({ ...ENV, RATE_LIMIT_PUBLIC_MAX: '1' });
    await request(app).get('/api/properties');
    expect((await request(app).get('/api/properties')).status).toBe(429);
    expect((await request(app).get('/health')).status).toBe(200);
  });

  it('allows only 5 admin sync triggers per hour (default limit)', async () => {
    const app = loadApp({ ...ENV, RATE_LIMIT_STRICT_MAX: '' });
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      codes.push((await request(app).post('/api/admin/trigger-sync').set('x-admin-api-key', ENV.ADMIN_API_KEY)).status);
    }
    expect(codes).toEqual([202, 202, 202, 202, 202, 429, 429]);
  });

  it('counts failed admin key guesses too (slows brute force)', async () => {
    const app = loadApp({ ...ENV, RATE_LIMIT_STRICT_MAX: '' });
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await request(app).post('/api/admin/trigger-sync').set('x-admin-api-key', `guess-${i}`)).status);
    expect(codes).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('uses the client IP from X-Forwarded-For only when TRUST_PROXY is set', async () => {
    const app = loadApp({ ...ENV, RATE_LIMIT_PUBLIC_MAX: '1', TRUST_PROXY: '1' });
    const a = await request(app).get('/api/properties').set('X-Forwarded-For', '203.0.113.1');
    const b = await request(app).get('/api/properties').set('X-Forwarded-For', '203.0.113.2');
    const a2 = await request(app).get('/api/properties').set('X-Forwarded-For', '203.0.113.1');
    delete process.env.TRUST_PROXY;
    expect([a.status, b.status, a2.status]).toEqual([200, 200, 429]);
  });
});

describe('weak production secrets', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded after the mocks above
  const { warnOnWeakProductionSecrets } = require('../src/security') as typeof import('../src/security');
  afterEach(() => {
    process.env.NODE_ENV = 'test';
    jest.restoreAllMocks();
  });

  it('warns when production uses the .env.example defaults', () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    Object.assign(process.env, {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://postgres:postgres_secure_pass@db:5432/x',
      ADMIN_API_KEY: 'dev-only-admin-key-change-me',
    });
    expect(warnOnWeakProductionSecrets()).toHaveLength(2);
  });

  it('is quiet with generated secrets', () => {
    Object.assign(process.env, {
      NODE_ENV: 'production',
      DATABASE_URL: `postgres://prod_re_admin:${'ab'.repeat(16)}@db:5432/real_estate_prod`, // obviously fake
      ADMIN_API_KEY: 'a'.repeat(64),
    });
    expect(warnOnWeakProductionSecrets()).toEqual([]);
  });
});
