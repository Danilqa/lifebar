import type { UsageSource } from '../usage/types';
import { refreshUsage } from './refresh';
import { makeSavedUsageReader } from './storage';

export function makeClaudeSource(command: string, stateFile: string): UsageSource {
  const readSaved = makeSavedUsageReader(stateFile);
  return {
    tool: 'Claude',
    readSaved,
    refresh: options => refreshUsage({ ...options, command, readSaved }),
  };
}
