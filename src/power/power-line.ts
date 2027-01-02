import type { Colour, Paint } from '../utils/colour';
import type { Battery, Power } from './types';

const RED_UNDER_PERCENT = 20;
const YELLOW_UNDER_PERCENT = 40;

function getBatteryColour({ percent, charger }: Battery): Colour {
  if (charger !== 'unplugged') return 'green';
  if (percent < RED_UNDER_PERCENT) return 'red';
  if (percent < YELLOW_UNDER_PERCENT) return 'yellow';
  return 'green';
}

export function formatPowerLine({ battery, awake }: Power, paint: Paint): string | null {
  const parts = [];
  if (battery !== null) {
    const percent = paint(getBatteryColour(battery), `${battery.percent}%`);
    parts.push(`Battery: ${percent}, ${battery.charger}`);
  }
  if (awake !== null) parts.push(`Awake: ${awake === 'always' ? paint('green', awake) : awake}`);
  return parts.length === 0 ? null : parts.join(' | ');
}
