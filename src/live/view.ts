import { findUsageSources } from '../installed';
import { makeMachineReader } from '../readings';
import { systemClock as clock } from '../utils/clock';
import { paintForStdout as paint } from '../utils/colour';
import { addBeats } from './heartbeat';
import { getLastLines, getLiveLines } from './lines';
import { openStage } from './stage';
import { trackUsage } from './track-usage';
import type { LiveState } from './types';

const FRAME_MS = 100;
const TICK_MS = 1000;

export async function showLive(interrupted: AbortSignal): Promise<void> {
  const closed = new AbortController();
  const end = AbortSignal.any([interrupted, closed.signal]);
  const close = () => {
    closed.abort();
  };
  const machine = makeMachineReader();
  const { readings } = machine;
  const state: LiveState = { readings, usages: [] };

  const readFirstNumbers = async () => {
    const sources = await findUsageSources(process.env);
    const usages = sources.map(async ({ tool, readSaved }) => ({
      tool,
      usage: await readSaved(),
      isChecking: true,
    }));
    state.usages = await Promise.all(usages);
    await machine.readAll(end);
    return sources;
  };

  const updateReadings = async () => {
    await clock.sleep(TICK_MS, end);
    while (!end.aborted) {
      await machine.tick(end);
      // The sleep comes after the tick: the CPU measured between two ticks needs a whole second.
      await clock.sleep(TICK_MS, end);
    }
  };

  const drawFrames = async () => {
    let beats = 0;
    let drawnAtMs = performance.now();
    while (!end.aborted) {
      stage.draw(rows => getLiveLines({ state, nowMs: clock.now(), beats, paint, rows }));
      await clock.sleep(FRAME_MS, end);
      const nowMs = performance.now();
      beats = addBeats(beats, nowMs - drawnAtMs, readings.vitals?.cpuPercent ?? 0);
      drawnAtMs = nowMs;
    }
  };

  const stage = openStage({
    getLastLines: rows => getLastLines({ state, nowMs: clock.now(), paint, rows }),
    onClose: () => void firstNumbers.then(close, close),
  });
  end.addEventListener('abort', stage.close);
  const firstNumbers = readFirstNumbers();

  try {
    // claude and codex start after the first readings: their processes would raise them.
    const sources = await firstNumbers;
    const trackers = sources.map((source, index) =>
      trackUsage({
        source,
        clock,
        signal: end,
        report: usage => {
          state.usages[index] = usage;
        },
      }),
    );
    const loops = [updateReadings(), drawFrames(), ...trackers].map(loop => loop.finally(close));
    await Promise.allSettled(loops);
    await Promise.all(loops);
  } finally {
    stage.close();
  }
}
