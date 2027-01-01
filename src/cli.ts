import fs from 'node:fs';
import { version } from '../package.json';
import { checkNeedsRefresh } from './claude/freshness';
import { refreshUsage } from './claude/refresh';
import { readSavedUsage } from './claude/storage';
import { formatClaudeLine } from './claude/usage-line';
import { readLiveUsage } from './codex/live-usage';
import { getBundledCodexFiles, getClaudeStateFile } from './config';
import { readVitals } from './machine/vitals';
import { formatVitalsLine } from './machine/vitals-line';
import { formatUsageLine } from './usage/usage-line';
import { paintForStdout } from './utils/colour';
import { findCommand } from './utils/command';
import { runInterruptibly } from './utils/interrupt';
import { printLine, showUntil } from './utils/terminal';

const HELP = `Usage: hpbar

Shows CPU, RAM and free disk space, and how much of your Claude and Codex plans you have used.

Options:
  --help     Show this help
  --version  Show the version`;

async function getClaudeLine(command: string, stateFile: string, signal: AbortSignal) {
  const saved = await readSavedUsage(stateFile);
  const usage = checkNeedsRefresh(saved, Date.now())
    ? await refreshUsage({ command, stateFile, saved, signal }).catch(() => saved)
    : saved;
  return formatClaudeLine(usage, Date.now(), paintForStdout);
}

async function getCodexLine(command: string, signal: AbortSignal) {
  const windows = await readLiveUsage({ command, signal }).catch(() => []);
  return formatUsageLine({ tool: 'Codex', windows, nowMs: Date.now(), paint: paintForStdout });
}

async function printUsage(signal: AbortSignal): Promise<void> {
  const { env, platform } = process;
  const stateFile = getClaudeStateFile(env);
  const claude = fs.existsSync(stateFile) ? await findCommand('claude', env['PATH']) : null;
  const codex = await findCommand('codex', env['PATH'], getBundledCodexFiles(platform));
  const claudeLine = claude === null ? null : getClaudeLine(claude, stateFile, signal);
  const codexLine = codex === null ? null : getCodexLine(codex, signal);
  if (claudeLine !== null) {
    const line = await showUntil('Claude: checking…', claudeLine);
    if (!signal.aborted) printLine(line);
  }
  if (codexLine !== null) {
    const line = await (signal.aborted ? codexLine : showUntil('Codex: checking…', codexLine));
    if (!signal.aborted) printLine(line);
  }
}

async function printVitals(): Promise<void> {
  // Measure the CPU before claude and codex start: their processes would raise the reading.
  printLine(formatVitalsLine(await readVitals(), paintForStdout));
  await runInterruptibly(printUsage);
}

async function main(args: string[]): Promise<void> {
  const unknown = args.find(arg => arg !== '--help' && arg !== '--version');
  if (unknown !== undefined) {
    console.error(`hpbar: unknown argument "${unknown}". Run "hpbar --help" to see the options.`);
    process.exitCode = 1;
  } else if (args.includes('--help')) printLine(HELP);
  else if (args.includes('--version')) printLine(version);
  else await printVitals();
}

// A reader that closes early, such as `hpbar | head -1`, must not crash the command.
process.stdout.on('error', () => undefined);

await main(process.argv.slice(2));
