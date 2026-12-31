import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

const STOP_GRACE_MS = 1000;

export interface ProcessGroup {
  ended: Promise<void>;
  stop: () => Promise<void>;
}

export function startProcessGroup(command: string, args: string[], cwd: string): ProcessGroup {
  const child = spawn(command, args, { cwd, stdio: 'ignore', detached: true });
  let hasEnded = false;
  const markEnded = () => {
    hasEnded = true;
  };
  const ended = once(child, 'exit').then(markEnded, markEnded);

  const signalGroup = (signal: NodeJS.Signals) => {
    if (hasEnded || child.pid === undefined) return;
    try {
      process.kill(-child.pid, signal);
    } catch {
      child.kill(signal);
    }
  };

  const stop = async () => {
    signalGroup('SIGTERM');
    await Promise.race([ended, sleep(STOP_GRACE_MS, undefined, { ref: false })]);
    signalGroup('SIGKILL');
    await ended;
  };

  return { ended, stop };
}
