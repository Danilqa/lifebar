import { readOutput } from '../utils/command';
import { dropControlCharacters } from '../utils/ansi';
import type { Battery, Charger, Power } from './types';

const PMSET = '/usr/bin/pmset';

const BATTERY = /^ *-InternalBattery.*?\t(\d+)%; ([^;]+)/m;

const SYSTEM_HOLDER = 'powerd';

function getCharger(report: string, state: string): Charger {
  if (state === 'charging' || state === 'finishing charge') return 'charging';
  return report.includes("'AC Power'") ? 'plugged in' : 'unplugged';
}

export function parseBattery(report: string): Battery | null {
  const [, percent, state = ''] = BATTERY.exec(report) ?? [];
  if (percent === undefined) return null;
  return { percent: Number(percent), charger: getCharger(report, state) };
}

export function parseAwake(report: string): string {
  if (/^\s*SleepDisabled\s+1\s*$/m.test(report)) return 'always';
  const holders = /^\s*sleep\s.*\(sleep prevented by ([^]+?)\)$/m.exec(report)?.[1] ?? '';
  const names = new Set(dropControlCharacters(holders).split(', '));
  names.delete('');
  names.delete(SYSTEM_HOLDER);
  if (names.size === 0) return 'no';
  return `while ${[...names].join(', ')} ${names.size === 1 ? 'runs' : 'run'}`;
}

export async function readMacPower(signal?: AbortSignal): Promise<Power> {
  const [battery, settings] = await Promise.all([
    readOutput(PMSET, ['-g', 'batt'], signal),
    readOutput(PMSET, ['-g'], signal),
  ]);
  return { battery: parseBattery(battery), awake: parseAwake(settings) };
}
