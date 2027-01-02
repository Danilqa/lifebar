import type { BytesByPid, Process, ProcessGroup, Sample } from './types';

const SHOWN_GROUPS = 3;
const LEAST_SHOWN_CORES = 0.05;

function getTop(processes: Process[], getAmount: (process: Process) => number): ProcessGroup[] {
  const groups = new Map<string, ProcessGroup>();
  for (const process of processes) {
    const { name } = process;
    const { count, amount } = groups.get(name) ?? { count: 0, amount: 0 };
    groups.set(name, { name, count: count + 1, amount: amount + getAmount(process) });
  }
  return [...groups.values()].toSorted((a, b) => b.amount - a.amount).slice(0, SHOWN_GROUPS);
}

export function getTopCpu(before: Sample, after: Sample): ProcessGroup[] {
  const elapsedSeconds = (after.atMs - before.atMs) / 1000;
  const secondsBefore = new Map(before.processes.map(({ pid, cpuSeconds }) => [pid, cpuSeconds]));
  const getCores = ({ pid, cpuSeconds }: Process) =>
    Math.max(0, cpuSeconds - (secondsBefore.get(pid) ?? 0)) / elapsedSeconds;
  return getTop(after.processes, getCores).filter(({ amount }) => amount >= LEAST_SHOWN_CORES);
}

export function getTopMemory(processes: Process[], bytesByPid: BytesByPid): ProcessGroup[] {
  const measured = processes.filter(({ pid }) => bytesByPid.has(pid));
  return getTop(measured, ({ pid }) => bytesByPid.get(pid) ?? 0);
}
