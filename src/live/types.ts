import type { Vitals } from '../machine/types';
import type { Usage } from '../usage/types';

export interface UsageState {
  tool: string;
  usage: Usage | null;
  isChecking: boolean;
}

export interface LiveState {
  vitals: Vitals | null;
  usages: UsageState[];
}
