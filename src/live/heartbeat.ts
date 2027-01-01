import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';

const CALM_PER_MINUTE = 48;
const QUICK_PER_MINUTE = 132;
const QUICK_FROM_PERCENT = 90;
const FULL_HEART_SHARE = 0.5;

// The beats are added up, not taken from the clock: a new load would otherwise make the heart jump.
export function addBeats(beats: number, elapsedMs: number, cpuPercent: number): number {
  const share = Math.min(1, cpuPercent / QUICK_FROM_PERCENT);
  const perMinute = CALM_PER_MINUTE + share * (QUICK_PER_MINUTE - CALM_PER_MINUTE);
  return beats + (perMinute * elapsedMs) / MINUTE_MS;
}

export function drawHeart(beats: number, paint: Paint): string {
  return paint('red', beats % 1 < FULL_HEART_SHARE ? '♥' : '♡');
}
