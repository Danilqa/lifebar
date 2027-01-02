import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { makeState } from '../claude/mocks';
import { makeAnswer, makeCodexScript, printMessage } from '../codex/mocks';
import { MACHINE_LINES, makeSandbox, TOP_CPU_LINES, TOP_LINES } from '../mocks';
import { makeBatteryReport } from '../power/mocks';
import { MINUTE_MS } from '../utils/date-time';

const CLAUDE_LINE = 'Claude: weekly 86% used, 5-hour 77% used';
const HINT = '[♥♡] Press Enter to close';
const OPEN = new RegExp(`${HINT}$`);
const CLOSED_EMPTY = new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n$`);
const TIMEOUT = { timeout: 60_000 };

let sandbox: Awaited<ReturnType<typeof makeSandbox>>;

beforeEach(async () => {
  sandbox = await makeSandbox();
});

afterEach(() => sandbox.remove());

type Terminal = ReturnType<typeof sandbox.startInTerminal>['terminal'];

const getScreen = (terminal: Terminal) => terminal.getLines().join('\n');

const toShell = (script: string) => (command: string[]) => [
  '/bin/sh',
  '-c',
  script,
  'sh',
  ...command,
];

const saveNext = (weekly: number, fiveHour: number) =>
  fs.writeFile(path.join(sandbox.folder, 'next.json'), makeState(Date.now(), weekly, fiveHour));

test(
  'the view opens under what was there, and Enter leaves only the numbers',
  TIMEOUT,
  async () => {
    await sandbox.writeFake('claude', 'exit 0');
    await sandbox.saveState(makeState(Date.now()));
    const { terminal, waitFor, type, exit } = sandbox.startInTerminal();
    await waitFor(OPEN);
    assert.match(
      getScreen(terminal),
      new RegExp(`^${MACHINE_LINES}\n${CLAUDE_LINE}\n${TOP_LINES}\n\n${HINT}$`),
    );
    assert.equal(terminal.checkIsCursorShown(), false);
    type('\r');
    assert.equal(await exit, 0);
    assert.match(
      getScreen(terminal),
      new RegExp(`^${MACHINE_LINES}\n${CLAUDE_LINE}\n${TOP_LINES}\n$`),
    );
    assert.equal(terminal.checkIsCursorShown(), true);
    assert.deepEqual(await sandbox.readPids('claude'), []);
  },
);

test('numbers that Claude Code saves show in the open view', TIMEOUT, async () => {
  await sandbox.writeFake('claude', 'exit 0');
  await sandbox.saveState(makeState(Date.now()));
  const { waitFor, type, exit } = sandbox.startInTerminal();
  await waitFor(new RegExp(CLAUDE_LINE));
  await sandbox.saveState(makeState(Date.now(), 87, 78));
  await waitFor(/Claude: weekly 87% used, 5-hour 78% used\n/);
  type('q');
  assert.equal(await exit, 0);
  assert.deepEqual(await sandbox.readPids('claude'), []);
});

test('a slow refresh lands in the open view and replaces the old numbers', TIMEOUT, async () => {
  await sandbox.saveState(makeState(Date.now() - 50 * 60 * MINUTE_MS));
  await saveNext(40, 50);
  const waitForTest = 'while [ ! -e go ]; do sleep 0.05; done';
  await sandbox.writeFake('claude', `${waitForTest}\nmv next.json .claude.json\nsleep 60`);
  const answer = `${waitForTest}\n${printMessage(makeAnswer())}`;
  await sandbox.writeFake('codex', makeCodexScript(answer));
  const { terminal, waitFor, type, exit } = sandbox.startInTerminal();
  await waitFor(OPEN);
  assert.match(
    getScreen(terminal),
    new RegExp(`\n${CLAUDE_LINE} \\(2 days ago\\)\nCodex: checking…\n`),
  );
  await fs.writeFile(path.join(sandbox.folder, 'go'), '');
  await waitFor(/\nClaude: weekly 40% used, 5-hour 50% used\n/);
  await waitFor(/\nCodex: weekly 12% used, 5-hour 41% used\n/);
  type('\r');
  assert.equal(await exit, 0);
  await sandbox.assertNothingIsLeft('claude', 'codex');
});

test(
  'a refresh that always fails keeps the old numbers and is not repeated at once',
  TIMEOUT,
  async () => {
    await sandbox.saveState(makeState(Date.now() - 50 * 60 * MINUTE_MS));
    await sandbox.writeFake('claude', 'exit 1');
    await sandbox.writeFake('codex', 'exit 1');
    const { terminal, waitFor, type, exit } = sandbox.startInTerminal();
    await waitFor(/\nCodex: usage unavailable\n/);
    await sleep(4000);
    type('\r');
    assert.equal(await exit, 0);
    const lines = `${CLAUDE_LINE} \\(2 days ago\\)\nCodex: usage unavailable`;
    assert.match(getScreen(terminal), new RegExp(`^${MACHINE_LINES}\n${lines}\n${TOP_LINES}\n$`));
    assert.equal((await sandbox.readPids('claude')).length, 1);
    assert.equal((await sandbox.readPids('codex')).length, 1);
  },
);

for (const [name, exitCode] of [
  ['Ctrl-C', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
] as const) {
  test(`${name} cleans up in the middle of a refresh`, TIMEOUT, async () => {
    await sandbox.saveState(makeState(1000));
    await sandbox.writeFake('claude', 'sleep 60');
    await sandbox.writeFake('codex', "trap '' TERM\nwhile :; do sleep 0.1; done");
    const { terminal, waitFor, type, signal, exit } = sandbox.startInTerminal();
    await waitFor(OPEN);
    while ((await sandbox.readPids('codex')).length === 0) await sleep(50);
    while ((await sandbox.readPids('claude')).length === 0) await sleep(50);
    if (name === 'Ctrl-C') type('\u0003');
    else signal(name);
    assert.equal(await exit, exitCode);
    assert.match(
      getScreen(terminal),
      new RegExp(`^${MACHINE_LINES}\n${CLAUDE_LINE} \\(.+ ago\\)\n${TOP_LINES}\n$`),
    );
    assert.equal(terminal.checkIsCursorShown(), true);
    await sandbox.assertNothingIsLeft('claude', 'codex');
  });
}

test('an error cleans up too', TIMEOUT, async () => {
  const setup = `
    const now = performance.now.bind(performance);
    let frames = 0;
    performance.now = () => {
      if (new Error().stack.includes('drawFrames') && ++frames === 9) throw new Error('no time');
      return now();
    };
  `;
  const { terminal, waitFor, exit } = sandbox.startInTerminal([], { columns: 300, setup });
  await waitFor(OPEN);
  assert.equal(await exit, 1);
  assert.match(getScreen(terminal), new RegExp(`^${MACHINE_LINES}\n[^]*Error: no time`));
  assert.doesNotMatch(getScreen(terminal), new RegExp(HINT));
  assert.equal(terminal.checkIsCursorShown(), true);
});

test('a reading that fails once does not close the view', TIMEOUT, async () => {
  const setup = `
    const { statfs } = fs.promises;
    let calls = 0;
    fs.promises.statfs = async file => {
      calls += 1;
      if (calls === 2) throw new Error('no disk');
      return calls === 1 ? statfs(file) : { bavail: 4242, bsize: 1e9 };
    };
  `;
  const { waitFor, type, exit } = sandbox.startInTerminal([], { setup });
  await waitFor(/Disk: 4242 GB free/);
  type('\r');
  assert.equal(await exit, 0);
});

test('a first reading that fails does not close the view either', TIMEOUT, async () => {
  const setup = `
    const { statfs } = fs.promises;
    let calls = 0;
    fs.promises.statfs = async file => {
      calls += 1;
      if (calls === 1) throw new Error('no disk');
      return statfs(file);
    };
  `;
  const { terminal, waitFor, type, exit } = sandbox.startInTerminal([], { setup });
  await waitFor(OPEN);
  assert.match(getScreen(terminal), /^Battery: /);
  await waitFor(new RegExp(`^${MACHINE_LINES}\n`));
  type('\r');
  assert.equal(await exit, 0);
});

test('the CPU is measured over a whole second, also after a slow ps', TIMEOUT, async () => {
  // Half of the time is idle, in steps of 200 ms: a shorter measure would show 0%.
  const setup = `
    os.cpus = () => {
      const half = Math.floor(performance.now() / 200);
      return [{ times: { user: half, idle: half } }];
    };
  `;
  const { terminal, waitFor, type, exit } = sandbox.startInTerminal([], { setup });
  await waitFor(/^CPU: 50%/);
  await sandbox.writeFake('ps', 'sleep 1.5\nexit 1');
  while ((await sandbox.readPids('ps')).length < 2) {
    assert.match(getScreen(terminal), /^CPU: 50%/);
    await sleep(50);
  }
  type('\r');
  assert.equal(await exit, 0);
});

test('other keys and pasted text do nothing, and Enter after them closes', TIMEOUT, async () => {
  const { terminal, waitFor, type, exit } = sandbox.startInTerminal();
  await waitFor(OPEN);
  type('ls -a\u001B[A\u001BOq');
  type('\u001B[200~ls -q\r\u001B[201~');
  await sleep(1500);
  assert.match(getScreen(terminal), new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n\n${HINT}$`));
  type('abc\r');
  assert.equal(await exit, 0);
  assert.match(getScreen(terminal), CLOSED_EMPTY);
});

