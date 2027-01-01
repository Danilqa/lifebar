export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

const relativeTime = new Intl.RelativeTimeFormat('en');

export function formatAge(ageMs: number): string {
  if (ageMs < 0) return 'age unknown';
  if (ageMs >= DAY_MS) return relativeTime.format(-Math.floor(ageMs / DAY_MS), 'day');
  if (ageMs >= HOUR_MS) return relativeTime.format(-Math.floor(ageMs / HOUR_MS), 'hour');
  return relativeTime.format(-Math.floor(ageMs / MINUTE_MS), 'minute');
}
