import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { version } from '../package.json';
import { makeState } from './claude/mocks';
import { LOGGED_OUT, makeAnswer, makeCodexScript, printMessage } from './codex/mocks';
import { MACHINE_LINES, makeSandbox, TOP_LINES, VITALS_LINE } from './mocks';
import { MINUTE_MS } from './utils/date-time';
import { checkIsAlive } from './utils/mocks';

const CODEX_LINE = 'Codex: weekly 12% used, 5-hour 41% used\n';

let sandbox: Awaited<ReturnType<typeof makeSandbox>>;

beforeEach(async () => {
  sandbox = await makeSandbox();
});

afterEach(() => sandbox.remove());

const waitFor = (file: string) => `while [ ! -e ${file} ]; do sleep 0.05; done`;

test('without claude and codex only the machine line is printed', async () => {
  const { stdout, stderr, exitCode } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('settings left behind by removed tools give no lines', async () => {
  await sandbox.saveState(makeState(Date.now()));
  await fs.mkdir(path.join(sandbox.folder, '.codex'));
  await fs.writeFile(path.join(sandbox.folder, '.codex', 'auth.json'), '{}');
  await sandbox.writeFake('codex', 'exit 0');
  await fs.chmod(path.join(sandbox.folder, 'codex'), 0o644);
  const { stdout, stderr } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n$`));
  assert.equal(stderr, '');
});

test('claude without a state file gives no line', async () => {
  await sandbox.writeFake('claude', 'exit 0');
  assert.match(
    (await sandbox.start().result).stdout,
    new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n$`),
  );
  assert.deepEqual(await sandbox.readPids('claude'), []);
});

test('the ChatGPT app is looked in when PATH has no codex', async () => {
  await sandbox.start().result;
  const hidden = await fs.readFile(path.join(sandbox.folder, 'hidden'), 'utf8');
  assert.match(hidden, /^\/Applications\/ChatGPT\.app\/.+\/codex\n$/);
});

test('new numbers are printed without starting claude, and a pipe gets no colours', async () => {
  await sandbox.writeFake('claude', 'exit 0');
  await sandbox.saveState(makeState(Date.now()));
  const { stdout, exitCode } = await sandbox.start().result;
  assert.match(
    stdout,
    new RegExp(`^${MACHINE_LINES}\nClaude: weekly 86% used, 5-hour 77% used\n${TOP_LINES}\n$`),
  );
  assert.equal(exitCode, 0);
  assert.deepEqual(await sandbox.readPids('claude'), []);
});

test('a refresh replaces old numbers and leaves nothing behind', async () => {
  await sandbox.saveState(makeState(Date.now() - 90 * MINUTE_MS));
  await fs.writeFile(path.join(sandbox.folder, 'next.json'), makeState(Date.now(), 40, 50));
  await sandbox.writeFake('claude', 'mv next.json .claude.json\nsleep 60');
  const { stdout } = await sandbox.start().result;
  assert.match(
    stdout,
    new RegExp(`^${MACHINE_LINES}\nClaude: weekly 40% used, 5-hour 50% used\n${TOP_LINES}\n$`),
  );
  await sandbox.assertNothingIsLeft('claude');
});

test('a failed refresh prints the old numbers with their age', async () => {
  await sandbox.writeFake('claude', 'exit 1');
  await sandbox.saveState(makeState(Date.now() - 125 * MINUTE_MS));
  const { stdout, exitCode } = await sandbox.start().result;
  assert.match(stdout, /\nClaude: weekly 86% used, 5-hour 77% used \(2 hours ago\)\n\nTop CPU\n/);
  assert.equal(exitCode, 0);
});

