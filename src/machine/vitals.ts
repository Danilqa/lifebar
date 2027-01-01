import { makeCpuMeter } from './cpu';
import { readDiskFreeBytes } from './disk';
import { readMemory } from './memory';
import type { Vitals } from './types';

export function makeVitalsReader(): () => Promise<Vitals> {
  const measureCpuPercent = makeCpuMeter();
  return async () => {
    const [cpuPercent, memory, diskFreeBytes] = await Promise.all([
      measureCpuPercent(),
      readMemory(),
      readDiskFreeBytes(),
    ]);
    return { cpuPercent, memory, diskFreeBytes };
  };
}
