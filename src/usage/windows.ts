import { DAY_MS, HOUR_MS, MINUTE_MS } from '../utils/date-time';
import type { UsageWindow } from './types';

export function checkHasReset({ resetsAtMs }: Pick<UsageWindow, 'resetsAtMs'>, nowMs: number) {
  return resetsAtMs !== null && resetsAtMs <= nowMs;
}

export function getWindowLabel({ lengthMs }: Pick<UsageWindow, 'lengthMs'>): string {
  if (lengthMs === 7 * DAY_MS) return 'weekly';
  if (lengthMs % DAY_MS === 0) return `${lengthMs / DAY_MS}-day`;
  if (lengthMs % HOUR_MS === 0) return `${lengthMs / HOUR_MS}-hour`;
  return `${lengthMs / MINUTE_MS}-minute`;
}
