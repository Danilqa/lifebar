import { stripVTControlCharacters } from 'node:util';

const ESCAPE = '\u001B';

export const TO_LINE_START = '\r';
export const CLEAR_TO_LINE_END = `${ESCAPE}[K`;
export const CLEAR_BELOW = `${ESCAPE}[J`;
export const SAVE_CURSOR = `${ESCAPE}7`;
export const RESTORE_CURSOR = `${ESCAPE}8`;
export const WRAP_OFF = `${ESCAPE}[?7l`;
export const WRAP_ON = `${ESCAPE}[?7h`;
export const HIDE_CURSOR = `${ESCAPE}[?25l`;
export const SHOW_CURSOR = `${ESCAPE}[?25h`;

export const MARK_PASTES = `${ESCAPE}[?2004h`;
export const LEAVE_PASTES = `${ESCAPE}[?2004l`;

export const moveUp = (rows: number) => (rows === 0 ? '' : `${ESCAPE}[${rows}A`);
export const moveDown = (rows: number) => (rows === 0 ? '' : `${ESCAPE}[${rows}B`);

const STYLE = new RegExp(`(${ESCAPE}\\[[0-9;]*m)`);

const checkIsStyle = (part: string) => part.startsWith(ESCAPE);

export const dropControlCharacters = (text: string) => text.replace(/\p{C}/gu, '');

const WIDE =
  /[\p{Emoji_Presentation}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\uFF01-\uFF60]/gu;

export const getWidth = (text: string) =>
  stripVTControlCharacters(text).replace(/\p{M}/gu, '').replace(WIDE, '##').replace(/./gsu, '#')
    .length;

export function cutToWidth(text: string, columns: number): string {
  if (getWidth(text) <= columns) return text;
  let left = columns - 1;
  const kept = text.split(STYLE).map(part => {
    if (checkIsStyle(part)) return part;
    let piece = '';
    for (const character of part) {
      left -= getWidth(character);
      if (left < 0) break;
      piece += character;
    }
    return piece;
  });
  return `${kept.join('')}…`;
}
