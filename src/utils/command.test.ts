import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { findCommand, readOutput } from './command';

let folder: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

async function write(file: string, mode = 0o755) {
  const target = path.join(folder, file);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, '', { mode });
  return target;
}

const toSearchPath = (...names: string[]) =>
  names.map(name => path.join(folder, name)).join(path.delimiter);

test('the first folder of PATH with the command wins', async () => {
  const first = await write('b/tool');
  await write('c/tool');
  assert.equal(await findCommand('tool', toSearchPath('missing', 'b', 'c')), first);
});

test('a folder, a file that is not executable and a broken link are passed over', async () => {
  await fs.mkdir(path.join(folder, 'a/tool'), { recursive: true });
  await write('b/tool', 0o644);
  await fs.mkdir(path.join(folder, 'c'));
  await fs.symlink(path.join(folder, 'gone'), path.join(folder, 'c/tool'));
  assert.equal(await findCommand('tool', toSearchPath('a', 'b', 'c')), null);
  const last = await write('d/tool');
  assert.equal(await findCommand('tool', toSearchPath('a', 'b', 'c', 'd')), last);
});

test('another known folder is used only when PATH has no such command', async () => {
  const other = await write('app/tool');
  assert.equal(await findCommand('tool', toSearchPath('bin'), path.dirname(other)), other);
  const inPath = await write('bin/tool');
  assert.equal(await findCommand('tool', toSearchPath('bin'), path.dirname(other)), inPath);
});

test('without PATH nothing is found', async () => {
  assert.equal(await findCommand('bin/lifebar.js', undefined), null);
  assert.equal(await findCommand('bin/lifebar.js', ''), null);
});

test('a command prints names as they are, whatever the language of the terminal', async () => {
  assert.match(await readOutput('/usr/bin/env'), /^LC_ALL=en_US\.UTF-8$/m);
});
