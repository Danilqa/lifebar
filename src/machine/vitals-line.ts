import { getLoadColour } from '../utils/colour';
import type { Colour, Paint } from '../utils/colour';
import { GIGABYTE } from '../utils/units';
import type { Vitals } from './types';

const DECIMAL_GB = 1000 ** 3;
const DISK_YELLOW_UNDER_GB = 50;
const DISK_RED_UNDER_GB = 20;

function getDiskColour(freeGb: number): Colour {
  if (freeGb < DISK_RED_UNDER_GB) return 'red';
  if (freeGb < DISK_YELLOW_UNDER_GB) return 'yellow';
  return 'green';
}

export function formatVitalsLine({ cpuPercent, memory, diskFreeBytes }: Vitals, paint: Paint) {
  const cpu = Math.round(cpuPercent);
  const ram = Math.round((100 * memory.usedBytes) / memory.totalBytes);
  const usedGb = Math.round(memory.usedBytes / GIGABYTE);
  const totalGb = Math.round(memory.totalBytes / GIGABYTE);
  const freeGb = Math.round(diskFreeBytes / DECIMAL_GB);
  return [
    `CPU: ${paint(getLoadColour(cpu), `${cpu}%`)}`,
    `RAM: ${paint(getLoadColour(ram), `${usedGb}/${totalGb} GB`)}`,
    `Disk: ${paint(getDiskColour(freeGb), `${freeGb} GB`)} free`,
  ].join(' | ');
}
