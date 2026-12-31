import os from 'node:os';

const INTERRUPTS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

export async function runInterruptibly<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const received: NodeJS.Signals[] = [];
  const interrupt = (signal: NodeJS.Signals) => {
    received.push(signal);
    controller.abort();
  };
  for (const signal of INTERRUPTS) process.on(signal, interrupt);
  try {
    return await run(controller.signal);
  } finally {
    const [first] = received;
    if (first !== undefined) process.exit(128 + os.constants.signals[first]);
    for (const signal of INTERRUPTS) process.off(signal, interrupt);
  }
}
