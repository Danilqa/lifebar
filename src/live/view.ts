import { findUsageSources } from '../installed';
import { makeVitalsReader } from '../machine/vitals';
import { systemClock as clock } from '../utils/clock';
import { paintForStdout as paint } from '../utils/colour';
import { addBeats } from './heartbeat';
import { getLastLines, getLiveLines } from './lines';
import { openStage } from './stage';
import { trackUsage } from './track-usage';
import type { LiveState } from './types';

const FRAME_MS = 100;
const VITALS_EVERY_MS = 1000;

export async function showLive(interrupted: AbortSignal): Promise<void> {
  const closed = new AbortController();
  const end = AbortSignal.any([interrupted, closed.signal]);
  const close = () => {
    closed.abort();
  };
  const readVitals = makeVitalsReader();
  const state: LiveState = { vitals: null, usages: [] };

  const readFirstNumbers = async () => {
    const sources = await findUsageSources(process.env);
    const usages = sources.map(async ({ tool, readSaved }) => ({
      tool,
      usage: await readSaved(),
      isChecking: true,
    }));
    state.usages = await Promise.all(usages);
    state.vitals = await readVitals();
    return sources;
  };

  const updateVitals = async () => {
    await clock.sleep(VITALS_EVERY_MS, end);
    while (!end.aborted) {
      const nextTick = clock.sleep(VITALS_EVERY_MS, end);
      state.vitals = await readVitals().catch(() => state.vitals);
      await nextTick;
    }
  };

  const drawFrames = async () => {
    let beats = 0;
    let drawnAtMs = performance.now();
    while (!end.aborted) {
      stage.draw(getLiveLines(state, clock.now(), beats, paint));
      await clock.sleep(FRAME_MS, end);
      const nowMs = performance.now();
      beats = addBeats(beats, nowMs - drawnAtMs, state.vitals?.cpuPercent ?? 0);
      drawnAtMs = nowMs;
    }
  };

  const stage = openStage({
    getLastLines: () => getLastLines(state, clock.now(), paint),
    onClose: () => void firstNumbers.then(close, close),
  });
  end.addEventListener('abort', stage.close);
  const firstNumbers = readFirstNumbers();

  try {
    // claude and codex start after the first CPU sample: their processes would raise it.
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
    const loops = [updateVitals(), drawFrames(), ...trackers].map(loop => loop.finally(close));
    await Promise.allSettled(loops);
    await Promise.all(loops);
  } finally {
    stage.close();
  }
}
