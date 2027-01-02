import type { Readings } from '../readings';
import type { Usage } from '../usage/types';

export interface UsageState {
  tool: string;
  usage: Usage | null;
  isChecking: boolean;
}

export interface LiveState {
  readings: Readings;
  usages: UsageState[];
}
