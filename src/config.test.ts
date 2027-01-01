import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { getBundledCodexFiles, getClaudeStateFile } from './config';

test('the state file is in CLAUDE_CONFIG_DIR when it is set, else in the home folder', () => {
  const inHome = path.join(os.homedir(), '.claude.json');
  assert.equal(
    getClaudeStateFile({ CLAUDE_CONFIG_DIR: '/work/claude' }),
    '/work/claude/.claude.json',
  );
  assert.equal(getClaudeStateFile({ CLAUDE_CONFIG_DIR: '' }), inHome);
  assert.equal(getClaudeStateFile({}), inHome);
});

test('only macOS has a codex inside the ChatGPT app', () => {
  assert.match(getBundledCodexFiles('darwin').join(), /^\/Applications\/ChatGPT\.app\/.+\/codex$/);
  assert.deepEqual(getBundledCodexFiles('linux'), []);
});
