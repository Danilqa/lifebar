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
import { checkIsAlive, makeState, readFakePids, writeFakeClaude } from './claude/mocks';
import { MINUTE_MS } from './utils/date-time';

const MACHINE_LINE = String.raw`CPU: \d+% \| RAM: \d+/\d+ GB \| Disk: \d+ GB free\n`;

let folder: string;
let temporary: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-hpbar-'));
  temporary = path.join(folder, 'tmp');
  await fs.mkdir(temporary);
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

const saveState = (state: string) => fs.writeFile(path.join(folder, '.claude.json'), state);

function start(args: string[] = [], commands = `${folder}:/usr/bin:/bin`) {
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/cli.ts', ...args], {
    env: { PATH: commands, CLAUDE_CONFIG_DIR: folder, TMPDIR: temporary },
  });
  const result = Promise.all([text(child.stdout), text(child.stderr), once(child, 'close')]).then(
    ([stdout, stderr]) => ({ stdout, stderr, exitCode: child.exitCode }),
  );
  return { child, result };
}

const listLeftFolders = async () =>
  (await fs.readdir(temporary)).filter(name => name.startsWith('hpbar-'));

test('without a Claude state file only the machine line is printed', async () => {
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('new numbers are printed without starting claude, and a pipe gets no colours', async () => {
  await writeFakeClaude(folder, 'exit 0');
  await saveState(makeState(Date.now()));
  const { stdout, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: weekly 86% used, 5-hour 77% used\n$`));
  assert.equal(exitCode, 0);
  assert.deepEqual(await readFakePids(folder), []);
});

test('a refresh replaces old numbers and leaves nothing behind', async () => {
  await saveState(makeState(Date.now() - 90 * MINUTE_MS));
  await fs.writeFile(path.join(folder, 'next.json'), makeState(Date.now(), 40, 50));
  await writeFakeClaude(folder, 'mv next.json .claude.json\nsleep 60');
  const { stdout } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: weekly 40% used, 5-hour 50% used\n$`));
  assert.deepEqual((await readFakePids(folder)).filter(checkIsAlive), []);
  assert.deepEqual(await listLeftFolders(), []);
});

test('without claude installed the old numbers are printed with their age', async () => {
  await saveState(makeState(Date.now() - 125 * MINUTE_MS));
  const { stdout, exitCode } = await start([], temporary).result;
  assert.match(stdout, /\nClaude: weekly 86% used, 5-hour 77% used \(2 hours ago\)\n$/);
  assert.equal(exitCode, 0);
});

test('a broken state file gives "usage unavailable" and exit code 0', async () => {
  await writeFakeClaude(folder, 'exit 0');
  await saveState('{ "cachedUsageUtilization": ');
  const { stdout, stderr, exitCode } = await start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}Claude: usage unavailable\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('Ctrl-C during a refresh stops claude and removes the temporary folder', async () => {
  await saveState(makeState(1000));
  await writeFakeClaude(folder, 'sleep 60');
  const { child, result } = start();
  while ((await readFakePids(folder)).length === 0) await sleep(50);
  child.kill('SIGINT');
  const { stdout, exitCode } = await result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINE}$`));
  assert.equal(exitCode, 130);
  assert.deepEqual((await readFakePids(folder)).filter(checkIsAlive), []);
  assert.deepEqual(await listLeftFolders(), []);
});

test('--version and --help print and exit, and any other argument is an error', async () => {
  assert.equal((await start(['--version']).result).stdout, `${version}\n`);
  assert.match((await start(['--help']).result).stdout, /^Usage: hpbar\n/);
  const { stdout, stderr, exitCode } = await start(['--json']).result;
  assert.equal(stdout, '');
  assert.match(stderr, /^hpbar: unknown argument "--json"/);
  assert.equal(exitCode, 1);
});
