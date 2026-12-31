import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { startProcessGroup } from '../utils/process-group';
import { checkIsOld } from './freshness';
import { readSavedUsage } from './storage';
import type { Usage } from './types';

const ASK_FOR_USAGE = ['-p', '/usage', '--safe-mode', '--no-session-persistence'];
const GIVE_UP_MS = 10_000;
const POLL_MS = 100;

interface RefreshOptions {
  stateFile: string;
  saved: Usage | null;
  signal: AbortSignal;
  command?: string;
  giveUpMs?: number;
}

export async function refreshUsage({
  stateFile,
  saved,
  signal,
  command = 'claude',
  giveUpMs = GIVE_UP_MS,
}: RefreshOptions): Promise<Usage | null> {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'hpbar-'));
  const claude = startProcessGroup(command, ASK_FOR_USAGE, folder);
  const exit = new AbortController();
  void claude.ended.then(() => {
    exit.abort();
  });
  const end = AbortSignal.any([signal, exit.signal, AbortSignal.timeout(giveUpMs)]);
  try {
    for (;;) {
      const isLastLook = end.aborted;
      const usage = await readSavedUsage(stateFile);
      const hasChanged = usage !== null && usage.fetchedAtMs !== saved?.fetchedAtMs;
      if (hasChanged && !checkIsOld(usage, Date.now())) return usage;
      if (isLastLook) return usage ?? saved;
      await sleep(POLL_MS, undefined, { signal: end }).catch(() => null);
    }
  } finally {
    await claude.stop();
    await fs.rm(folder, { recursive: true, force: true });
  }
}
