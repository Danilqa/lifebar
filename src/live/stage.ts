import { handleJobControl } from '../utils/job-control';
import { makeKeyboard } from '../utils/keyboard';
import { makeScreen } from '../utils/screen';

interface StageOptions {
  getLastLines: () => string[];
  onClose: () => void;
}

interface Stage {
  draw: (lines: string[]) => void;
  close: () => void;
}

const interruptGroup = () => process.kill(0, 'SIGINT');
const hangUp = () => process.kill(process.pid, 'SIGHUP');

export function openStage({ getLastLines, onClose }: StageOptions): Stage {
  const screen = makeScreen(process.stdout);
  const keyboard = makeKeyboard({
    input: process.stdin,
    actions: {
      '\r': onClose,
      '\n': onClose,
      q: onClose,
      '\u0003': interruptGroup,
      '\u001A': () => jobs.suspend(),
    },
    onEnd: hangUp,
  });
  let isOpen = false;

  const enter = () => {
    isOpen = true;
    screen.forget();
    // The shell may have changed the mode of the terminal behind Node's back: only a real switch sets it again.
    keyboard.stop();
    keyboard.start();
  };
  const leave = () => {
    if (!isOpen) return;
    isOpen = false;
    screen.close(getLastLines());
    keyboard.stop();
  };
  const jobs = handleJobControl({ leave, enter });

  process.once('exit', leave);
  enter();
  return {
    draw: lines => {
      if (isOpen) screen.draw(lines);
    },
    close: () => {
      jobs.stop();
      leave();
      process.off('exit', leave);
    },
  };
}
