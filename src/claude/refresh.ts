import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { runInProcessGroup } from '../utils/process-group';
import { checkIsOld } from './freshness';
import { readSavedUsage } from './storage';
import type { SavedUsage } from './types';

const ASK_FOR_USAGE = ['-p', '/usage', '--safe-mode', '--no-session-persistence'];
const GIVE_UP_MS = 10_000;
const POLL_MS = 100;

interface RefreshOptions {
  command: string;
  stateFile: string;
  saved: SavedUsage | null;
  signal: AbortSignal;
  giveUpMs?: number;
}

export function refreshUsage({
  command,
  stateFile,
  saved,
  signal,
  giveUpMs = GIVE_UP_MS,
}: RefreshOptions): Promise<SavedUsage | null> {
  return runInProcessGroup(
    options => spawn(command, ASK_FOR_USAGE, { ...options, stdio: 'ignore' }),
    async (_claude, ended) => {
      const exit = new AbortController();
      void ended.then(() => {
        exit.abort();
      });
      const end = AbortSignal.any([signal, exit.signal, AbortSignal.timeout(giveUpMs)]);
      for (;;) {
        const isLastLook = end.aborted;
        const usage = await readSavedUsage(stateFile);
        const hasChanged = usage !== null && usage.fetchedAtMs !== saved?.fetchedAtMs;
        if (hasChanged && !checkIsOld(usage, Date.now())) return usage;
        if (isLastLook) return usage ?? saved;
        await sleep(POLL_MS, undefined, { signal: end }).catch(() => null);
      }
    },
  );
}
