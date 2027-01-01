import { DAY_MS, HOUR_MS } from '../utils/date-time';
import type { Usage, UsageWindow } from './types';

export const NOW_MS = Date.parse('2026-12-31T22:00:00Z');

function makeWeekly(window: Partial<UsageWindow> = {}): UsageWindow {
  const resetsAtMs = NOW_MS + 3 * DAY_MS;
  return { lengthMs: 7 * DAY_MS, usedPercent: 86, resetsAtMs, ...window };
}

function makeFiveHour(window: Partial<UsageWindow> = {}): UsageWindow {
  const resetsAtMs = NOW_MS + 2 * HOUR_MS;
  return { lengthMs: 5 * HOUR_MS, usedPercent: 77, resetsAtMs, ...window };
}

export function makeUsage(usage: Partial<Usage> = {}): Usage {
  return { fetchedAtMs: NOW_MS - 1000, windows: [makeWeekly(), makeFiveHour()], ...usage };
}
