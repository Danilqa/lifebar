import os from 'node:os';
import { readLinuxBattery } from './linux';
import { readMacPower } from './macos';
import type { Power } from './types';

export async function readPower(signal?: AbortSignal): Promise<Power> {
  if (os.platform() === 'darwin') return readMacPower(signal);
  return { battery: readLinuxBattery(), awake: null };
}
