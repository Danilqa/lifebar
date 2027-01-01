import { checkIsOld, FRESH_MS } from '../usage/freshness';
import type { RefreshOptions, Usage, UsageSource } from '../usage/types';
import { MINUTE_MS } from '../utils/date-time';
import type { Clock } from '../utils/clock';
import type { UsageState } from './types';

const LOOK_EVERY_MS = 3000;
const REFRESH_EVERY_MS = 2 * MINUTE_MS;
const LONGEST_WAIT_MS = 10 * MINUTE_MS;
const GIVE_UP_MS = 60_000;

interface TrackUsageOptions {
  source: UsageSource;
  clock: Clock;
  signal: AbortSignal;
  report: (state: UsageState) => void;
}

export function getWaitMs(failures: number): number {
  return Math.min(LONGEST_WAIT_MS, REFRESH_EVERY_MS * 2 ** failures);
}

export async function trackUsage({ source, clock, signal, report }: TrackUsageOptions) {
  let usage: Usage | null = null;
  let failures = 0;
  let triedAtMs = -Infinity;
  const tell = () => {
    const isChecking = failures === 0 && usage?.windows.length !== 0;
    report({ tool: source.tool, usage, isChecking });
  };
  while (!signal.aborted) {
    usage = (await source.readSaved()) ?? usage;
    tell();
    const sinceTriedMs = clock.now() - triedAtMs;
    const isWaiting = sinceTriedMs >= 0 && sinceTriedMs < getWaitMs(failures);
    if (!isWaiting && checkIsOld(usage, clock.now(), REFRESH_EVERY_MS)) {
      const options: RefreshOptions = { saved: usage, signal, giveUpMs: GIVE_UP_MS };
      const fresh = await source.refresh(options).catch(() => null);
      usage = fresh ?? usage;
      failures = checkIsOld(fresh, clock.now(), FRESH_MS) ? failures + 1 : 0;
      triedAtMs = clock.now();
      tell();
    }
    await clock.sleep(LOOK_EVERY_MS, signal);
  }
}
