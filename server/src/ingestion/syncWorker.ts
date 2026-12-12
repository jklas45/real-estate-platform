// server/src/ingestion/syncWorker.ts
// MLS sync: a BullMQ queue + worker that pulls listings from a RESO Web API into
// PostgreSQL. Failed jobs retry with exponential backoff and are kept for inspection.
import { Queue, Worker, type Job } from 'bullmq';
import { pool } from '../db';
import { fetchResoProperties, mapResoProperty } from './reso';
import { upsertProperties } from './upsert';

export const QUEUE_NAME = 'mls-sync-queue';
export const JOB_NAME = 'mls-sync';

const redisUrl = new URL(process.env.REDIS_URL ?? 'redis://localhost:6379');
const connection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port) || 6379,
  password: redisUrl.password || undefined,
  maxRetriesPerRequest: null, // required by BullMQ workers
};

export const syncQueue = new Queue(QUEUE_NAME, {
  connection,
  defaultJobOptions: {
    attempts: 3, // 3 attempts in total: the first try plus 2 retries
    backoff: {
      type: 'exponential',
      delay: 2000, // retry after 2s, then 4s (delay * 2^(retry-1)); a 4th attempt would wait 8s
    },
    removeOnComplete: 50,
    removeOnFail: false, // Keep failed jobs in Redis so engineers can inspect them
  },
});

const log = (msg: string) => console.log(`[mls-sync] ${new Date().toISOString()} ${msg}`);

export interface SyncResult {
  received: number;
  upserted: number;
  skipped: number;
}

export async function runSync(job?: Pick<Job, 'id' | 'attemptsMade' | 'opts'>): Promise<SyncResult> {
  const base = process.env.RESO_API_BASE_URL;
  if (!base) throw new Error('RESO_API_BASE_URL is not set');
  const attempt = (job?.attemptsMade ?? 0) + 1;
  log(`job ${job?.id ?? '-'} attempt ${attempt}/${job?.opts.attempts ?? 1}: fetching ${base}/Property`);
  // Fetch and validate everything BEFORE touching the database.
  const records = await fetchResoProperties(base, { token: process.env.RESO_API_TOKEN });
  const rows = records.map(mapResoProperty).filter((r) => r !== null);
  const upserted = await upsertProperties(pool, rows);
  return { received: records.length, upserted, skipped: records.length - rows.length };
}

export const SCHEDULER_ID = 'mls-sync-schedule';

/** Minutes between automatic syncs (default 15). 0 or a negative value disables the schedule. */
export const syncIntervalMinutes = (): number => {
  const raw = process.env.SYNC_INTERVAL_MINUTES;
  const n = raw === undefined || raw === '' ? 15 : Number(raw);
  return Number.isFinite(n) ? n : 15;
};

/** Creates or updates the repeating sync (idempotent across restarts), or removes it when disabled. */
export async function scheduleRecurringSync(): Promise<number> {
  const minutes = syncIntervalMinutes();
  if (minutes <= 0) {
    await syncQueue.removeJobScheduler(SCHEDULER_ID);
    log('recurring sync disabled (SYNC_INTERVAL_MINUTES <= 0)');
    return 0;
  }
  await syncQueue.upsertJobScheduler(
    SCHEDULER_ID,
    { every: minutes * 60_000 },
    { name: JOB_NAME, data: { trigger: 'schedule' } },
  );
  log(`recurring sync scheduled every ${minutes} min`);
  return minutes;
}

let worker: Worker | null = null;

export function startSyncWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(QUEUE_NAME, (job) => runSync(job), { connection, concurrency: 1 });

  worker.on('completed', (job, result: SyncResult) => {
    log(`job ${job.id} completed: ${result.upserted} listings upserted, ${result.skipped} skipped`);
  });
  worker.on('failed', (job, err) => {
    if (!job) return log(`job failed: ${err.message}`);
    const max = job.opts.attempts ?? 1;
    if (job.attemptsMade < max) {
      const base = typeof job.opts.backoff === 'object' ? (job.opts.backoff.delay ?? 0) : 0;
      const wait = base * 2 ** (job.attemptsMade - 1);
      log(`job ${job.id} attempt ${job.attemptsMade}/${max} failed: ${err.message}. Retrying in ${wait / 1000}s`);
    } else {
      log(`job ${job.id} attempt ${job.attemptsMade}/${max} failed: ${err.message}. ` +
        `No retries left: moved to the failed queue (kept for inspection). Existing listings were not modified.`);
    }
  });
  worker.on('error', (err) => log(`worker error: ${err.message}`));
  log(`worker started (queue "${QUEUE_NAME}", Redis ${connection.host}:${connection.port})`);
  scheduleRecurringSync().catch((err: Error) => log(`could not schedule recurring sync: ${err.message}`));
  return worker;
}

export async function stopSyncWorker(): Promise<void> {
  await worker?.close();
  await syncQueue.close();
}
