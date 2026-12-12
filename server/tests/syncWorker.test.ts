// runSync must not touch the database when the RESO API fails.
const connect = jest.fn();
jest.mock('../src/db', () => ({ pool: { connect: (...a: unknown[]) => connect(...a) } }));
jest.mock('bullmq', () => ({ Queue: jest.fn(() => ({ close: jest.fn() })), Worker: jest.fn() }));

import { runSync, syncQueue } from '../src/ingestion/syncWorker';
import { Queue } from 'bullmq';

beforeEach(() => {
  process.env.RESO_API_BASE_URL = 'https://mls.example/reso';
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('configures 3 attempts, exponential backoff from 2s, and keeps failed jobs', () => {
  expect(syncQueue).toBeDefined();
  const [name, opts] = (Queue as unknown as jest.Mock).mock.calls[0];
  expect(name).toBe('mls-sync-queue');
  expect(opts.defaultJobOptions).toEqual({
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 50,
    removeOnFail: false,
  });
});

it('throws on a RESO 500 without opening a database connection', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
  await expect(runSync()).rejects.toThrow('HTTP 500');
  expect(connect).not.toHaveBeenCalled();
});
