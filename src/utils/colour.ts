import { styleText } from 'node:util';

const YELLOW_FROM_PERCENT = 60;
const RED_FROM_PERCENT = 85;

export type Colour = 'green' | 'yellow' | 'red' | 'dim';

export type Paint = (colour: Colour, text: string) => string;

export const paintForStdout: Paint = (colour, text) => styleText(colour, text);

export function getLoadColour(percent: number): Colour {
  if (percent >= RED_FROM_PERCENT) return 'red';
  if (percent >= YELLOW_FROM_PERCENT) return 'yellow';
  return 'green';
}
