import { getLoadColour } from '../utils/colour';
import type { Paint } from '../utils/colour';
import { formatAge } from '../utils/date-time';
import { checkIsOld } from './freshness';
import type { Usage } from './types';
import { checkHasReset, getWindowLabel } from './windows';

interface UsageLineOptions {
  tool: string;
  usage: Usage | null;
  showAgeAfterMs: number;
  isChecking?: boolean;
  nowMs: number;
  paint: Paint;
}

export const formatCheckingLine = (tool: string) => `${tool}: checking…`;

export function formatUsageLine({
  tool,
  usage,
  showAgeAfterMs,
  isChecking = false,
  nowMs,
  paint,
}: UsageLineOptions): string {
  const parts = (usage?.windows ?? [])
    .filter(window => !checkHasReset(window, nowMs))
    .toSorted((a, b) => b.lengthMs - a.lengthMs)
    .map(window => {
      const percent = Math.round(window.usedPercent);
      return `${getWindowLabel(window)} ${paint(getLoadColour(percent), `${percent}%`)} used`;
    });
  if (usage === null || parts.length === 0) {
    return isChecking ? formatCheckingLine(tool) : `${tool}: usage unavailable`;
  }
  const isOld = checkIsOld(usage, nowMs, showAgeAfterMs);
  const age = isOld ? ` (${formatAge(nowMs - usage.fetchedAtMs)})` : '';
  return `${tool}: ${parts.join(', ')}${age}`;
}
