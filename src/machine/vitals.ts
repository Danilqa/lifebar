import { makeCpuMeter } from './cpu';
import { readDiskFreeBytes } from './disk';
import { readMemory } from './memory';
import type { Vitals } from './types';

export function makeVitalsMeter() {
  const cpu = makeCpuMeter();
  return {
    start: cpu.start,
    read: async (): Promise<Vitals> => {
      const cpuPercent = cpu.readPercent();
      const [memory, diskFreeBytes] = await Promise.all([readMemory(), readDiskFreeBytes()]);
      return { cpuPercent, memory, diskFreeBytes };
    },
  };
}
