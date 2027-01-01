import type { ReadStream } from 'node:tty';

export interface Keyboard {
  start: () => void;
  stop: () => void;
}

interface KeyboardOptions {
  input: ReadStream;
  actions: Record<string, () => void>;
  onEnd: () => void;
}

export function makeKeyboard({ input, actions, onEnd }: KeyboardOptions): Keyboard {
  const read = (chunk: Buffer) => {
    for (const byte of chunk) {
      const act = actions[String.fromCharCode(byte)];
      if (act === undefined) continue;
      act();
      return;
    }
  };
  input.on('end', onEnd);
  input.on('error', onEnd);
  return {
    start: () => {
      input.on('data', read);
      input.setRawMode(true);
      input.resume();
    },
    stop: () => {
      input.off('data', read);
      input.pause();
      input.setRawMode(false);
    },
  };
}
