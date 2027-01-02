import { cutToWidth } from '../utils/ansi';
import { getLoadColour } from '../utils/colour';
import type { Paint } from '../utils/colour';
import { GIGABYTE, MEGABYTE } from '../utils/units';
import type { ProcessGroup } from './types';

const MOST_COLUMNS = 42;

const formatCores = (cores: number) => `${cores.toFixed(1)} cores`;

function formatBytes(bytes: number): string {
  const megabytes = Math.round(bytes / MEGABYTE);
  return megabytes < 1024 ? `${megabytes} MB` : `${(bytes / GIGABYTE).toFixed(1)} GB`;
}

function alignRight(texts: string[]): string[] {
  const width = Math.max(...texts.map(text => text.length));
  return texts.map(text => text.padStart(width));
}

const formatName = ({ name, count }: ProcessGroup) =>
  `${count === 1 ? '' : `${count}× `}${name || '?'}`;

function formatTop(title: string, groups: ProcessGroup[], columns: string[][], paint: Paint) {
  if (groups.length === 0) return [];
  const rows = groups.map((group, row) =>
    cutToWidth(
      [...columns.map(column => column[row] ?? ''), formatName(group)].join('  '),
      MOST_COLUMNS,
    ),
  );
  return [paint('dim', title), ...rows];
}

export function formatTopCpu(groups: ProcessGroup[], cpuCount: number, paint: Paint): string[] {
  const percents = groups.map(({ amount }) => Math.min(100, Math.round((100 * amount) / cpuCount)));
  const shares = alignRight(percents.map(percent => (percent === 0 ? '<1%' : `${percent}%`)));
  const paintedShares = shares.map((share, row) => paint(getLoadColour(percents[row] ?? 0), share));
  const cores = alignRight(groups.map(({ amount }) => formatCores(amount)));
  return formatTop('Top CPU', groups, [paintedShares, cores], paint);
}

export function formatTopMemory(groups: ProcessGroup[], paint: Paint): string[] {
  const sizes = alignRight(groups.map(({ amount }) => formatBytes(amount)));
  return formatTop('Top RAM', groups, [sizes], paint);
}
