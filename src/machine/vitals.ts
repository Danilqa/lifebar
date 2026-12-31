import { measureCpuPercent } from './cpu';
import { readDiskFreeBytes } from './disk';
import { readMemory } from './memory';
import type { Vitals } from './types';

export async function readVitals(): Promise<Vitals> {
  const [cpuPercent, memory, diskFreeBytes] = await Promise.all([
    measureCpuPercent(),
    readMemory(),
    readDiskFreeBytes(),
  ]);
  return { cpuPercent, memory, diskFreeBytes };
}
