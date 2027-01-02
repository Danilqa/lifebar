import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { setTimeout as sleep } from 'node:timers/promises';
import { makeBatteryReport, makeSettingsReport } from './power/mocks';
import { TOP_REPORT } from './processes/mocks';
import { checkIsAlive, makeFakeTerminal, readFakePids, writeFakeCommand } from './utils/mocks';

export const VITALS_LINE = String.raw`CPU: \d+% \| RAM: \d+/\d+ GB \| Disk: \d+ GB free`;
export const MACHINE_LINES = String.raw`${VITALS_LINE}\nBattery: 100%, plugged in \| Awake: always`;
export const TOP_CPU_LINES = String.raw`\nTop CPU\n *<?\d+% +\d+\.\d cores  2× claude\n *<?\d+% +\d+\.\d cores  audiomxd`;
export const TOP_LINES = String.raw`${TOP_CPU_LINES}\n\nTop RAM\n877 MB  2× claude\n131 MB  node\n 46 MB  npm`;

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

const FAKE_MACHINE = `
  import childProcess from 'node:child_process';
  import fsSync from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  import os from 'node:os';
  import path from 'node:path';
  import { promisify } from 'node:util';
  os.platform = () => process.env.TEST_PLATFORM ?? 'darwin';
  const run = promisify(childProcess.execFile);
  const runFake = (file, ...rest) =>
    run(file.endsWith('vm_stat') ? file : path.join(process.env.HOME, path.basename(file)), ...rest);
  childProcess.execFile = Object.assign(() => undefined, { [promisify.custom]: runFake });
  const looks = new Map();
  for (const name of ['readFileSync', 'readdirSync']) {
    const real = fsSync[name];
    fsSync[name] = (file, ...rest) => {
      if (!/^\\/(proc|sys)(\\/|$)/.test(String(file))) return real(file, ...rest);
      looks.set(file, (looks.get(file) ?? 0) + 1);
      const next = process.env.HOME + file + '.' + looks.get(file);
      return real(fsSync.existsSync(next) ? next : process.env.HOME + file, ...rest);
    };
  }
  syncBuiltinESMExports();
`;

const FAKE_PS = `calls=$(wc -l < ps.pids)
cat <<END
  562     1   0:$((calls)).00 /usr/libexec/audiomxd
13806     1   0:00.27 npm exec @playwright/mcp@latest
13808 13806   0:01.76 node
14975     1   0:$((calls)).00 /opt/claude-code/bin/claude.exe
15020 14975   0:$((calls)).00 claude
END`;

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
  await fs.writeFile(path.join(folder, 'battery'), makeBatteryReport());
  await fs.writeFile(path.join(folder, 'settings'), makeSettingsReport());
  await fs.writeFile(path.join(folder, 'memory'), TOP_REPORT);
  await writeFakeCommand(folder, 'pmset', '[ "$2" = batt ] && cat battery || cat settings');
  await writeFakeCommand(folder, 'ps', FAKE_PS);
  await writeFakeCommand(folder, 'top', 'cat memory');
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
    ...toImport(HIDE_APPLICATIONS + FAKE_MACHINE + setup),
    'src/cli.ts',
    ...args,
  ];

  const start = (args: string[] = [], platform = 'darwin') => {
    const env = { ...sandboxEnv, TEST_PLATFORM: platform };
    const child = spawn(process.execPath, getCommand(args).slice(1), { env });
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
    writeFile: (name: string, text: string) => fs.writeFile(path.join(folder, name), text),
    writeLinuxProcess: async (
      pid: number,
      commandLine: string,
      ticks: number,
      kilobytes: number,
    ) => {
      const processFolder = path.join(folder, 'proc', String(pid));
      const makeStat = (user: number) => `${pid} (MainThread) S 1 1 1 0 -1 0 0 0 0 0 ${user} 7 0 0`;
      await fs.mkdir(processFolder, { recursive: true });
      await fs.writeFile(path.join(processFolder, 'stat'), makeStat(5000));
      await fs.writeFile(path.join(processFolder, 'stat.2'), makeStat(5000 + ticks));
      await fs.writeFile(path.join(processFolder, 'cmdline'), commandLine);
      await fs.writeFile(path.join(processFolder, 'status'), `RssAnon:\t${kilobytes} kB\n`);
    },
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
