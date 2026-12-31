import fs from 'node:fs/promises';
import path from 'node:path';
import { MINUTE_MS } from '../utils/date-time';
import type { Usage } from './types';

export const NOW_MS = Date.parse('2026-12-31T22:00:00Z');

export function makeUsage(usage: Partial<Usage> = {}): Usage {
  return {
    fetchedAtMs: NOW_MS - 1000,
    weekly: { usedPercent: 86, resetsAtMs: NOW_MS + 5000 * MINUTE_MS },
    fiveHour: { usedPercent: 77, resetsAtMs: NOW_MS + 100 * MINUTE_MS },
    ...usage,
  };
}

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

export async function writeFakeClaude(folder: string, script: string): Promise<string> {
  const command = path.join(folder, 'claude');
  await fs.rm(path.join(folder, 'pids'), { force: true });
  await fs.writeFile(command, `#!/bin/sh\ncd '${folder}'\necho $$ >> pids\n${script}\n`, {
    mode: 0o755,
  });
  return command;
}

export async function readFakePids(folder: string): Promise<number[]> {
  const pids = await fs.readFile(path.join(folder, 'pids'), 'utf8').catch(() => '');
  return pids.split('\n').filter(Boolean).map(Number);
}

export function checkIsAlive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}
