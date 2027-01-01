import fs from 'node:fs/promises';

export function checkIsRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function readJsonFile(file: string): Promise<unknown> {
  return parseJson(await fs.readFile(file, 'utf8').catch(() => ''));
}
