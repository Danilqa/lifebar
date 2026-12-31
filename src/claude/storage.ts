import { readJsonFile } from '../utils/json';
import { parseUsage } from './schemas';
import type { Usage } from './types';

export async function readSavedUsage(stateFile: string): Promise<Usage | null> {
  return parseUsage(await readJsonFile(stateFile));
}
