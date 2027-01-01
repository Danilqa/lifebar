import { setTimeout as sleep } from 'node:timers/promises';

const QUICK_MS = 50;

export function checkIsInteractive(): boolean {
  return process.stdin.isTTY && process.stdout.isTTY && process.env['TERM'] !== 'dumb';
}

export function printLine(line: string): void {
  process.stdout.write(`${line}\n`);
}

export async function showUntil<T>(text: string, result: Promise<T>): Promise<T> {
  const { stdout } = process;
  if (!stdout.isTTY || stdout.columns < text.length) return result;
  const isQuick = await Promise.race([
    result.then(() => true),
    sleep(QUICK_MS, false, { ref: false }),
  ]);
  if (isQuick) return result;
  stdout.write(text);
  try {
    return await result;
  } finally {
    stdout.cursorTo(0);
    stdout.clearLine(0);
  }
}
