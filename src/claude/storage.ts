import fs from 'node:fs/promises';
import type { Usage } from '../usage/types';
import { readJsonFile } from '../utils/json';
import { parseSavedUsage } from './schemas';

async function readFileState(file: string): Promise<string | null> {
  const stats = await fs.stat(file).catch(() => null);
  return stats === null ? null : [stats.ino, stats.size, stats.mtimeMs].join(':');
}

export function makeSavedUsageReader(stateFile: string): () => Promise<Usage | null> {
  let lastState: string | null = null;
  let lastUsage: Usage | null = null;
  return async () => {
    // Take the state before the content: a write between the two then shows as a change next time.
    const state = await readFileState(stateFile);
    if (state !== null && state === lastState) return lastUsage;
    const usage = parseSavedUsage(await readJsonFile(stateFile));
    lastState = state;
    lastUsage = usage;
    return usage;
  };
}
