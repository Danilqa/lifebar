import type { UsageWindow } from '../usage/types';
import { DAY_MS, HOUR_MS } from '../utils/date-time';
import { checkIsRecord } from '../utils/json';
import type { SavedUsage } from './types';

function parseWindow(value: unknown, lengthMs: number): UsageWindow[] {
  if (!checkIsRecord(value)) return [];
  const { utilization, resets_at: resetsAt } = value;
  if (typeof utilization !== 'number' || utilization < 0) return [];
  if (resetsAt === null || resetsAt === undefined) {
    return [{ lengthMs, usedPercent: utilization, resetsAtMs: null }];
  }
  const resetsAtMs = typeof resetsAt === 'string' ? Date.parse(resetsAt) : NaN;
  return Number.isNaN(resetsAtMs) ? [] : [{ lengthMs, usedPercent: utilization, resetsAtMs }];
}

export function parseSavedUsage(state: unknown): SavedUsage | null {
  const cached = checkIsRecord(state) ? state['cachedUsageUtilization'] : null;
  if (!checkIsRecord(cached)) return null;
  const { fetchedAtMs, utilization } = cached;
  if (typeof fetchedAtMs !== 'number') return null;
  const windows = checkIsRecord(utilization) ? utilization : {};
  return {
    fetchedAtMs,
    windows: [
      ...parseWindow(windows['seven_day'], 7 * DAY_MS),
      ...parseWindow(windows['five_hour'], 5 * HOUR_MS),
    ],
  };
}
