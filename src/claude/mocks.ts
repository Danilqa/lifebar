import { MINUTE_MS } from '../utils/date-time';

export function makeState(fetchedAtMs: number, weekly = 86, fiveHour = 77): string {
  const resetsAt = new Date(Date.now() + 100 * MINUTE_MS).toISOString();
  return JSON.stringify({
    cachedUsageUtilization: {
      fetchedAtMs,
      utilization: {
        five_hour: { utilization: fiveHour, resets_at: resetsAt },
        seven_day: { utilization: weekly, resets_at: resetsAt },
      },
    },
  });
}
