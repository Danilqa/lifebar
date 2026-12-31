import { MINUTE_MS } from '../utils/date-time';
import type { Usage, UsageWindow } from './types';

export function checkIsOld({ fetchedAtMs }: Pick<Usage, 'fetchedAtMs'>, nowMs: number): boolean {
  return nowMs - fetchedAtMs > MINUTE_MS;
}

export function checkHasReset({ resetsAtMs }: Pick<UsageWindow, 'resetsAtMs'>, nowMs: number) {
  return resetsAtMs !== null && resetsAtMs <= nowMs;
}

export function checkNeedsRefresh(usage: Usage | null, nowMs: number): boolean {
  if (usage === null) return true;
  const isFromFuture = usage.fetchedAtMs > nowMs;
  const hasResetWindow = [usage.weekly, usage.fiveHour].some(
    window => window !== null && checkHasReset(window, nowMs),
  );
  return isFromFuture || hasResetWindow || checkIsOld(usage, nowMs);
}