test('a broken state file gives "usage unavailable" and exit code 0', async () => {
  await sandbox.writeFake('claude', 'exit 0');
  await sandbox.saveState('{ "cachedUsageUtilization": ');
  const { stdout, stderr, exitCode } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\nClaude: usage unavailable\n${TOP_LINES}\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('codex alone gives its line', async () => {
  await sandbox.writeFake('codex', makeCodexScript(printMessage(makeAnswer())));
  const { stdout, stderr, exitCode } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n${CODEX_LINE}${TOP_LINES}\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
  await sandbox.assertNothingIsLeft('codex');
});

test('a codex that is logged out gives "usage unavailable", and its errors are not shown', async () => {
  const script = makeCodexScript(`echo oops >&2\n${printMessage(LOGGED_OUT)}`);
  await sandbox.writeFake('codex', script);
  const { stdout, stderr, exitCode } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\nCodex: usage unavailable\n${TOP_LINES}\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('lifebar exits after the last line, even when something still holds the output of codex', async () => {
  const hold = `perl -MPOSIX -e 'setsid; open F, ">held"; exec "sleep 20"' &\necho $! > holder.pids`;
  const answer = `${hold}\n${waitFor('held')}\n${printMessage(makeAnswer())}`;
  await sandbox.writeFake('codex', makeCodexScript(answer));
  const { stdout } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n${CODEX_LINE}${TOP_LINES}\n$`));
  const [holder = NaN] = await sandbox.readPids('holder');
  assert.ok(checkIsAlive(holder));
  process.kill(holder);
});

test('claude and codex run at the same time, and the Claude line still comes first', async () => {
  await sandbox.saveState(makeState(1000));
  await fs.writeFile(path.join(sandbox.folder, 'next.json'), makeState(Date.now(), 40, 50));
  await sandbox.writeFake(
    'claude',
    `touch claude.started\n${waitFor('codex.done')}\nmv next.json .claude.json`,
  );
  const answer = `${printMessage(makeAnswer())}\ntouch codex.done`;
  await sandbox.writeFake('codex', `${waitFor('claude.started')}\n${makeCodexScript(answer)}`);
  const { stdout } = await sandbox.start().result;
  const claudeLine = 'Claude: weekly 40% used, 5-hour 50% used\n';
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n${claudeLine}${CODEX_LINE}${TOP_LINES}\n$`));
  await sandbox.assertNothingIsLeft('claude', 'codex');
});

test('Ctrl-C stops claude and codex and removes their temporary folders', async () => {
  await sandbox.saveState(makeState(1000));
  await sandbox.writeFake('claude', 'sleep 60');
  await sandbox.writeFake('codex', "trap '' TERM\nwhile :; do sleep 0.1; done");
  const { child, result } = sandbox.start();
  for (const name of ['claude', 'codex']) {
    while ((await sandbox.readPids(name)).length === 0) await sleep(50);
  }
  child.kill('SIGINT');
  const { stdout, exitCode } = await result;
  assert.match(stdout, new RegExp(`^${MACHINE_LINES}\n$`));
  assert.equal(exitCode, 130);
  await sandbox.assertNothingIsLeft('claude', 'codex');
});

test('on Linux the processes come from /proc, and without a battery there is no line of it', async () => {
  await sandbox.writeLinuxProcess(812, '/usr/bin/node\0server.js\0', 100, 3_000_000);
  await sandbox.writeLinuxProcess(813, 'npm exec tool\0', 50, 2048);
  const { stdout, stderr } = await sandbox.start([], 'linux').result;
  const top = String.raw`Top CPU\n *\d+% +\d\.\d cores  node\n *\d+% +\d\.\d cores  npm`;
  const memory = String.raw`Top RAM\n2\.9 GB  node\n  2 MB  npm`;
  assert.match(stdout, new RegExp(`^${VITALS_LINE}\n\n${top}\n\n${memory}\n$`));
  assert.equal(stderr, '');
});

test('a machine whose processes and battery cannot be read still gets its first line', async () => {
  for (const name of ['pmset', 'ps', 'top']) await sandbox.writeFake(name, 'exit 1');
  const { stdout, stderr, exitCode } = await sandbox.start().result;
  assert.match(stdout, new RegExp(`^${VITALS_LINE}\n$`));
  assert.equal(stderr, '');
  assert.equal(exitCode, 0);
});

test('--version and --help print and exit, and any other argument is an error', async () => {
  assert.equal((await sandbox.start(['--version']).result).stdout, `${version}\n`);
  assert.match((await sandbox.start(['--help']).result).stdout, /^Usage: lifebar\n/);
  const { stdout, stderr, exitCode } = await sandbox.start(['--json']).result;
  assert.equal(stdout, '');
  assert.match(stderr, /^lifebar: unknown argument "--json"/);
  assert.equal(exitCode, 1);
});
