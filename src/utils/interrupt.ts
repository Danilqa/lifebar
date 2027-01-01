import os from 'node:os';

const INTERRUPTS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

export async function runInterruptibly<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const interrupt = (signal: NodeJS.Signals) => {
    process.exitCode = 128 + os.constants.signals[signal];
    controller.abort();
  };
  for (const signal of INTERRUPTS) process.on(signal, interrupt);
  try {
    return await run(controller.signal);
  } finally {
    if (controller.signal.aborted) process.exit();
    for (const signal of INTERRUPTS) process.off(signal, interrupt);
  }
}
