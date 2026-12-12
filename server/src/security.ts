// server/src/security.ts
// HTTP hardening: security headers, strict CORS, body limits and tiered rate limits.
import type { ErrorRequestHandler, Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

const intFromEnv = (name: string, fallback: number): number => {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

/** Origins allowed to call the API from a browser. FRONTEND_URL may list several, comma-separated. */
export const allowedOrigins = (): string[] =>
  (process.env.FRONTEND_URL ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

export function applySecurityMiddleware(app: Express): void {
  // Behind nginx, req.ip must come from X-Forwarded-For or every visitor would share
  // one rate-limit bucket (nginx's IP). TRUST_PROXY=1 trusts exactly one proxy hop.
  const trustProxy = intFromEnv('TRUST_PROXY', 0);
  if (trustProxy > 0) app.set('trust proxy', trustProxy);

  // 1. Protective headers (nosniff, frame-ancestors/X-Frame-Options, HSTS, CSP, ...).
  // helmet also removes X-Powered-By; disabling it explicitly keeps that guarantee.
  app.disable('x-powered-by');
  app.use(helmet());

  // 2. CORS: exact-match allowlist, no wildcards. A disallowed origin simply gets no
  // Access-Control-Allow-Origin header (the browser then blocks the response); we
  // don't turn it into a 500 error. Requests without an Origin (curl, server-to-server,
  // same-origin GETs) are unaffected by CORS.
  const origins = allowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => callback(null, !origin || origins.includes(origin)),
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
}

/** 3. Small request bodies only (memory-exhaustion protection). No route needs more. */
export const jsonBodyLimit = '10kb';

// Public browsing: 100 requests per 15 minutes per IP (override with RATE_LIMIT_PUBLIC_MAX).
export const publicApiLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: intFromEnv('RATE_LIMIT_PUBLIC_MAX', 100),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests from this IP. Please try again in 15 minutes.' },
  });

// Sensitive actions (admin sync trigger): 5 requests per hour per IP.
export const strictActionLimiter = () =>
  rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: intFromEnv('RATE_LIMIT_STRICT_MAX', 5),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded for this action. Try again in 1 hour.' },
  });

/** JSON errors for bad or oversized bodies instead of Express's default HTML page. */
export const jsonErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const e = err as { type?: string; status?: number };
  if (e.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (e.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
  console.error('Unhandled error:', (err as Error).message);
  return res.status(500).json({ error: 'Internal server error' });
};

const WEAK_DEFAULTS = ['postgres_secure_pass', 'dev-only-admin-key-change-me'];

/** Warns loudly when production runs with the development credentials from .env.example. */
export function warnOnWeakProductionSecrets(): string[] {
  if (process.env.NODE_ENV !== 'production') return [];
  const problems: string[] = [];
  if (WEAK_DEFAULTS.some((d) => (process.env.DATABASE_URL ?? '').includes(d))) {
    problems.push('DATABASE_URL uses the development password from .env.example');
  }
  const key = process.env.ADMIN_API_KEY ?? '';
  if (key && (WEAK_DEFAULTS.includes(key) || key.length < 32)) {
    problems.push('ADMIN_API_KEY is a development default or shorter than 32 characters');
  }
  for (const p of problems) {
    console.warn(`SECURITY WARNING: ${p}. Run ./scripts/generate-prod-env.sh to create strong secrets.`);
  }
  return problems;
}
