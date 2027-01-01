import { execFile } from 'node:child_process';
import os from 'node:os';
import { promisify } from 'node:util';
import type { Memory } from './types';

const run = promisify(execFile);

function readNumber(report: string, pattern: RegExp): number {
  const digits = pattern.exec(report)?.[1];
  if (digits === undefined) throw new Error(`vm_stat printed no match for ${String(pattern)}.`);
  return Number(digits);
}

export function parseVmStat(report: string): number {
  const pageSize = readNumber(report, /page size of (\d+) bytes/);
  const anonymous = readNumber(report, /^Anonymous pages:\s+(\d+)/m);
  const purgeable = readNumber(report, /^Pages purgeable:\s+(\d+)/m);
  const wired = readNumber(report, /^Pages wired down:\s+(\d+)/m);
  const compressor = readNumber(report, /^Pages occupied by compressor:\s+(\d+)/m);
  return (anonymous - purgeable + wired + compressor) * pageSize;
}

export async function readMemory(): Promise<Memory> {
  const totalBytes = os.totalmem();
  if (process.platform !== 'darwin') return { usedBytes: totalBytes - os.freemem(), totalBytes };
  const { stdout } = await run('/usr/bin/vm_stat');
  return { usedBytes: parseVmStat(stdout), totalBytes };
}
