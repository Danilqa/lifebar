import fs from 'node:fs';
import path from 'node:path';
import { readSystemFile } from '../utils/system-file';
import type { Battery, Charger } from './types';

const SUPPLIES = '/sys/class/power_supply';

interface Supply {
  type: string | null;
  scope: string | null;
  status: string | null;
  capacity: string | null;
  online: string | null;
}

function listSupplies(folder: string): string[] {
  try {
    return fs.readdirSync(folder);
  } catch {
    return [];
  }
}

function readSupply(folder: string): Supply {
  const read = (name: string) => readSystemFile(path.join(folder, name))?.trim() ?? null;
  return {
    type: read('type'),
    scope: read('scope'),
    status: read('status'),
    capacity: read('capacity'),
    online: read('online'),
  };
}

function getCharger(batteries: Supply[], chargers: Supply[]): Charger {
  if (batteries.some(({ status }) => status === 'Charging')) return 'charging';
  const isPluggedIn =
    chargers.length === 0
      ? batteries.every(({ status }) => status === 'Full' || status === 'Not charging')
      : chargers.some(({ online }) => online !== '0');
  return isPluggedIn ? 'plugged in' : 'unplugged';
}

export function readLinuxBattery(folder = SUPPLIES): Battery | null {
  const supplies = listSupplies(folder)
    .map(name => readSupply(path.join(folder, name)))
    .filter(({ scope }) => scope !== 'Device');
  const batteries = supplies.filter(
    ({ type, capacity }) => type === 'Battery' && capacity !== null,
  );
  if (batteries.length === 0) return null;
  const chargers = supplies.filter(({ type, online }) => type !== 'Battery' && online !== null);
  const total = batteries.reduce((sum, { capacity }) => sum + Number(capacity), 0);
  return {
    percent: Math.round(total / batteries.length),
    charger: getCharger(batteries, chargers),
  };
}
