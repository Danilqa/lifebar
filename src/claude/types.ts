import type { UsageWindow } from '../usage/types';

export interface SavedUsage {
  fetchedAtMs: number;
  windows: UsageWindow[];
}
