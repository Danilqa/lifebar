import { findUsageSources } from './installed';
import { getMachineLines, getTopSections, makeMachineReader } from './readings';
import { checkIsOld, FRESH_MS } from './usage/freshness';
import type { UsageSource } from './usage/types';
import { formatCheckingLine, formatUsageLine } from './usage/usage-line';
import { paintForStdout } from './utils/colour';
import { runInterruptibly } from './utils/interrupt';
import { printLine, showUntil } from './utils/terminal';

const GIVE_UP_MS = 30_000;

async function getLine({ tool, readSaved, refresh }: UsageSource, signal: AbortSignal) {
  const saved = await readSaved();
  const usage = checkIsOld(saved, Date.now(), FRESH_MS)
    ? await refresh({ saved, signal, giveUpMs: GIVE_UP_MS }).catch(() => saved)
    : saved;
  return formatUsageLine({
    tool,
    usage,
    showAgeAfterMs: FRESH_MS,
    nowMs: Date.now(),
    paint: paintForStdout,
  });
}

async function printUsage(signal: AbortSignal): Promise<void> {
  const sources = await findUsageSources(process.env);
  const lines = sources.map(source => ({ tool: source.tool, line: getLine(source, signal) }));
  for (const { tool, line } of lines) {
    const text = await (signal.aborted ? line : showUntil(formatCheckingLine(tool), line));
    if (!signal.aborted) printLine(text);
  }
}

export async function printOnce(): Promise<void> {
  const { readings, readAll } = makeMachineReader();
  // Measure the machine before claude and codex start: their processes would raise the numbers.
  await readAll();
  getMachineLines(readings, paintForStdout).forEach(printLine);
  await runInterruptibly(printUsage);
  for (const section of getTopSections(readings, paintForStdout))
    ['', ...section].forEach(printLine);
}
