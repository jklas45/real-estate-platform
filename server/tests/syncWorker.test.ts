// runSync must not touch the database when the RESO API fails.
const connect = jest.fn();
jest.mock('../src/db', () => ({ pool: { connect: (...a: unknown[]) => connect(...a) } }));
const upsertJobScheduler = jest.fn(async () => ({}));
const removeJobScheduler = jest.fn(async () => true);
jest.mock('bullmq', () => ({
  Queue: jest.fn(() => ({ close: jest.fn(), upsertJobScheduler: (...a: unknown[]) => upsertJobScheduler(...(a as [])), removeJobScheduler: (...a: unknown[]) => removeJobScheduler(...(a as [])) })),
  Worker: jest.fn(),
}));

import { runSync, scheduleRecurringSync, syncQueue } from '../src/ingestion/syncWorker';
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

describe('recurring sync schedule', () => {
  afterEach(() => {
    delete process.env.SYNC_INTERVAL_MINUTES;
    upsertJobScheduler.mockClear();
    removeJobScheduler.mockClear();
  });

  it('schedules a sync every 15 minutes by default', async () => {
    await expect(scheduleRecurringSync()).resolves.toBe(15);
    expect(upsertJobScheduler).toHaveBeenCalledWith(
      'mls-sync-schedule',
      { every: 900000 },
      { name: 'mls-sync', data: { trigger: 'schedule' } },
    );
  });

  it('honors SYNC_INTERVAL_MINUTES', async () => {
    process.env.SYNC_INTERVAL_MINUTES = '60';
    await scheduleRecurringSync();
    expect(upsertJobScheduler).toHaveBeenCalledWith('mls-sync-schedule', { every: 3600000 }, expect.anything());
  });

  it('removes the schedule when set to 0', async () => {
    process.env.SYNC_INTERVAL_MINUTES = '0';
    await expect(scheduleRecurringSync()).resolves.toBe(0);
    expect(removeJobScheduler).toHaveBeenCalledWith('mls-sync-schedule');
    expect(upsertJobScheduler).not.toHaveBeenCalled();
  });
});
