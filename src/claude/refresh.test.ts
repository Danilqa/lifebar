import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkIsAlive, makeState, readFakePids, writeFakeClaude } from './mocks';
import { refreshUsage } from './refresh';
import { readSavedUsage } from './storage';

const LONG_MS = 30_000;

let folder: string;
let stateFile: string;
let newAtMs: number;

before(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-hpbar-'));
  stateFile = path.join(folder, 'state.json');
});

after(() => fs.rm(folder, { recursive: true, force: true }));

beforeEach(async () => {
  await fs.writeFile(stateFile, makeState(1000));
  newAtMs = Date.now();
  await fs.writeFile(path.join(folder, 'next.json'), makeState(newAtMs, 40, 50));
});

async function waitUntilStopped() {
  while ((await readFakePids(folder)).some(checkIsAlive)) await sleep(20);
}

async function refresh(command: string, giveUpMs = LONG_MS) {
  const saved = await readSavedUsage(stateFile);
  const { signal } = new AbortController();
  return refreshUsage({ stateFile, saved, signal, command, giveUpMs });
}

test('the new numbers are returned as soon as they are saved, and claude is stopped', async () => {
  const claude = await writeFakeClaude(
    folder,
    'sleep 60 &\necho $! >> pids\nmv next.json state.json\nwait',
  );
  const startedAtMs = Date.now();
  const usage = await refresh(claude);
  assert.equal(usage?.fetchedAtMs, newAtMs);
  assert.equal(usage.weekly?.usedPercent, 40);
  assert.ok(Date.now() - startedAtMs < LONG_MS);
  const pids = await readFakePids(folder);
  assert.equal(pids.length, 2);
  assert.deepEqual(pids.filter(checkIsAlive), []);
});

test('numbers saved right before claude exits are not missed', async () => {
  const claude = await writeFakeClaude(folder, 'mv next.json state.json');
  assert.equal((await refresh(claude))?.fetchedAtMs, newAtMs);
});

test('a claude that exits without new numbers gives the saved ones at once', async () => {
  const claude = await writeFakeClaude(folder, 'exit 0');
  const startedAtMs = Date.now();
  assert.equal((await refresh(claude))?.fetchedAtMs, 1000);
  assert.ok(Date.now() - startedAtMs < LONG_MS);
});

test('a claude that never answers and ignores SIGTERM is given up on and stopped', async () => {
  const claude = await writeFakeClaude(folder, "trap '' TERM\nwhile :; do sleep 0.1; done");
  assert.equal((await refresh(claude, 2000))?.fetchedAtMs, 1000);
  const pids = await readFakePids(folder);
  assert.equal(pids.length, 1);
  assert.deepEqual(pids.filter(checkIsAlive), []);
});

test('without claude installed the saved numbers are used', async () => {
  assert.equal((await refresh(path.join(folder, 'missing')))?.fetchedAtMs, 1000);
});

test('a file that breaks during the refresh gives the saved numbers', async () => {
  const claude = await writeFakeClaude(folder, "echo '{' > state.json");
  assert.equal((await refresh(claude))?.fetchedAtMs, 1000);
});

test('a file that is half-written at first does not pass its old numbers off as new', async () => {
  await fs.writeFile(stateFile, '{');
  await fs.writeFile(path.join(folder, 'old.json'), makeState(1000));
  const claude = await writeFakeClaude(
    folder,
    'mv old.json state.json\nsleep 1\nmv next.json state.json',
  );
  assert.equal((await refresh(claude))?.fetchedAtMs, newAtMs);
});

test('old numbers that become readable during a failed refresh are used', async () => {
  await fs.writeFile(stateFile, '{');
  await fs.writeFile(path.join(folder, 'old.json'), makeState(1000));
  const claude = await writeFakeClaude(folder, 'mv old.json state.json');
  assert.equal((await refresh(claude))?.fetchedAtMs, 1000);
});

test(
  'what claude started is stopped, even when claude itself has exited',
  { timeout: 9000 },
  async () => {
    await refresh(await writeFakeClaude(folder, 'sleep 60 &\necho $! >> pids'));
    assert.equal((await readFakePids(folder)).length, 2);
    await waitUntilStopped();
  },
);

test(
  'what claude started is stopped, even when it ignores SIGTERM',
  { timeout: 9000 },
  async () => {
    const child = "(trap '' TERM; while :; do sleep 0.1; done) &\necho $! >> pids";
    await refresh(await writeFakeClaude(folder, `${child}\nwait`), 1000);
    assert.equal((await readFakePids(folder)).length, 2);
    await waitUntilStopped();
  },
);
