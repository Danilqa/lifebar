import fs from 'node:fs';
import { version } from '../package.json';
import { checkNeedsRefresh } from './claude/freshness';
import { refreshUsage } from './claude/refresh';
import { readSavedUsage } from './claude/storage';
import type { Usage } from './claude/types';
import { formatUsageLine } from './claude/usage-line';
import { getClaudeStateFile } from './config';
import { readVitals } from './machine/vitals';
import { formatVitalsLine } from './machine/vitals-line';
import { paintForStdout } from './utils/colour';
import { runInterruptibly } from './utils/interrupt';
import { printLine, showWhile } from './utils/terminal';

const HELP = `Usage: hpbar

Shows CPU, RAM and free disk space, and how much of your Claude plan is used.

Options:
  --help     Show this help
  --version  Show the version`;

async function readUsage(stateFile: string): Promise<Usage | null> {
  const saved = await readSavedUsage(stateFile);
  if (!checkNeedsRefresh(saved, Date.now())) return saved;
  return runInterruptibly(signal =>
    showWhile('Claude: checking…', () =>
      refreshUsage({ stateFile, saved, signal }).catch(() => saved),
    ),
  );
}

async function printVitals(): Promise<void> {
  // Measure the CPU before a refresh starts: the claude process would raise the reading.
  printLine(formatVitalsLine(await readVitals(), paintForStdout));
  const stateFile = getClaudeStateFile(process.env);
  if (!fs.existsSync(stateFile)) return;
  const usage = await readUsage(stateFile);
  printLine(formatUsageLine(usage, Date.now(), paintForStdout));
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
