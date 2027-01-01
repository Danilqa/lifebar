import { MINUTE_MS } from '../utils/date-time';
import type { Usage } from './types';

// Claude Code does not save new numbers while the saved ones are under a minute old: a shorter time would wait for nothing.
export const FRESH_MS = MINUTE_MS;

export function checkIsOld(usage: Usage | null, nowMs: number, maxAgeMs: number): boolean {
  if (usage === null) return true;
  const ageMs = nowMs - usage.fetchedAtMs;
  return ageMs < 0 || ageMs > maxAgeMs;
}
