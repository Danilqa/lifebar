import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkIsAlive, makeFakeTerminal, readFakePids, writeFakeCommand } from './utils/mocks';

export const MACHINE_LINE = String.raw`CPU: \d+% \| RAM: \d+/\d+ GB \| Disk: \d+ GB free`;

const WAIT_MS = 15_000;

const toImport = (code: string) => ['--import', `data:text/javascript,${encodeURIComponent(code)}`];

// Hides the apps of the machine, or a test would start the real codex of its ChatGPT app.
const HIDE_APPLICATIONS = `
  import fs from 'node:fs';
  for (const name of ['access', 'stat']) {
    const real = fs.promises[name];
    fs.promises[name] = async (file, ...rest) => {
      if (!String(file).startsWith('/Applications/')) return real(file, ...rest);
      fs.appendFileSync(process.env.CLAUDE_CONFIG_DIR + '/hidden', file + '\\n');
      throw new Error('hidden');
    };
  }
`;

interface TerminalOptions {
  columns?: number;
  rows?: number;
  env?: Record<string, string>;
  setup?: string;
  wrap?: (command: string[]) => string[];
}

export async function makeSandbox() {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
  const temporary = path.join(folder, 'tmp');
  await fs.mkdir(temporary);
  const sandboxEnv = {
    PATH: folder,
    HOME: folder,
    CLAUDE_CONFIG_DIR: folder,
    CODEX_HOME: path.join(folder, '.codex'),
    TMPDIR: temporary,
  };
  const getCommand = (args: string[], setup = '') => [
    process.execPath,
    '--import',
    'tsx',
    ...toImport(HIDE_APPLICATIONS + setup),
    'src/cli.ts',
    ...args,
  ];

  const start = (args: string[] = []) => {
    const child = spawn(process.execPath, getCommand(args).slice(1), { env: sandboxEnv });
    const outputs = [text(child.stdout), text(child.stderr), once(child, 'close')] as const;
    const result = Promise.all(outputs).then(([stdout, stderr]) => ({
      stdout,
      stderr,
      exitCode: child.exitCode,
    }));
    return { child, result };
  };

  const terminals: ChildProcess[] = [];

  const startInTerminal = (
    args: string[] = [],
    { columns = 80, rows = 24, env = {}, setup, wrap = command => command }: TerminalOptions = {},
  ) => {
    const terminal = makeFakeTerminal(columns, rows);
    const command = wrap(getCommand(args, setup));
    const pty = ['-I', 'src/utils/pty.py', String(columns), String(rows), '/usr/bin/env'];
    const variables = Object.entries({ ...sandboxEnv, TERM: 'xterm-256color', ...env }).map(
      ([name, value]) => `${name}=${value}`,
    );
    const child = spawn('python3', [...pty, '-i', ...variables, ...command], {
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    terminals.push(child);
    const send = (...action: unknown[]) => child.stdin.write(`${JSON.stringify(action)}\n`);
    child.stdout.setEncoding('utf8').on('data', (chunk: string) => terminal.write(chunk));
    const exit = once(child, 'close').then(() => child.exitCode);
    return {
      terminal,
      exit,
      type: (keys: string) => send('type', keys),
      signal: (name: NodeJS.Signals) => send('signal', name),
      resize: (newColumns: number, newRows: number) => {
        terminal.resize(newColumns, newRows);
        send('resize', newColumns, newRows);
      },
      waitFor: async (pattern: RegExp) => {
        const endsAtMs = Date.now() + WAIT_MS;
        for (;;) {
          const screen = terminal.getLines().join('\n');
          if (pattern.test(screen)) return;
          if (child.exitCode !== null || Date.now() > endsAtMs) {
            throw new Error(`The terminal never showed ${String(pattern)}:\n${screen}`);
          }
          await sleep(20);
        }
      },
    };
  };

  return {
    folder,
    start,
    startInTerminal,
    saveState: (state: string) => fs.writeFile(path.join(folder, '.claude.json'), state),
    writeFake: (name: string, script: string) => writeFakeCommand(folder, name, script),
    readPids: (name: string) => readFakePids(folder, name),
    assertNothingIsLeft: async (...names: string[]) => {
      for (const name of names) {
        const pids = await readFakePids(folder, name);
        assert.notEqual(pids.length, 0);
        assert.deepEqual(pids.filter(checkIsAlive), []);
      }
      const left = await fs.readdir(temporary);
      assert.deepEqual(
        left.filter(item => item.startsWith('lifebar-')),
        [],
      );
    },
    remove: async () => {
      for (const child of terminals) child.stdin?.end();
      await fs.rm(folder, { recursive: true, force: true });
    },
  };
}
