import type { UsageWindow } from '../usage/types';
import { MINUTE_MS } from '../utils/date-time';
import { checkIsRecord, parseJson } from '../utils/json';
import type { Answer } from './types';

export function parseAnswer(line: string): Answer | null {
  const message = parseJson(line);
  if (!checkIsRecord(message) || 'method' in message) return null;
  return { id: message['id'], result: message['result'] ?? null };
}

function parseWindow(value: unknown): UsageWindow[] {
  if (!checkIsRecord(value)) return [];
  const { usedPercent, windowDurationMins: minutes, resetsAt } = value;
  if (typeof usedPercent !== 'number' || usedPercent < 0) return [];
  if (typeof minutes !== 'number' || minutes <= 0) return [];
  const window = { lengthMs: minutes * MINUTE_MS, usedPercent };
  if (resetsAt === null || resetsAt === undefined) return [{ ...window, resetsAtMs: null }];
  return typeof resetsAt === 'number' ? [{ ...window, resetsAtMs: resetsAt * 1000 }] : [];
}

export function parseWindows(result: unknown): UsageWindow[] {
  const limits = checkIsRecord(result) ? result['rateLimits'] : null;
  if (!checkIsRecord(limits)) return [];
  return [...parseWindow(limits['primary']), ...parseWindow(limits['secondary'])];
}
