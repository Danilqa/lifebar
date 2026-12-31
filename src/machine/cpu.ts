import os from 'node:os';
import type { CpuInfo } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';

const SAMPLE_MS = 500;

export type CpuTimes = Pick<CpuInfo, 'times'>;

const sumTimes = (cpus: CpuTimes[], pick: (times: CpuInfo['times']) => number) =>
  cpus.reduce((total, { times }) => total + pick(times), 0);

const sumIdle = (cpus: CpuTimes[]) => sumTimes(cpus, times => times.idle);

const sumAll = (cpus: CpuTimes[]) =>
  sumTimes(cpus, ({ user, nice, sys, idle, irq }) => user + nice + sys + idle + irq);

export function getBusyPercent(before: CpuTimes[], after: CpuTimes[]): number {
  const all = sumAll(after) - sumAll(before);
  if (all <= 0) return 0;
  const idle = sumIdle(after) - sumIdle(before);
  return Math.min(100, Math.max(0, 100 * (1 - idle / all)));
}

export async function measureCpuPercent(): Promise<number> {
  const before = os.cpus();
  await sleep(SAMPLE_MS);
  return getBusyPercent(before, os.cpus());
}
