import { isDeepStrictEqual } from 'node:util';
import {
  CLEAR_BELOW,
  CLEAR_TO_LINE_END,
  cutToWidth,
  getWidth,
  HIDE_CURSOR,
  moveDown,
  moveUp,
  RESTORE_CURSOR,
  SAVE_CURSOR,
  SHOW_CURSOR,
  TO_LINE_START,
  WRAP_OFF,
  WRAP_ON,
} from './ansi';

const USUAL_COLUMNS = 80;
const USUAL_ROWS = 24;

export interface ScreenOutput {
  columns: number;
  rows: number;
  write: (text: string) => unknown;
}

export interface Screen {
  draw: (lines: string[]) => void;
  close: (lines: string[]) => void;
  forget: () => void;
}

interface Drawn {
  lines: string[];
  columns: number;
  rows: number;
}

export function makeScreen(output: ScreenOutput): Screen {
  let drawn: Drawn | null = null;

  const getSize = () => ({
    columns: output.columns || USUAL_COLUMNS,
    rows: output.rows || USUAL_ROWS,
  });

  const write = (text: string) => output.write(`${WRAP_OFF}${text}${WRAP_ON}`);

  const drawAll = (lines: string[]) => {
    const last = lines.length - 1;
    // Clearing from the top left corner would make tmux push the whole screen into its history.
    const cleared = lines.map(
      (line, row) => `${row === last && row > 0 ? CLEAR_BELOW : CLEAR_TO_LINE_END}${line}`,
    );
    return `${HIDE_CURSOR}${TO_LINE_START}${cleared.join('\r\n')}${moveUp(last)}${TO_LINE_START}`;
  };

  const drawChanges = (before: string[], lines: string[], columns: number) => {
    const changes = lines.map((line, row) => {
      if (line === before[row]) return '';
      const clear = getWidth(line) < columns ? CLEAR_TO_LINE_END : '';
      return `${moveDown(row)}${line}${clear}${RESTORE_CURSOR}`;
    });
    // In a terminal that has just become lower a move down stops early: a move up by the same number would end too high.
    return `${SAVE_CURSOR}${changes.join('')}`;
  };

  return {
    draw: allLines => {
      const { columns, rows } = getSize();
      const lines = allLines.slice(0, rows).map(line => cutToWidth(line, columns));
      const isSamePlace =
        drawn?.columns === columns && drawn.rows === rows && drawn.lines.length === lines.length;
      if (drawn === null || !isSamePlace) write(drawAll(lines));
      else if (!isDeepStrictEqual(drawn.lines, lines)) {
        write(drawChanges(drawn.lines, lines, columns));
      }
      drawn = { lines, columns, rows };
    },
    close: lines => {
      const { columns } = getSize();
      const rows = lines.map(line => `${CLEAR_TO_LINE_END}${cutToWidth(line, columns)}\r\n`);
      const clear = rows.length === 0 ? '' : CLEAR_BELOW;
      write(`${TO_LINE_START}${rows.join('')}${clear}${SHOW_CURSOR}`);
      drawn = null;
    },
    forget: () => {
      drawn = null;
    },
  };
}
