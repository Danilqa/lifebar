import fs from 'node:fs';
import path from 'node:path';
import { readSystemFile } from '../utils/system-file';
import { KILOBYTE } from '../utils/units';
import { getProcessName } from './name';
import type { BytesByPid, Process, ProcessSource } from './types';

const TICKS_PER_SECOND = 100;

const PARENT_PID = 1;
const USER_TICKS = 11;
const SYSTEM_TICKS = 12;

function listPids(folder: string): number[] {
  const pids = fs.readdirSync(folder).filter(name => /^\d+$/.test(name));
  if (pids.length === 0) throw new Error(`There are no processes in ${folder}.`);
  return pids.map(Number);
}

function getName(commandLine: string | null, kernelName: string): string {
  const [title = ''] = commandLine?.split('\0') ?? [];
  const [kernelTitle = ''] = kernelName.split('/');
  return getProcessName(title) || getProcessName(kernelTitle);
}

function readProcess(folder: string, pid: number): Process | null {
  const stat = readSystemFile(path.join(folder, String(pid), 'stat'));
  if (stat === null) return null;
  const nameEnd = stat.lastIndexOf(')');
  const fields = stat.slice(nameEnd + 2).split(' ');
  const commandLine = readSystemFile(path.join(folder, String(pid), 'cmdline'));
  return {
    pid,
    parentPid: Number(fields[PARENT_PID]),
    name: getName(commandLine, stat.slice(stat.indexOf('(') + 1, nameEnd)),
    cpuSeconds: (Number(fields[USER_TICKS]) + Number(fields[SYSTEM_TICKS])) / TICKS_PER_SECOND,
  };
}

function readBytes(folder: string, pid: number): number | null {
  const status = readSystemFile(path.join(folder, String(pid), 'status')) ?? '';
  const read = (field: string) => {
    const size = new RegExp(`^${field}:\\s+(\\d+) kB$`, 'm').exec(status)?.[1];
    return size === undefined ? null : Number(size) * KILOBYTE;
  };
  const resident = read('RssAnon') ?? read('VmRSS');
  return resident === null ? null : resident + (read('VmSwap') ?? 0);
}

function readMemory(folder: string): BytesByPid {
  const sizes: BytesByPid = new Map();
  for (const pid of listPids(folder)) {
    const bytes = readBytes(folder, pid);
    if (bytes !== null) sizes.set(pid, bytes);
  }
  return sizes;
}

export const makeLinuxProcesses = (folder = '/proc'): ProcessSource => ({
  readProcesses: () => listPids(folder).flatMap(pid => readProcess(folder, pid) ?? []),
  readMemory: () => readMemory(folder),
});
