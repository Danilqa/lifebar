import os from 'node:os';
import { getTopCpu, getTopMemory } from './groups';
import { makeLinuxProcesses } from './linux';
import { macProcesses } from './macos';
import type { Process, ProcessGroup, Sample } from './types';

// Over a single step the rows would change places at almost every look.
const MEASURED_STEPS = 3;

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
  let looks: Sample[] = [];
  let shown: Process[] = [];

  const readTopCpu = async (signal?: AbortSignal): Promise<ProcessGroup[]> => {
    const processes = await source.readProcesses(signal);
    const look = { atMs: performance.now(), processes };
    const [before] = looks;
    looks = [...looks, look].slice(-MEASURED_STEPS);
    // What lifebar itself starts, such as ps or a refresh of claude, is not the load of the machine.
    shown = dropDescendants(processes, process.pid);
    return before === undefined ? [] : getTopCpu(before, { ...look, processes: shown });
  };

  const readTopMemory = async (signal?: AbortSignal): Promise<ProcessGroup[]> =>
    getTopMemory(shown, await source.readMemory(signal));

  return { readTopCpu, readTopMemory };
}
