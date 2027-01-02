import { readOutput } from '../utils/command';
import { GIGABYTE, KILOBYTE, MEGABYTE } from '../utils/units';
import { getProcessName } from './name';
import type { BytesByPid, Process, ProcessSource } from './types';

const PROCESS = /^ *(\d+) +(\d+) +([\d:.,]+) (.+)$/gm;
const MEMORY = /^ *(\d+)\*? +(\d+)([BKMG])[+-]? *$/gm;

const UNITS = new Map([
  ['B', 1],
  ['K', KILOBYTE],
  ['M', MEGABYTE],
  ['G', GIGABYTE],
]);

const parseSeconds = (time: string) =>
  time
    .replace(',', '.')
    .split(':')
    .reduce((total, part) => total * 60 + Number(part), 0);

export function parseProcesses(report: string): Process[] {
  const processes = [...report.matchAll(PROCESS)].map(
    ([, pid, parentPid, time = '', title = '']) => ({
      pid: Number(pid),
      parentPid: Number(parentPid),
      name: getProcessName(title),
      cpuSeconds: parseSeconds(time),
    }),
  );
  if (processes.length === 0) throw new Error('ps printed no processes.');
  return processes;
}

export function parseMemory(report: string): BytesByPid {
  const sizes = [...report.matchAll(MEMORY)].map(
    ([, pid, size, unit = '']) => [Number(pid), Number(size) * (UNITS.get(unit) ?? 1)] as const,
  );
  if (sizes.length === 0) throw new Error('top printed no processes.');
  return new Map(sizes);
}

export const macProcesses: ProcessSource = {
  readProcesses: async signal =>
    parseProcesses(await readOutput('/bin/ps', ['-Axo', 'pid=,ppid=,time=,comm='], signal)),
  // The resident size of ps counts shared pages for every process and leaves compressed ones out.
  readMemory: async signal =>
    parseMemory(await readOutput('/usr/bin/top', ['-l', '1', '-F', '-stats', 'pid,mem'], signal)),
};
