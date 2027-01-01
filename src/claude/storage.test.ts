import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { makeState } from './mocks';
import { makeSavedUsageReader } from './storage';

let folder: string;
let stateFile: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
  stateFile = path.join(folder, 'state.json');
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

test('a file that did not change is not read again', async t => {
  await fs.writeFile(stateFile, makeState(1000));
  const readSaved = makeSavedUsageReader(stateFile);
  const readFile = t.mock.method(fs, 'readFile');
  const first = await readSaved();
  assert.equal(first?.fetchedAtMs, 1000);
  assert.equal(await readSaved(), first);
  assert.equal(readFile.mock.callCount(), 1);
});

test('a file that is replaced or written over gives its new numbers', async () => {
  await fs.writeFile(stateFile, makeState(1000));
  const readSaved = makeSavedUsageReader(stateFile);
  await readSaved();
  await fs.writeFile(`${stateFile}.new`, makeState(2000));
  await fs.rename(`${stateFile}.new`, stateFile);
  assert.equal((await readSaved())?.fetchedAtMs, 2000);
  await fs.writeFile(stateFile, makeState(33_000));
  assert.equal((await readSaved())?.fetchedAtMs, 33_000);
});

test('a missing file has no numbers, until it is there', async () => {
  const readSaved = makeSavedUsageReader(stateFile);
  assert.equal(await readSaved(), null);
  await fs.writeFile(stateFile, makeState(1000));
  assert.equal((await readSaved())?.fetchedAtMs, 1000);
});
