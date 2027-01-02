import { getMachineLines, getTopSections } from '../readings';
import { formatCheckingLine, formatUsageLine } from '../usage/usage-line';
import type { Paint } from '../utils/colour';
import { MINUTE_MS } from '../utils/date-time';
import { drawHeart } from './heartbeat';
import type { LiveState } from './types';

const SHOW_AGE_AFTER_MS = 5 * MINUTE_MS;
const HINT = 'Press Enter to close';
const HINT_ROWS = 2;

interface LinesOptions {
  state: LiveState;
  nowMs: number;
  paint: Paint;
  rows: number;
}

interface LiveLinesOptions extends LinesOptions {
  beats: number;
}

function getNumberLines({ state: { readings, usages }, nowMs, paint }: LinesOptions) {
  return [
    ...getMachineLines(readings, paint),
    ...usages.map(usage =>
      formatUsageLine({ ...usage, showAgeAfterMs: SHOW_AGE_AFTER_MS, nowMs, paint }),
    ),
  ];
}

const separate = (sections: string[][]) => sections.flatMap(section => ['', ...section]);

function getFittingSections(numbers: string[], { state, paint, rows }: LinesOptions): string[][] {
  const sections = getTopSections(state.readings, paint);
  while (sections.length > 0 && numbers.length + separate(sections).length + HINT_ROWS > rows) {
    sections.pop();
  }
  return sections;
}

export function getLiveLines({ beats, ...options }: LiveLinesOptions): string[] {
  const { paint, rows } = options;
  const numbers = getNumberLines(options);
  const hint = `${drawHeart(beats, paint)} ${paint('dim', HINT)}`;
  const lines = [...numbers, ...separate(getFittingSections(numbers, options)), '', hint];
  return lines.length <= rows ? lines : [...numbers.slice(0, rows - 1), hint];
}

export function getLastLines(options: LinesOptions): string[] {
  const unfinished = options.state.usages.map(({ tool }) => formatCheckingLine(tool));
  const numbers = getNumberLines(options);
  return [
    ...numbers.filter(line => !unfinished.includes(line)),
    ...separate(getFittingSections(numbers, options)),
  ];
}
