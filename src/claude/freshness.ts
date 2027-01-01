import { checkHasReset } from '../usage/windows';
import { MINUTE_MS } from '../utils/date-time';
import type { SavedUsage } from './types';

export function checkIsOld({ fetchedAtMs }: Pick<SavedUsage, 'fetchedAtMs'>, nowMs: number) {
  const ageMs = nowMs - fetchedAtMs;
  return ageMs < 0 || ageMs > MINUTE_MS;
}

export function checkNeedsRefresh(saved: SavedUsage | null, nowMs: number): boolean {
  if (saved === null) return true;
  return checkIsOld(saved, nowMs) || saved.windows.some(window => checkHasReset(window, nowMs));
}
