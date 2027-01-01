import { spawn } from 'node:child_process';
import readline from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';
import { version } from '../../package.json';
import type { UsageWindow } from '../usage/types';
import { runInProcessGroup } from '../utils/process-group';
import { parseAnswer, parseWindows } from './schemas';

const INITIALIZE_ID = 1;
const USAGE_ID = 2;
const GIVE_UP_MS = 10_000;
const EXIT_GRACE_MS = 1000;

interface LiveUsageOptions {
  command: string;
  signal: AbortSignal;
  giveUpMs?: number;
}

async function askForUsage(stdin: Writable, stdout: Readable, signal: AbortSignal) {
  const send = (message: object) => stdin.write(`${JSON.stringify(message)}\n`);
  const clientInfo = { name: 'hpbar', title: 'hpbar', version };
  send({ id: INITIALIZE_ID, method: 'initialize', params: { clientInfo } });
  for await (const line of readline.createInterface({ input: stdout, signal })) {
    const answer = parseAnswer(line);
    if (answer?.id === USAGE_ID) return parseWindows(answer.result);
    if (answer?.id !== INITIALIZE_ID) continue;
    if (answer.result === null) return [];
    send({ method: 'initialized' });
    send({ id: USAGE_ID, method: 'account/rateLimits/read' });
  }
  return [];
}

export function readLiveUsage({
  command,
  signal,
  giveUpMs = GIVE_UP_MS,
}: LiveUsageOptions): Promise<UsageWindow[]> {
  const end = AbortSignal.any([signal, AbortSignal.timeout(giveUpMs)]);
  return runInProcessGroup(
    options => spawn(command, ['app-server'], { ...options, stdio: ['pipe', 'pipe', 'ignore'] }),
    async ({ stdin, stdout }, ended) => {
      stdin.on('error', () => undefined);
      const windows = await askForUsage(stdin, stdout, end);
      stdin.end();
      const grace = sleep(EXIT_GRACE_MS, undefined, { signal: end, ref: false }).catch(
        () => undefined,
      );
      await Promise.race([ended, grace]);
      return windows;
    },
  );
}
