import { version } from '../package.json';
import { showLive } from './live/view';
import { printOnce } from './once';
import { runInterruptibly } from './utils/interrupt';
import { checkIsInteractive, printLine } from './utils/terminal';

const HELP = `Usage: lifebar

Shows CPU, RAM and free disk space, and how much of your Claude and Codex plans you have used.
Shows the battery, whether a Mac is kept awake, and the programs that use the most CPU and RAM.
In a terminal it stays open and updates every second until you press Enter.

Options:
  --once     Print once and exit
  --help     Show this help
  --version  Show the version`;

const OPTIONS = ['--once', '--help', '--version'];

async function main(args: string[]): Promise<void> {
  const unknown = args.find(arg => !OPTIONS.includes(arg));
  if (unknown !== undefined) {
    console.error(
      `lifebar: unknown argument "${unknown}". Run "lifebar --help" to see the options.`,
    );
    process.exitCode = 1;
  } else if (args.includes('--help')) printLine(HELP);
  else if (args.includes('--version')) printLine(version);
  else if (args.includes('--once') || !checkIsInteractive()) await printOnce();
  else await runInterruptibly(showLive);
}

// A reader that closes early, such as `lifebar | head -1`, must not crash the command.
process.stdout.on('error', () => undefined);

await main(process.argv.slice(2));
