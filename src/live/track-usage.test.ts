import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeUsage, NOW_MS } from '../usage/mocks';
import type { RefreshOptions, Usage, UsageSource } from '../usage/types';
import { MINUTE_MS } from '../utils/date-time';
import { getWaitMs, trackUsage } from './track-usage';
import type { UsageState } from './types';

interface Run {
  forMs: number;
  readSaved?: (nowMs: number) => Usage | null;
  refresh?: (nowMs: number) => Usage | null;
  refreshTakesMs?: number;
  toClock?: (nowMs: number) => number;
}

async function run({
  forMs,
  readSaved,
  refresh,
  refreshTakesMs = 0,
  toClock = nowMs => nowMs,
}: Run) {
  let nowMs = NOW_MS;
  const controller = new AbortController();
  const refreshes: number[] = [];
  const reports: UsageState[] = [];
  const options: RefreshOptions[] = [];
  const pass = (ms: number) => {
    nowMs += ms;
    if (nowMs >= NOW_MS + forMs) controller.abort();
    return Promise.resolve();
  };
  const source: UsageSource = {
    tool: 'Claude',
    readSaved: () => Promise.resolve(readSaved?.(nowMs) ?? null),
    refresh: async given => {
      options.push(given);
      refreshes.push(nowMs - NOW_MS);
      await pass(refreshTakesMs);
      if (refresh === undefined) throw new Error('no numbers');
      return refresh(toClock(nowMs));
    },
  };
  await trackUsage({
    source,
    clock: { now: () => toClock(nowMs), sleep: pass },
    signal: controller.signal,
    report: state => reports.push(state),
  });
  return { refreshes, reports, options };
}

const inMinutes = (refreshes: number[]) => refreshes.map(ms => Math.floor(ms / MINUTE_MS));

test('the numbers are refreshed every 2 minutes, with a limit of 60 seconds', async () => {
  const { refreshes, options } = await run({
    forMs: 9 * MINUTE_MS,
    refresh: fetchedAtMs => makeUsage({ fetchedAtMs }),
  });
  assert.deepEqual(inMinutes(refreshes), [0, 2, 4, 6, 8]);
  assert.equal(options[0]?.giveUpMs, MINUTE_MS);
  assert.equal(options[0].saved, null);
});

test('after failures the next refresh waits longer, up to 10 minutes', async () => {
  assert.deepEqual(
    [0, 1, 2, 3, 50].map(getWaitMs),
    [2, 4, 8, 10, 10].map(n => n * MINUTE_MS),
  );
  const { refreshes, reports } = await run({ forMs: 34 * MINUTE_MS });
  assert.deepEqual(inMinutes(refreshes), [0, 4, 12, 22, 32]);
  assert.deepEqual(reports[0], { tool: 'Claude', usage: null, isChecking: true });
  assert.ok(reports.slice(1).every(({ isChecking }) => !isChecking));
});

test('one that lands after failures brings the usual pace back', async () => {
  const { refreshes, reports } = await run({
    forMs: 9 * MINUTE_MS,
    refresh: nowMs => (nowMs < NOW_MS + 4 * MINUTE_MS ? null : makeUsage({ fetchedAtMs: nowMs })),
  });
  assert.deepEqual(inMinutes(refreshes), [0, 4, 6, 8]);
  assert.equal(reports.at(-1)?.isChecking, true);
});

test('new numbers without a window are an answer, not something still on its way', async () => {
  const { reports } = await run({
    forMs: MINUTE_MS,
    refresh: fetchedAtMs => makeUsage({ fetchedAtMs, windows: [] }),
  });
  assert.equal(reports[0]?.isChecking, true);
  assert.equal(reports.at(-1)?.isChecking, false);
});

test('a clock that is set back does not put the next refresh off', async () => {
  const { refreshes } = await run({
    forMs: 8 * MINUTE_MS,
    refresh: fetchedAtMs => makeUsage({ fetchedAtMs }),
    toClock: nowMs => (nowMs < NOW_MS + MINUTE_MS ? nowMs : nowMs - 60 * MINUTE_MS),
  });
  assert.deepEqual(inMinutes(refreshes), [0, 1, 3, 5, 7]);
});

test('a refresh that gives the old numbers back is a failure, and they stay', async () => {
  const old = makeUsage({ fetchedAtMs: NOW_MS - 2 * 24 * 60 * MINUTE_MS });
  const { refreshes, reports } = await run({
    forMs: 9 * MINUTE_MS,
    readSaved: () => old,
    refresh: () => old,
  });
  assert.deepEqual(inMinutes(refreshes), [0, 4]);
  assert.ok(reports.every(({ usage }) => usage === old));
});

test('numbers that Claude Code saves by itself show at once and put the refresh off', async () => {
  const savedAtMs = NOW_MS + MINUTE_MS;
  const first = makeUsage({ fetchedAtMs: NOW_MS });
  const second = makeUsage({ fetchedAtMs: savedAtMs });
  const { refreshes, reports } = await run({
    forMs: 2.9 * MINUTE_MS,
    readSaved: nowMs => (nowMs < savedAtMs ? first : second),
  });
  assert.deepEqual(refreshes, []);
  assert.equal(
    reports.findIndex(({ usage }) => usage === second),
    20,
  );
});

test('a slow refresh is never doubled', async () => {
  const { refreshes } = await run({ forMs: 8 * MINUTE_MS, refreshTakesMs: 3 * MINUTE_MS });
  assert.deepEqual(inMinutes(refreshes), [0, 7]);
});

test('a file that cannot be read for a moment does not take the numbers away', async () => {
  const usage = makeUsage({ fetchedAtMs: NOW_MS });
  const { reports } = await run({
    forMs: MINUTE_MS,
    readSaved: nowMs => (nowMs === NOW_MS ? usage : null),
  });
  assert.ok(reports.every(report => report.usage === usage));
});