test('Enter pressed before the first numbers still leaves them', TIMEOUT, async () => {
  const { terminal, type, exit } = sandbox.startInTerminal([], {
    setup: "process.stdin.once('resume', () => process.stdout.write('open '));",
  });
  while (!getScreen(terminal).includes('open')) await sleep(5);
  type('\r');
  assert.equal(await exit, 0);
  assert.match(getScreen(terminal), CLOSED_EMPTY);
});

test(
  'in a narrow terminal, and while its size changes, no line wraps or is left behind',
  TIMEOUT,
  async () => {
    const { terminal, waitFor, resize, type, exit } = sandbox.startInTerminal([], { columns: 20 });
    await waitFor(/\n[♥♡] Press Enter to cl…$/);
    const getWidest = () => Math.max(...terminal.getLines().map(line => line.length));
    assert.equal(getWidest(), 20);
    assert.match(getScreen(terminal), /^CPU: .{14}…\nBattery: 100%, plug…\n\nTop CPU\n/);
    resize(60, 24);
    await waitFor(OPEN);
    assert.match(getScreen(terminal), new RegExp(`^${MACHINE_LINES}\n${TOP_LINES}\n\n${HINT}$`));
    resize(12, 24);
    await waitFor(/\n[♥♡] Press Ent…$/);
    assert.equal(getWidest(), 12);
    type('\r');
    assert.equal(await exit, 0);
    assert.equal(getWidest(), 12);
  },
);

