import { MINUTE_MS } from '../utils/date-time';
import type { Usage, UsageWindow } from './types';

export function checkIsOld({ fetchedAtMs }: Pick<Usage, 'fetchedAtMs'>, nowMs: number): boolean {
  const ageMs = nowMs - fetchedAtMs;
  return ageMs < 0 || ageMs > MINUTE_MS;
}

export function checkHasReset({ resetsAtMs }: Pick<UsageWindow, 'resetsAtMs'>, nowMs: number) {
  return resetsAtMs !== null && resetsAtMs <= nowMs;
}

export function checkNeedsRefresh(usage: Usage | null, nowMs: number): boolean {
  if (usage === null) return true;
  const hasResetWindow = [usage.weekly, usage.fiveHour].some(
    window => window !== null && checkHasReset(window, nowMs),
  );
  return hasResetWindow || checkIsOld(usage, nowMs);
}
