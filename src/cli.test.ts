import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';
import { afterEach, beforeEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { version } from '../package.json';
import { makeState } from './claude/mocks';
import { LOGGED_OUT, makeAnswer, makeCodexScript, printMessage } from './codex/mocks';
import { MINUTE_MS } from './utils/date-time';
import { checkIsAlive, readFakePids, writeFakeCommand } from './utils/mocks';

const MACHINE_LINE = String.raw`CPU: \d+% \| RAM: \d+/\d+ GB \| Disk: \d+ GB free\n`;
const CODEX_LINE = 'Codex: weekly 12% used, 5-hour 41% used\n';

// Hides the apps of the machine, or a test would start the real codex of its ChatGPT app.
const HIDE_APPLICATIONS = `data:text/javascript,${encodeURIComponent(`
  import fs from 'node:fs';
  for (const name of ['access', 'stat']) {
    const real = fs.promises[name];
    fs.promises[name] = async (file, ...rest) => {
      if (!String(file).startsWith('/Applications/')) return real(file, ...rest);
      fs.appendFileSync(process.env.CLAUDE_CONFIG_DIR + '/hidden', file + '\\n');
      throw new Error('hidden');
    };
  }
`)}`;

let folder: string;
let temporary: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-hpbar-'));
  temporary = path.join(folder, 'tmp');
  await fs.mkdir(temporary);
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

const saveState = (state: string) => fs.writeFile(path.join(folder, '.claude.json'), state);
const writeFake = (name: string, script: string) => writeFakeCommand(folder, name, script);
const waitFor = (file: string) => `while [ ! -e ${file} ]; do sleep 0.05; done`;

function start(args: string[] = []) {
  const imports = ['--import', 'tsx', '--import', HIDE_APPLICATIONS];
  const child = spawn(process.execPath, [...imports, 'src/cli.ts', ...args], {
    env: {
      PATH: folder,
      HOME: folder,
      CLAUDE_CONFIG_DIR: folder,
      CODEX_HOME: path.join(folder, '.codex'),
      TMPDIR: temporary,
    },
  });
  const result = Promise.all([text(child.stdout), text(child.stderr), once(child, 'close')]).then(
    ([stdout, stderr]) => ({ stdout, stderr, exitCode: child.exitCode }),
  );
  return { child, result };
}

async function assertNothingIsLeft(...names: string[]) {
  for (const name of names) {
    const pids = await readFakePids(folder, name);
    assert.notEqual(pids.length, 0);
    assert.deepEqual(pids.filter(checkIsAlive), []);
  }
  const left = await fs.readdir(temporary);
  assert.deepEqual(
    left.filter(item => item.startsWith('hpbar-')),
    [],
  );
}

test('without claude and codex only the machine line is printed', async () => {
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('settings left behind by removed tools give no lines', async () => {
  await saveState(makeState(Date.now()));
  await fs.mkdir(path.join(folder, '.codex'));
  await fs.writeFile(path.join(folder, '.codex', 'auth.json'), '{}');
  await writeFake('codex', 'exit 0');
  await fs.chmod(path.join(folder, 'codex'), 0o644);
  const { stdout, stderr } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.equal(stderr, '');
});

test('claude without a state file gives no line', async () => {
  await writeFake('claude', 'exit 0');
  assert.match((await start().result).stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.deepEqual(await readFakePids(folder, 'claude'), []);
});

test(
  'on macOS the ChatGPT app is looked in when PATH has no codex',
  { skip: process.platform !== 'darwin' },
  async () => {
    await start().result;
    const hidden = await fs.readFile(path.join(folder, 'hidden'), 'utf8');
    assert.match(hidden, /^\/Applications\/ChatGPT\.app\/.+\/codex\n$/);
  },
);

test('new numbers are printed without starting claude, and a pipe gets no colours', async () => {
  await writeFake('claude', 'exit 0');
  await saveState(makeState(Date.now()));
  const { stdout, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: weekly 86% used, 5-hour 77% used\n$`));
  assert.equal(exitCode, 0);
  assert.deepEqual(await readFakePids(folder, 'claude'), []);
});

test('a refresh replaces old numbers and leaves nothing behind', async () => {
  await saveState(makeState(Date.now() - 90 * MINUTE_MS));
  await fs.writeFile(path.join(folder, 'next.json'), makeState(Date.now(), 40, 50));
  await writeFake('claude', 'mv next.json .claude.json\nsleep 60');
  const { stdout } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: weekly 40% used, 5-hour 50% used\n$`));
  await assertNothingIsLeft('claude');
});

test('a failed refresh prints the old numbers with their age', async () => {
  await writeFake('claude', 'exit 1');
  await saveState(makeState(Date.now() - 125 * MINUTE_MS));
  const { stdout, exitCode } = await start().result;
  assert.match(stdout, /\nClaude: weekly 86% used, 5-hour 77% used \(2 hours ago\)\n$/);
  assert.equal(exitCode, 0);
});

test('a broken state file gives "usage unavailable" and exit code 0', async () => {
  await writeFake('claude', 'exit 0');
  await saveState('{ "cachedUsageUtilization": ');
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: usage unavailable\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('codex alone gives its line', async () => {
  await writeFake('codex', makeCodexScript(printMessage(makeAnswer())));
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}${CODEX_LINE}$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
  await assertNothingIsLeft('codex');
});

test('a codex that is logged out gives "usage unavailable", and its errors are not shown', async () => {
  const script = makeCodexScript(`echo oops >&2\n${printMessage(LOGGED_OUT)}`);
  await writeFake('codex', script);
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Codex: usage unavailable\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('hpbar exits after the last line, even when something still holds the output of codex', async () => {
  const hold = `perl -MPOSIX -e 'setsid; open F, ">held"; exec "sleep 20"' &\necho $! > holder.pids`;
  const answer = `${hold}\n${waitFor('held')}\n${printMessage(makeAnswer())}`;
  await writeFake('codex', makeCodexScript(answer));
  const { stdout } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}${CODEX_LINE}$`));
  const [holder = NaN] = await readFakePids(folder, 'holder');
  assert.ok(checkIsAlive(holder));
  process.kill(holder);
});

test('claude and codex run at the same time, and the Claude line still comes first', async () => {
  await saveState(makeState(1000));
  await fs.writeFile(path.join(folder, 'next.json'), makeState(Date.now(), 40, 50));
  await writeFake(
    'claude',
    `touch claude.started\n${waitFor('codex.done')}\nmv next.json .claude.json`,
  );
  const answer = `${printMessage(makeAnswer())}\ntouch codex.done`;
  await writeFake('codex', `${waitFor('claude.started')}\n${makeCodexScript(answer)}`);
  const { stdout } = await start().result;
  const claudeLine = 'Claude: weekly 40% used, 5-hour 50% used\n';
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}${claudeLine}${CODEX_LINE}$`));
  await assertNothingIsLeft('claude', 'codex');
});

test('Ctrl-C stops claude and codex and removes their temporary folders', async () => {
  await saveState(makeState(1000));
  await writeFake('claude', 'sleep 60');
  await writeFake('codex', "trap '' TERM\nwhile :; do sleep 0.1; done");
  const { child, result } = start();
  for (const name of ['claude', 'codex']) {
    while ((await readFakePids(folder, name)).length === 0) await sleep(50);
  }
  child.kill('SIGINT');
  const { stdout, exitCode } = await result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.equal(exitCode, 130);
  await assertNothingIsLeft('claude', 'codex');
});

test('--version and --help print and exit, and any other argument is an error', async () => {
  assert.equal((await start(['--version']).result).stdout, `${version}\n`);
  assert.match((await start(['--help']).result).stdout, /^Usage: hpbar\n/);
  const { stdout, stderr, exitCode } = await start(['--json']).result;
  assert.equal(stdout, '');
  assert.match(stderr, /^hpbar: unknown argument "--json"/);
  assert.equal(exitCode, 1);
});
