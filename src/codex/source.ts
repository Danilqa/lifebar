import type { UsageSource } from '../usage/types';
import { readLiveUsage } from './live-usage';

export function makeCodexSource(command: string): UsageSource {
  return {
    tool: 'Codex',
    readSaved: () => Promise.resolve(null),
    refresh: async ({ signal, giveUpMs }) => {
      const windows = await readLiveUsage({ command, signal, giveUpMs });
      return windows.length === 0 ? null : { fetchedAtMs: Date.now(), windows };
    },
  };
}
