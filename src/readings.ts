import os from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Vitals } from './machine/types';
import { makeVitalsMeter } from './machine/vitals';
import { formatVitalsLine } from './machine/vitals-line';
import { formatPowerLine } from './power/power-line';
import { readPower } from './power/power';
import type { Power } from './power/types';
import { makeProcessMeter } from './processes/meter';
import { formatTopCpu, formatTopMemory } from './processes/top-lines';
import type { ProcessGroup } from './processes/types';
import type { Paint } from './utils/colour';

const SAMPLE_MS = 500;
const POWER_EVERY_TICKS = 5;
const TOP_CPU_EVERY_TICKS = 3;
const TOP_MEMORY_EVERY_TICKS = 30;

export interface Readings {
  cpuCount: number;
  vitals: Vitals | null;
  power: Power | null;
  topCpu: ProcessGroup[];
  topMemory: ProcessGroup[];
}

const keepOnFailure = <T>(reading: Promise<T>, last: T) => reading.catch(() => last);

export function makeMachineReader() {
  const readings: Readings = {
    cpuCount: os.cpus().length,
    vitals: null,
    power: null,
    topCpu: [],
    topMemory: [],
  };
  const vitals = makeVitalsMeter();
  const processes = makeProcessMeter();
  let ticks = 0;

  const updatePower = async (signal?: AbortSignal) => {
    readings.power = await keepOnFailure(readPower(signal), readings.power);
  };
  const updateTopCpu = async (signal?: AbortSignal) => {
    readings.topCpu = await keepOnFailure(processes.readTopCpu(signal), readings.topCpu);
  };
  const updateTopMemory = async (signal?: AbortSignal) => {
    readings.topMemory = await keepOnFailure(processes.readTopMemory(signal), readings.topMemory);
  };

  return {
    readings,
    readAll: async (signal?: AbortSignal) => {
      await updateTopCpu(signal);
      vitals.start();
      await sleep(SAMPLE_MS);
      readings.vitals = await vitals.read();
      await updateTopCpu(signal);
      await Promise.all([updatePower(signal), updateTopMemory(signal)]);
      vitals.start();
    },
    tick: async (signal: AbortSignal) => {
      ticks += 1;
      readings.vitals = await keepOnFailure(vitals.read(), readings.vitals);
      if (ticks % POWER_EVERY_TICKS === 0) await updatePower(signal);
      if (ticks % TOP_CPU_EVERY_TICKS === 0) await updateTopCpu(signal);
      if (ticks % TOP_MEMORY_EVERY_TICKS === 0) await updateTopMemory(signal);
      // The CPU is measured from here to the next tick: top alone would raise it by several percent on a small machine.
      vitals.start();
    },
  };
}

export function getMachineLines({ vitals, power }: Readings, paint: Paint): string[] {
  const powerLine = power === null ? null : formatPowerLine(power, paint);
  return [
    ...(vitals === null ? [] : [formatVitalsLine(vitals, paint)]),
    ...(powerLine === null ? [] : [powerLine]),
  ];
}

export function getTopSections(
  { cpuCount, topCpu, topMemory }: Readings,
  paint: Paint,
): string[][] {
  return [formatTopCpu(topCpu, cpuCount, paint), formatTopMemory(topMemory, paint)].filter(
    section => section.length > 0,
  );
}
