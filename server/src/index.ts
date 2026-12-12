// server/src/index.ts
import 'dotenv/config';
import { app } from './app';
import { pool } from './db';

const port = Number(process.env.PORT) || 5000;

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Server running on port ${port}`);
});

// Clean shutdown so `docker compose down` doesn't wait for the 10s kill timeout.
const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
