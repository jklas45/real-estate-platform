// server/src/index.ts
import 'dotenv/config';
import { app } from './app';
import { pool } from './db';
import { warnOnWeakProductionSecrets } from './security';

warnOnWeakProductionSecrets();

const port = Number(process.env.PORT) || 5000;

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});

// The MLS sync worker runs alongside the API when Redis is configured.
const worker = process.env.REDIS_URL
  ? import('./ingestion/syncWorker').then((m) => {
      m.startSyncWorker();
      return m;
    })
  : null;

// Clean shutdown so `docker compose down` doesn't wait for the 10s kill timeout.
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await worker?.then((m) => m.stopSyncWorker()).catch(() => {});
    await pool.end().catch(() => {});
    process.exit(0);
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
