import { getLoadColour } from '../utils/colour';
import type { Paint } from '../utils/colour';
import type { UsageWindow } from './types';
import { checkHasReset, getWindowLabel } from './windows';

interface UsageLineOptions {
  tool: string;
  windows: UsageWindow[];
  age?: string | null;
  nowMs: number;
  paint: Paint;
}

export function formatUsageLine({ tool, windows, age = null, nowMs, paint }: UsageLineOptions) {
  const parts = windows
    .filter(window => !checkHasReset(window, nowMs))
    .toSorted((a, b) => b.lengthMs - a.lengthMs)
    .map(window => {
      const percent = Math.round(window.usedPercent);
      return `${getWindowLabel(window)} ${paint(getLoadColour(percent), `${percent}%`)} used`;
    });
  if (parts.length === 0) return `${tool}: usage unavailable`;
  return `${tool}: ${parts.join(', ')}${age === null ? '' : ` (${age})`}`;
}
