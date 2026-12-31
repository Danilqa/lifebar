import { getLoadColour } from '../utils/colour';
import type { Paint } from '../utils/colour';
import { formatAge } from '../utils/date-time';
import { checkHasReset, checkIsOld } from './freshness';
import type { Usage, UsageWindow } from './types';

export function formatUsageLine(usage: Usage | null, nowMs: number, paint: Paint): string {
  const formatWindow = (label: string, window: UsageWindow | null) => {
    if (window === null || checkHasReset(window, nowMs)) return [];
    const percent = Math.round(window.usedPercent);
    return [`${label} ${paint(getLoadColour(percent), `${percent}%`)} used`];
  };
  const windows =
    usage === null
      ? []
      : [...formatWindow('weekly', usage.weekly), ...formatWindow('5-hour', usage.fiveHour)];
  if (usage === null || windows.length === 0) return 'Claude: usage unavailable';
  const age = checkIsOld(usage, nowMs) ? ` (${formatAge(nowMs - usage.fetchedAtMs)})` : '';
  return `Claude: ${windows.join(', ')}${age}`;
}
