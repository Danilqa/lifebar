import type { UsageWindow } from '../usage/types';
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../utils/date-time';
import type { SavedUsage } from './types';

export const NOW_MS = Date.parse('2026-12-31T22:00:00Z');

export function makeWeekly(window: Partial<UsageWindow> = {}): UsageWindow {
  const resetsAtMs = NOW_MS + 3 * DAY_MS;
  return { lengthMs: 7 * DAY_MS, usedPercent: 86, resetsAtMs, ...window };
}

export function makeFiveHour(window: Partial<UsageWindow> = {}): UsageWindow {
  const resetsAtMs = NOW_MS + 2 * HOUR_MS;
  return { lengthMs: 5 * HOUR_MS, usedPercent: 77, resetsAtMs, ...window };
}

export function makeSavedUsage(saved: Partial<SavedUsage> = {}): SavedUsage {
  return { fetchedAtMs: NOW_MS - 1000, windows: [makeWeekly(), makeFiveHour()], ...saved };
}

export function makeState(fetchedAtMs: number, weekly = 86, fiveHour = 77): string {
  const resetsAt = new Date(Date.now() + 100 * MINUTE_MS).toISOString();
  return JSON.stringify({
    cachedUsageUtilization: {
      fetchedAtMs,
      utilization: {
        five_hour: { utilization: fiveHour, resets_at: resetsAt },
        seven_day: { utilization: weekly, resets_at: resetsAt },
      },
    },
  });
}
