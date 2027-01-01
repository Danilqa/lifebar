import { formatUsageLine } from '../usage/usage-line';
import type { Paint } from '../utils/colour';
import { formatAge } from '../utils/date-time';
import { checkIsOld } from './freshness';
import type { SavedUsage } from './types';

export function formatClaudeLine(saved: SavedUsage | null, nowMs: number, paint: Paint): string {
  const isOld = saved !== null && checkIsOld(saved, nowMs);
  return formatUsageLine({
    tool: 'Claude',
    windows: saved?.windows ?? [],
    age: isOld ? formatAge(nowMs - saved.fetchedAtMs) : null,
    nowMs,
    paint,
  });
}
