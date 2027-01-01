import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeFakeTerminal } from './mocks';
import { makeScreen } from './screen';

const PROMPT = ['$ ls', 'file', '$ lifebar'];

function openTerminal(columns?: number, rows?: number) {
  const terminal = makeFakeTerminal(columns, rows);
  terminal.write(`${PROMPT.join('\r\n')}\r\n`);
  return terminal;
}

function open(columns?: number, rows?: number) {
  const terminal = openTerminal(columns, rows);
  return { terminal, screen: makeScreen(terminal) };
}

test('the lines are drawn again in their place, and only the changed ones are written', t => {
  const { terminal, screen } = open();
  screen.draw(['CPU: 10%', 'Claude: 5%', 'end']);
  assert.equal(terminal.checkIsCursorShown(), false);
  const write = t.mock.method(terminal, 'write');
  screen.draw(['CPU: 9%', 'Claude: 5%', 'done']);
  assert.deepEqual(terminal.getLines(), [...PROMPT, 'CPU: 9%', 'Claude: 5%', 'done']);
  assert.equal(write.mock.callCount(), 1);
  assert.doesNotMatch(String(write.mock.calls[0]?.arguments[0]), /Claude/);
  screen.draw(['CPU: 9%', 'Claude: 5%', 'done']);
  assert.equal(write.mock.callCount(), 1);
});

test('a new number of lines leaves nothing of the old ones', () => {
  const { terminal, screen } = open();
  screen.draw(['one', 'two', 'three']);
  screen.draw(['one', 'four']);
  assert.deepEqual(terminal.getLines(), [...PROMPT, 'one', 'four']);
});

test('closing leaves the given lines, a visible cursor and the next line for the prompt', () => {
  const { terminal, screen } = open();
  screen.draw(['CPU: 10%', '', 'animation', 'hint']);
  screen.close(['CPU: 10%']);
  terminal.write('$ ');
  assert.deepEqual(terminal.getLines(), [...PROMPT, 'CPU: 10%', '$']);
  assert.equal(terminal.checkIsCursorShown(), true);
});

test('at the bottom of the terminal, and in one with too few rows, nothing scrolls away', () => {
  const { terminal, screen } = open(80, 3);
  for (const number of [1, 2, 3, 4])
    screen.draw(['a', 'b', 'c', 'd'].map(name => `${name}${number}`));
  assert.deepEqual(terminal.getLines(), [...PROMPT, 'a4', 'b4', 'c4']);
});

test('lines are cut to the width, also while they change', () => {
  const { terminal, screen } = open(10);
  screen.draw(['0123456789', '0123456789A', '012']);
  screen.draw(['9876543210', '9876543210A', '0']);
  assert.deepEqual(terminal.getLines(), [...PROMPT, '9876543210', '987654321…', '0']);
});

test('after the terminal reflows the lines, only the new ones are left', () => {
  const { terminal, screen } = open(40);
  const lines = ['x'.repeat(40), 'y'.repeat(30), 'end'];
  screen.draw(lines);
  terminal.resize(12, 24);
  screen.draw(lines);
  const cut = [`${'x'.repeat(11)}…`, `${'y'.repeat(11)}…`, 'end'];
  assert.deepEqual(terminal.getLines(), [...PROMPT, ...cut]);
  terminal.resize(40, 24);
  screen.draw(lines);
  assert.deepEqual(terminal.getLines(), [...PROMPT, ...lines]);
});

test('closing right after a resize leaves no remains', () => {
  const { terminal, screen } = open(40);
  screen.draw(['x'.repeat(40), 'hint']);
  terminal.resize(12, 24);
  screen.close(['x'.repeat(40)]);
  assert.deepEqual(terminal.getLines(), [...PROMPT, `${'x'.repeat(11)}…`, '']);
});

test('a frame drawn before lifebar learns of a lower terminal does not move the lines', () => {
  const terminal = openTerminal();
  const lines = ['CPU: 10%', 'Claude: 5%', '', 'beat'];
  const stale = { columns: 80, rows: 24, write: terminal.write };
  const screen = makeScreen(stale);
  screen.draw(lines);
  terminal.resize(80, 4);
  screen.draw([...lines.slice(0, 3), 'BEAT']);
  stale.rows = 4;
  screen.draw(lines);
  assert.deepEqual(terminal.getLines(), [...PROMPT, ...lines]);
});

test('a terminal that does not tell its size gets the usual one', () => {
  const terminal = openTerminal();
  const unsized = { columns: 0, rows: 0, write: terminal.write };
  makeScreen(unsized).draw(['x'.repeat(81)]);
  assert.equal(terminal.getLines().at(-1), `${'x'.repeat(79)}…`);
});