test(
  'a lower terminal loses the processes and the empty line, never the hint',
  TIMEOUT,
  async () => {
    const { terminal, waitFor, resize, type, exit } = sandbox.startInTerminal([], { rows: 8 });
    await waitFor(OPEN);
    const numbers = `^${MACHINE_LINES}\n`;
    assert.match(getScreen(terminal), new RegExp(`${numbers}${TOP_CPU_LINES}\n\n${HINT}$`));
    resize(80, 4);
    await waitFor(new RegExp(`free\n.*always\n\n${HINT}$`));
    resize(80, 3);
    await waitFor(new RegExp(`free\n.*always\n${HINT}$`));
    type('\r');
    assert.equal(await exit, 0);
    assert.match(getScreen(terminal), /always\n$/);
  },
);

test('a new charger state and new processes show in the open view', TIMEOUT, async () => {
  const { terminal, waitFor, type, exit } = sandbox.startInTerminal();
  await waitFor(OPEN);
  await sandbox.writeFile('battery', makeBatteryReport('57%; discharging; 4:31', 'Battery Power'));
  await sandbox.writeFake('ps', "echo '7 1 5:00.00 /usr/bin/make'");
  await waitFor(/\nBattery: 57%, unplugged \| Awake: always\n/);
  await waitFor(/\nTop CPU\n *\d+% +\d+\.\d cores +make\n\nTop RAM\n877 MB +2× claude\n/);
  await sandbox.writeFake('ps', 'exit 1');
  await sandbox.writeFake('pmset', 'exit 1');
  await sleep(6000);
  assert.match(getScreen(terminal), /\nBattery: 57%, unplugged[^]* cores +make\n/);
  type('\r');
  assert.equal(await exit, 0);
});

