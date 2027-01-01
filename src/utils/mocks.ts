import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { ScreenOutput } from './screen';

export async function writeFakeCommand(
  folder: string,
  name: string,
  script: string,
): Promise<string> {
  const command = path.join(folder, name);
  await fs.rm(path.join(folder, `${name}.pids`), { force: true });
  const lines = [
    '#!/bin/sh',
    'PATH=/usr/bin:/bin',
    `cd '${folder}'`,
    `echo $$ >> ${name}.pids`,
    script,
  ];
  await fs.writeFile(command, `${lines.join('\n')}\n`, { mode: 0o755 });
  return command;
}

export async function readFakePids(folder: string, name: string): Promise<number[]> {
  const pids = await fs.readFile(path.join(folder, `${name}.pids`), 'utf8').catch(() => '');
  return pids.split('\n').filter(Boolean).map(Number);
}

export function checkIsAlive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

export async function waitUntilStopped(folder: string, name: string): Promise<void> {
  while ((await readFakePids(folder, name)).some(checkIsAlive)) await sleep(20);
}

const ESCAPE = '\u001B';
const SEQUENCE = new RegExp(`${ESCAPE}(?:\\[([?0-9;]*))?([A-Za-z78])`, 'y');

export interface FakeTerminal extends ScreenOutput {
  resize: (columns: number, rows: number) => void;
  getLines: () => string[];
  checkIsCursorShown: () => boolean;
  checkHasColour: () => boolean;
}

export function makeFakeTerminal(columns = 80, rows = 24): FakeTerminal {
  const lines = [''];
  let row = 0;
  let column = 0;
  let isCursorShown = true;
  let hasColour = false;
  let isWrapping = true;
  let saved = { height: 0, column: 0 };

  const getTop = () => Math.max(0, lines.length - terminal.rows);
  const goDown = () => {
    row += 1;
    if (row === lines.length) lines.push('');
  };
  const put = (character: string) => {
    if (column === terminal.columns && !isWrapping) column -= 1;
    if (column === terminal.columns) {
      goDown();
      column = 0;
    }
    const line = (lines[row] ?? '').padEnd(column);
    lines[row] = line.slice(0, column) + character + line.slice(column + 1);
    column += 1;
  };
  const control = (values: string, command: string) => {
    const lastColumn = Math.min(column, terminal.columns - 1);
    if (command === 'A') row = Math.max(getTop(), row - Number(values));
    else if (command === 'B') row = Math.min(lines.length - 1, row + Number(values));
    else if (command === 'K' || command === 'J')
      lines[row] = (lines[row] ?? '').slice(0, lastColumn);
    else if (command === '7') saved = { height: row - getTop(), column };
    else if (command === '8') {
      row = getTop() + saved.height;
      column = saved.column;
    } else if (values === '?25') isCursorShown = command === 'h';
    else if (values === '?7') isWrapping = command === 'h';
    else if (command === 'm') hasColour = true;
    else if (!values.startsWith('?')) throw new Error(`No fake for the sequence ${command}.`);
    if (command === 'J') lines.length = row + 1;
  };

  const terminal: FakeTerminal = {
    columns,
    rows,
    write: text => {
      for (let index = 0; index < text.length; index += 1) {
        const character = text.charAt(index);
        SEQUENCE.lastIndex = index;
        const sequence = SEQUENCE.exec(text);
        if (sequence !== null) {
          control(sequence[1] ?? '', sequence[2] ?? '');
          index = SEQUENCE.lastIndex - 1;
        } else if (character === '\r') column = 0;
        else if (character === '\n') goDown();
        else put(character);
      }
    },
    // As tmux does it: a row that became too long goes on in the next one, the cursor stays with its text, and rows under it go first.
    resize: (newColumns, newRows) => {
      const above = lines.slice(0, row);
      const split = (line: string) => line.match(new RegExp(`.{1,${newColumns}}`, 'g')) ?? [''];
      const reflowed = lines.flatMap(split);
      row = above.flatMap(split).length;
      lines.splice(0, lines.length, ...reflowed);
      lines.length = Math.max(row + 1, Math.min(lines.length, newRows));
      Object.assign(terminal, { columns: newColumns, rows: newRows });
    },
    getLines: () => lines.map(line => line.trimEnd()),
    checkIsCursorShown: () => isCursorShown,
    checkHasColour: () => hasColour,
  };
  return terminal;
}
