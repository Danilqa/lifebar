import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const STOP_GRACE_MS = 1000;

interface GroupOptions {
  cwd: string;
  detached: true;
}

async function stopGroup(child: ChildProcess, ended: Promise<void>): Promise<void> {
  const signalGroup = (signal: NodeJS.Signals) => {
    if (child.pid === undefined) return;
    try {
      process.kill(-child.pid, signal);
    } catch {
      // Nobody is left in the group.
    }
  };
  signalGroup('SIGTERM');
  await Promise.race([ended, sleep(STOP_GRACE_MS, undefined, { ref: false })]);
  signalGroup('SIGKILL');
  await ended;
}

export async function runInProcessGroup<Child extends ChildProcess, T>(
  start: (options: GroupOptions) => Child,
  use: (child: Child, ended: Promise<void>) => Promise<T>,
): Promise<T> {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'lifebar-'));
  try {
    const child = start({ cwd: folder, detached: true });
    const ended = once(child, 'exit').then(
      () => undefined,
      () => undefined,
    );
    try {
      return await use(child, ended);
    } finally {
      await stopGroup(child, ended);
    }
  } finally {
    await fs.rm(folder, { recursive: true, force: true });
  }
}
