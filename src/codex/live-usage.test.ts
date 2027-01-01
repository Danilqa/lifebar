import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { version } from '../../package.json';
import { DAY_MS, HOUR_MS } from '../utils/date-time';
import { checkIsAlive, readFakePids, waitUntilStopped, writeFakeCommand } from '../utils/mocks';
import { readLiveUsage } from './live-usage';
import { LOGGED_OUT, makeAnswer, makeCodexScript, printMessage } from './mocks';

const QUICK_MS = 5000;
const LONG_MS = 30_000;
const NUMBERS = [
  [5 * HOUR_MS, 41],
  [7 * DAY_MS, 12],
];

let folder: string;
let requests: string;

before(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
  requests = path.join(folder, 'requests');
});

after(() => fs.rm(folder, { recursive: true, force: true }));

beforeEach(() => fs.rm(requests, { force: true }));

async function read(script: string, giveUpMs = LONG_MS) {
  const command = await writeFakeCommand(folder, 'codex', script);
  const { signal } = new AbortController();
  const startedAtMs = Date.now();
  const windows = await readLiveUsage({ command, signal, giveUpMs });
  return {
    numbers: windows.map(({ lengthMs, usedPercent }) => [lengthMs, usedPercent]),
    tookMs: Date.now() - startedAtMs,
  };
}

async function checkHasStopped() {
  const pids = await readFakePids(folder, 'codex');
  return pids.length > 0 && !pids.some(checkIsAlive);
}

test('codex is asked in its order and left to exit by itself', async () => {
  const { numbers } = await read(makeCodexScript(printMessage(makeAnswer())));
  assert.deepEqual(numbers, NUMBERS);
  const clientInfo = { name: 'lifebar', title: 'lifebar', version };
  assert.deepEqual((await fs.readFile(requests, 'utf8')).split('\n'), [
    JSON.stringify({ id: 1, method: 'initialize', params: { clientInfo } }),
    '{"method":"initialized"}',
    '{"id":2,"method":"account/rateLimits/read"}',
    'closed',
    '',
  ]);
  assert.ok(await checkHasStopped());
});

test('an answer that comes in two chunks is read as one', async () => {
  const answer = makeAnswer();
  const send = `printf '%s' '${answer.slice(0, 50)}'\nsleep 0.3\n${printMessage(answer.slice(50))}`;
  assert.deepEqual((await read(makeCodexScript(send))).numbers, NUMBERS);
});

test('a codex that is logged out has no windows, and nobody waits for more', async () => {
  const { numbers, tookMs } = await read(makeCodexScript(printMessage(LOGGED_OUT)));
  assert.deepEqual(numbers, []);
  assert.ok(tookMs < QUICK_MS);
});

test('a codex that refuses the first message has no windows', async () => {
  const refuse = printMessage('{"id":1,"error":{"code":-32600,"message":"no"}}');
  const { numbers, tookMs } = await read(`${refuse}\ncat > /dev/null`);
  assert.deepEqual(numbers, []);
  assert.ok(tookMs < QUICK_MS);
});

test('a codex that crashes, before or after the first answer, has no windows', async () => {
  for (const script of ['exit 1', makeCodexScript('echo oops >&2\nexit 1')]) {
    const { numbers, tookMs } = await read(script);
    assert.deepEqual(numbers, []);
    assert.ok(tookMs < QUICK_MS);
  }
});

test('a codex that stops listening after its first answer does not crash lifebar', async () => {
  const script = `exec 0<&-\n${printMessage('{"id":1,"result":{}}')}\nsleep 0.3`;
  assert.deepEqual((await read(script)).numbers, []);
});

test('a codex that cannot start has no windows', async () => {
  const { signal } = new AbortController();
  const command = path.join(folder, 'broken');
  await fs.writeFile(command, '#!/missing/interpreter\n', { mode: 0o755 });
  assert.deepEqual(await readLiveUsage({ command, signal, giveUpMs: LONG_MS }), []);
});

test('a codex that never answers and ignores SIGTERM is given up on and stopped', async () => {
  const { numbers } = await read("trap '' TERM\nwhile :; do sleep 0.1; done", 1000);
  assert.deepEqual(numbers, []);
  assert.ok(await checkHasStopped());
});

test('a codex that prints one endless line is given up on', async () => {
  const { numbers } = await read(`exec perl -e 'print "a" x 1e6 while 1'`, 2000);
  assert.deepEqual(numbers, []);
  assert.ok(await checkHasStopped());
});

test('a codex that stays after its answer is stopped with all it started', async () => {
  const stay = `${printMessage(makeAnswer())}\nsleep 60 &\necho $! >> codex.pids\nwait`;
  assert.deepEqual((await read(makeCodexScript(stay))).numbers, NUMBERS);
  assert.equal((await readFakePids(folder, 'codex')).length, 2);
  await waitUntilStopped(folder, 'codex');
});
