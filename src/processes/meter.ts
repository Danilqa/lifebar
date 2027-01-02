import os from 'node:os';
import { getTopCpu, getTopMemory } from './groups';
import { makeLinuxProcesses } from './linux';
import { macProcesses } from './macos';
import type { Process, ProcessGroup, Sample } from './types';

const getSource = () => (os.platform() === 'darwin' ? macProcesses : makeLinuxProcesses());

export function dropDescendants(processes: Process[], ancestor: number): Process[] {
  const family = new Set([ancestor]);
  let knownSize = 0;
  while (family.size > knownSize) {
    knownSize = family.size;
    for (const { pid, parentPid } of processes) if (family.has(parentPid)) family.add(pid);
  }
  return processes.filter(({ pid }) => pid === ancestor || !family.has(pid));
}

export function makeProcessMeter(source = getSource()) {
  let last: Sample | null = null;

  const readTopCpu = async (signal?: AbortSignal): Promise<ProcessGroup[]> => {
    // What lifebar itself starts, such as ps or a refresh of claude, is not the load of the machine.
    const processes = dropDescendants(await source.readProcesses(signal), process.pid);
    const before = last;
    last = { atMs: performance.now(), processes };
    return before === null ? [] : getTopCpu(before, last);
  };

  const readTopMemory = async (signal?: AbortSignal): Promise<ProcessGroup[]> => {
    const bytesByPid = await source.readMemory(signal);
    return getTopMemory(last?.processes ?? [], bytesByPid);
  };

  return { readTopCpu, readTopMemory };
}
