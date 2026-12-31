import { checkIsRecord } from '../utils/json';
import type { Usage, UsageWindow } from './types';

function parseWindow(value: unknown): UsageWindow | null {
  if (!checkIsRecord(value)) return null;
  const { utilization, resets_at: resetsAt } = value;
  if (typeof utilization !== 'number' || utilization < 0) return null;
  if (resetsAt === null || resetsAt === undefined) {
    return { usedPercent: utilization, resetsAtMs: null };
  }
  const resetsAtMs = typeof resetsAt === 'string' ? Date.parse(resetsAt) : NaN;
  return Number.isNaN(resetsAtMs) ? null : { usedPercent: utilization, resetsAtMs };
}

export function parseUsage(state: unknown): Usage | null {
  const cached = checkIsRecord(state) ? state['cachedUsageUtilization'] : null;
  if (!checkIsRecord(cached)) return null;
  const { fetchedAtMs, utilization } = cached;
  if (typeof fetchedAtMs !== 'number') return null;
  const windows = checkIsRecord(utilization) ? utilization : {};
  return {
    fetchedAtMs,
    weekly: parseWindow(windows['seven_day']),
    fiveHour: parseWindow(windows['five_hour']),
  };
}
