import os from 'node:os';
import type { CpuInfo } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';

const SAMPLE_MS = 500;

export type CpuTimes = Pick<CpuInfo, 'times'>;

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);
const sumIdle = (cpus: CpuTimes[]) => sum(cpus.map(({ times }) => times.idle));
const sumAll = (cpus: CpuTimes[]) => sum(cpus.flatMap(({ times }) => Object.values(times)));

export function getBusyPercent(before: CpuTimes[], after: CpuTimes[]): number {
  const all = sumAll(after) - sumAll(before);
  if (all <= 0) return 0;
  const idle = sumIdle(after) - sumIdle(before);
  return Math.min(100, Math.max(0, 100 * (1 - idle / all)));
}

export function makeCpuMeter(): () => Promise<number> {
  let last: CpuTimes[] | null = null;
  return async () => {
    const before = last ?? os.cpus();
    if (last === null) await sleep(SAMPLE_MS);
    last = os.cpus();
    return getBusyPercent(before, last);
  };
}
