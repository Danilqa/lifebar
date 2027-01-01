import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';

const CALM_PER_MINUTE = 48;
const QUICK_PER_MINUTE = 132;
const QUICK_FROM_PERCENT = 90;
const TRACE_COLUMNS = 24;
const ONE_BEAT = '/\\________';
const TRACE = ONE_BEAT.repeat(Math.ceil(TRACE_COLUMNS / ONE_BEAT.length) + 1);
const FULL_HEART_SHARE = 0.5;

// The beats are added up, not taken from the clock: a new load would otherwise make the trace jump.
export function addBeats(beats: number, elapsedMs: number, cpuPercent: number): number {
  const share = Math.min(1, cpuPercent / QUICK_FROM_PERCENT);
  const perMinute = CALM_PER_MINUTE + share * (QUICK_PER_MINUTE - CALM_PER_MINUTE);
  return beats + (perMinute * elapsedMs) / MINUTE_MS;
}

export function drawHeartbeat(beats: number, paint: Paint): string {
  const phase = beats % 1;
  const start = ONE_BEAT.length - Math.floor(phase * ONE_BEAT.length);
  const heart = phase < FULL_HEART_SHARE ? '♥' : '♡';
  const trace = TRACE.slice(start, start + TRACE_COLUMNS);
  return `${paint('red', heart)} ${paint('dim', trace)}`;
}