test('NO_COLOR takes the colours away', TIMEOUT, async () => {
  for (const [env, hasColour] of [
    [{}, true],
    [{ NO_COLOR: '1' }, false],
  ] as const) {
    const { terminal, waitFor, type, exit } = sandbox.startInTerminal([], { env });
    await waitFor(OPEN);
    type('\r');
    await exit;
    assert.equal(terminal.checkHasColour(), hasColour);
  }
});

const startInBash = async () => {
  const bash = ['/bin/bash', '--norc', '--noprofile', '--noediting', '-i', '-s'];
  const session = sandbox.startInTerminal([], {
    env: { PS1: '> ' },
    wrap: command => [...bash, ...command],
  });
  await session.waitFor(/>$/);
  session.type('"$@"\r');
  await session.waitFor(OPEN);
  session.type('\u001A');
  await session.waitFor(/Stopped[^]*>$/);
  return session;
};

test(
  'Ctrl-Z gives the terminal back to the shell, and fg opens the view again',
  TIMEOUT,
  async () => {
    const { terminal, waitFor, type, exit } = await startInBash();
    assert.equal(terminal.checkIsCursorShown(), true);
    assert.doesNotMatch(getScreen(terminal), new RegExp(HINT));
    type('echo typed\r');
    await waitFor(/\n> echo typed\ntyped\n>$/);
    type('fg\r');
    await waitFor(OPEN);
    assert.equal(terminal.checkIsCursorShown(), false);
    type('\r');
    await waitFor(/46 MB +npm\n>$/);
    assert.equal(terminal.checkIsCursorShown(), true);
    type('exit 7\r');
    assert.equal(await exit, 7);
  },
);

test('a stopped view that is killed ends', TIMEOUT, async () => {
  const { waitFor, type } = await startInBash();
  type('pid=$(jobs -p); kill %1; while kill -0 $pid; do /bin/sleep 0.1; done; echo gone\r');
  await waitFor(/\ngone\n/);
});

test('a resize while the view is stopped is seen after fg', TIMEOUT, async () => {
  const { waitFor, type, resize } = await startInBash();
  resize(20, 24);
  type('fg\r');
  await waitFor(/\nCPU: .{14}…\nBattery: .{10}…\n\nTop CPU\n[^]*\n\n[♥♡] Press Enter to cl…$/);
});

test('--once, a pipe and a dumb terminal print once and exit', TIMEOUT, async () => {
  const starts = [
    sandbox.startInTerminal(['--once']),
    sandbox.startInTerminal([], { env: { TERM: 'dumb' } }),
    sandbox.startInTerminal([], { wrap: toShell('"$@" | /bin/cat') }),
    sandbox.startInTerminal([], { wrap: toShell('"$@" < /dev/null') }),
  ];
  for (const { terminal, exit } of starts) {
    assert.equal(await exit, 0);
    assert.match(getScreen(terminal), CLOSED_EMPTY);
  }
});
