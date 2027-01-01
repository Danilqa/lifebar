import { formatVitalsLine } from '../machine/vitals-line';
import { formatCheckingLine, formatUsageLine } from '../usage/usage-line';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { drawHeartbeat } from './heartbeat';
import type { LiveState } from './types';

const SHOW_AGE_AFTER_MS = 5 * MINUTE_MS;
const HINT = 'Press Enter to close';

function getNumberLines({ vitals, usages }: LiveState, nowMs: number, paint: Paint) {
  return [
    ...(vitals === null ? [] : [formatVitalsLine(vitals, paint)]),
    ...usages.map(state =>
      formatUsageLine({ ...state, showAgeAfterMs: SHOW_AGE_AFTER_MS, nowMs, paint }),
    ),
  ];
}

export function getLiveLines(state: LiveState, nowMs: number, beats: number, paint: Paint) {
  return [
    ...getNumberLines(state, nowMs, paint),
    '',
    drawHeartbeat(beats, paint),
    paint('dim', HINT),
  ];
}

export function getLastLines(state: LiveState, nowMs: number, paint: Paint): string[] {
  const unfinished = state.usages.map(({ tool }) => formatCheckingLine(tool));
  return getNumberLines(state, nowMs, paint).filter(line => !unfinished.includes(line));
}
