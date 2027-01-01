import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkIsOld, FRESH_MS } from '../usage/freshness';
import type { RefreshOptions, Usage } from '../usage/types';
import { runInProcessGroup } from '../utils/process-group';

const ASK_FOR_USAGE = ['-p', '/usage', '--safe-mode', '--no-session-persistence'];
const POLL_MS = 100;

interface ClaudeRefreshOptions extends RefreshOptions {
  command: string;
  readSaved: () => Promise<Usage | null>;
}

export function refreshUsage({
  command,
  readSaved,
  saved,
  signal,
  giveUpMs,
}: ClaudeRefreshOptions): Promise<Usage | null> {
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
        const usage = await readSaved();
        const hasChanged = usage !== null && usage.fetchedAtMs !== saved?.fetchedAtMs;
        if (hasChanged && !checkIsOld(usage, Date.now(), FRESH_MS)) return usage;
        if (isLastLook) return usage ?? saved;
        await sleep(POLL_MS, undefined, { signal: end }).catch(() => null);
      }
    },
  );
}
