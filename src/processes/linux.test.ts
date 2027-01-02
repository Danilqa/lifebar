import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { makeLinuxProcesses } from './linux';

const NODE_STAT =
  '812 (node-MainThread) S 790 812 790 34816 812 4194304 15003 2210 12 0 1204 311 3 1 20 0 11 0 51234 1073741824 18211 18446744073709551615 1 1 0 0 0 0 0 16781312 134235650 0 0 0 17 2 0 0 0 0 0 0 0 0 0 0 0 0 0';
const KERNEL_STAT =
  '17 (kworker/0:1H-kblockd) I 2 0 0 0 -1 69238880 0 0 0 0 0 40 0 0 0 -20 1 0 31 0 0 18446744073709551615 0 0 0 0 0 0 0 2147483647 0 0 0 0 17 0 0 0 0 0 0 0 0 0 0 0 0 0 0';
const ODD_STAT = NODE_STAT.replace('812 (node-MainThread)', '900 (a) S (b)');

const NODE_STATUS = `Name:\tnode-MainThread
VmPeak:\t 1060868 kB
VmRSS:\t   72844 kB
RssAnon:\t   30000 kB
RssFile:\t   42844 kB
RssShmem:\t       0 kB
VmSwap:\t    1000 kB
Threads:\t11
`;

let folder: string;

beforeEach(async () => {
  folder = await fs.mkdtemp(path.join(os.tmpdir(), 'test-lifebar-'));
});

afterEach(() => fs.rm(folder, { recursive: true, force: true }));

async function writeProcess(pid: number, files: Record<string, string>) {
  await fs.mkdir(path.join(folder, String(pid)));
  for (const [file, text] of Object.entries(files))
    await fs.writeFile(path.join(folder, String(pid), file), text);
}

test('the CPU time, the parent and the name are read, also of a thread of the kernel', async () => {
  await writeProcess(17, { stat: KERNEL_STAT, cmdline: '' });
  await writeProcess(812, { stat: NODE_STAT, cmdline: '/usr/bin/node\0server.js\0' });
  await writeProcess(900, { stat: ODD_STAT, cmdline: 'npm exec @playwright/mcp@latest\0\0' });
  assert.deepEqual(await makeLinuxProcesses(folder).readProcesses(), [
    { pid: 17, parentPid: 2, name: 'kworker', cpuSeconds: 0.4 },
    { pid: 812, parentPid: 790, name: 'node', cpuSeconds: 15.15 },
    { pid: 900, parentPid: 790, name: 'npm', cpuSeconds: 15.15 },
  ]);
});

test('a name without a command line cannot control the terminal either', async () => {
  const stat = NODE_STAT.replace('node-MainThread', '\u001B[2J\u001B]0;a\u0007');
  await writeProcess(812, { stat, cmdline: '\0server.js\0' });
  const [process] = await makeLinuxProcesses(folder).readProcesses();
  assert.equal(process?.name, '[2J]0;a');
});

test('memory is what a process has for itself, also in swap', async () => {
  await writeProcess(17, { stat: KERNEL_STAT, status: 'Name:\tkworker/0:1H-kblockd\n' });
  await writeProcess(812, { stat: NODE_STAT, status: NODE_STATUS });
  const withoutDetails = NODE_STATUS.replace(/^(RssAnon|VmSwap).*\n/gm, '');
  await writeProcess(900, { stat: ODD_STAT, status: withoutDetails });
  assert.deepEqual(
    await makeLinuxProcesses(folder).readMemory(),
    new Map([
      [812, 31000 * 1024],
      [900, 72844 * 1024],
    ]),
  );
});

test('a process that ends while it is read is left out', async () => {
  await writeProcess(812, { stat: NODE_STAT, cmdline: '/usr/bin/node\0' });
  await writeProcess(813, {});
  const processes = await makeLinuxProcesses(folder).readProcesses();
  assert.deepEqual(
    processes.map(({ pid }) => pid),
    [812],
  );
});

test('a folder without processes is an error', () => {
  assert.throws(() => makeLinuxProcesses(folder).readProcesses(), /no processes/);
});
