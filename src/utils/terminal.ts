export function printLine(line: string): void {
  process.stdout.write(`${line}\n`);
}

export async function showWhile<T>(text: string, run: () => Promise<T>): Promise<T> {
  const { stdout } = process;
  if (!stdout.isTTY || stdout.columns < text.length) return run();
  stdout.write(text);
  try {
    return await run();
  } finally {
    stdout.cursorTo(0);
    stdout.clearLine(0);
  }
}
