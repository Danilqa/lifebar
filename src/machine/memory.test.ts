import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseVmStat } from './memory';

const REPORT = `Mach Virtual Memory Statistics: (page size of 16384 bytes)
Pages free:                                   352243.
Pages active:                                1010539.
Pages inactive:                               959759.
Pages speculative:                             50504.
Pages throttled:                                   0.
Pages wired down:                             276269.
Pages purgeable:                               11594.
"Translation faults":                     7249459981.
Pages copy-on-write:                       245059452.
File-backed pages:                            636649.
Anonymous pages:                             1384153.
Pages stored in compressor:                  1473363.
Pages occupied by compressor:                 451541.
Swapouts:                                     559351.
`;

test('used memory is what Activity Monitor counts', () => {
  assert.equal(parseVmStat(REPORT), (1384153 - 11594 + 276269 + 451541) * 16384);
});

test('the page size comes from the header', () => {
  const report = REPORT.replace('16384', '4096');
  assert.equal(parseVmStat(report), (1384153 - 11594 + 276269 + 451541) * 4096);
});

test('a report without a needed line is an error, not a wrong number', () => {
  assert.throws(() => parseVmStat(REPORT.replace('Pages wired down', 'Pages wired')), /wired down/);
});
