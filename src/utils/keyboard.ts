import { emitKeypressEvents } from 'node:readline';
import type { Key } from 'node:readline';
import type { ReadStream } from 'node:tty';

interface KeyboardOptions {
  input: ReadStream;
  actions: Record<string, () => void>;
  onEnd: () => void;
}

export function makeKeyboard({ input, actions, onEnd }: KeyboardOptions) {
  let isPasting = false;
  const press = (_text: string | undefined, { name = '', ctrl = false }: Key) => {
    if (name.startsWith('paste-')) isPasting = name === 'paste-start';
    else if (!isPasting) actions[ctrl ? `ctrl-${name}` : name]?.();
  };
  emitKeypressEvents(input);
  input.on('end', onEnd);
  input.on('error', onEnd);
  return {
    start: () => {
      input.on('keypress', press);
      input.setRawMode(true);
      input.resume();
    },
    stop: () => {
      input.off('keypress', press);
      input.pause();
      input.setRawMode(false);
    },
  };
}
