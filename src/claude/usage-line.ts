import { getLoadColour } from '../utils/colour';
import type { Paint } from '../utils/colour';
import { formatAge } from '../utils/date-time';
import { checkHasReset, checkIsOld } from './freshness';
import type { Usage, UsageWindow } from './types';

const UNAVAILABLE = 'Claude: usage unavailable';

export function formatUsageLine(usage: Usage | null, nowMs: number, paint: Paint): string {
  if (usage === null) return UNAVAILABLE;
  const formatWindow = (label: string, window: UsageWindow | null) => {
    if (window === null || checkHasReset(window, nowMs)) return [];
    const percent = Math.round(window.usedPercent);
    return [`${label} ${paint(getLoadColour(percent), `${percent}%`)} used`];
  };
  const windows = [
    ...formatWindow('weekly', usage.weekly),
    ...formatWindow('5-hour', usage.fiveHour),
  ];
  if (windows.length === 0) return UNAVAILABLE;
  const age = checkIsOld(usage, nowMs) ? ` (${formatAge(nowMs - usage.fetchedAtMs)})` : '';
  return `Claude: ${windows.join(', ')}${age}`;
}
