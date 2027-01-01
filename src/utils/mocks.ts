import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export async function writeFakeCommand(
  folder: string,
  name: string,
  script: string,
): Promise<string> {
  const command = path.join(folder, name);
  await fs.rm(path.join(folder, `${name}.pids`), { force: true });
  const lines = [
    '#!/bin/sh',
    'PATH=/usr/bin:/bin',
    `cd '${folder}'`,
    `echo $$ >> ${name}.pids`,
    script,
  ];
  await fs.writeFile(command, `${lines.join('\n')}\n`, { mode: 0o755 });
  return command;
}

export async function readFakePids(folder: string, name: string): Promise<number[]> {
  const pids = await fs.readFile(path.join(folder, `${name}.pids`), 'utf8').catch(() => '');
  return pids.split('\n').filter(Boolean).map(Number);
}

export function checkIsAlive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

export async function waitUntilStopped(folder: string, name: string): Promise<void> {
  while ((await readFakePids(folder, name)).some(checkIsAlive)) await sleep(20);
}
