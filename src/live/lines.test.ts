import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeUsage, NOW_MS } from '../usage/mocks';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { getLastLines, getLiveLines } from './lines';
import type { LiveState } from './types';

const plain: Paint = (_colour, text) => text;
const MACHINE = 'CPU: 27% | RAM: 35/48 GB | Disk: 17 GB free';
const CLAUDE = 'Claude: weekly 86% used, 5-hour 77% used';

const makeState = (claudeAgeMs: number): LiveState => ({
  vitals: {
    cpuPercent: 27,
    memory: { usedBytes: 35 * 1024 ** 3, totalBytes: 48 * 1024 ** 3 },
    diskFreeBytes: 17e9,
  },
  usages: [
    {
      tool: 'Claude',
      usage: makeUsage({ fetchedAtMs: NOW_MS - claudeAgeMs }),
      isChecking: false,
    },
    { tool: 'Codex', usage: null, isChecking: true },
  ],
});

test('the heartbeat and the hint stand under the numbers', () => {
  assert.deepEqual(getLiveLines(makeState(0), NOW_MS, 0, plain), [
    MACHINE,
    CLAUDE,
    'Codex: checking…',
    '',
    '♥ /\\________/\\________/\\__',
    'Press Enter to close',
  ]);
});

test('the hint is dim', () => {
  const lines = getLiveLines(makeState(0), NOW_MS, 0, (colour, text) => `<${colour}>${text}</>`);
  assert.equal(lines.at(-1), '<dim>Press Enter to close</>');
});

test('an age appears only over 5 minutes', () => {
  const getClaude = (ageMs: number) => getLiveLines(makeState(ageMs), NOW_MS, 0, plain)[1];
  assert.equal(getClaude(5 * MINUTE_MS), CLAUDE);
  assert.equal(getClaude(5 * MINUTE_MS + 1), `${CLAUDE} (5 minutes ago)`);
});

test('a line still without numbers is not left behind', () => {
  assert.deepEqual(getLastLines(makeState(0), NOW_MS, plain), [MACHINE, CLAUDE]);
  assert.deepEqual(getLastLines({ vitals: null, usages: [] }, NOW_MS, plain), []);
});
