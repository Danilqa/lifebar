import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getProcessName } from './name';

const NAMES = {
  '/usr/libexec/logd': 'logd',
  '/opt/tools/My Tool': 'My Tool',
  '/opt/claude-code/bin/claude.exe': 'claude',
  '/Applications/Foo.app/Contents/Helpers/Foo Helper.app/Contents/MacOS/Foo Helper': 'Foo',
  'npm exec @playwright/mcp@latest': 'npm',
  './server --port 80': 'server',
  '/opt/google/chrome/chrome --type=renderer --dir=/home/a/b': 'chrome',
  '-zsh': 'zsh',
  '(node)': 'node',
  'postgres: walwriter ': 'postgres',
  'sshd: /usr/sbin/sshd -D [listener]': 'sshd',
  '/opt/worker -u ann /home/ann/key': 'worker',
  '/home/ann/.exe': '',
  '/home/ann/-': '',
  '/': '',
  '\u001B[31mred\u0007': '[31mred',
  '': '',
};

test('a name comes from the app, the file or the first word', () => {
  for (const [title, name] of Object.entries(NAMES)) assert.equal(getProcessName(title), name);
});
