import { readJsonFile } from '../utils/json';
import { parseSavedUsage } from './schemas';
import type { SavedUsage } from './types';

export async function readSavedUsage(stateFile: string): Promise<SavedUsage | null> {
  return parseSavedUsage(await readJsonFile(stateFile));
}
