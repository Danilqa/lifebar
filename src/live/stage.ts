import { LEAVE_PASTES, MARK_PASTES } from '../utils/ansi';
import { handleJobControl } from '../utils/job-control';
import { makeKeyboard } from '../utils/keyboard';
import { makeScreen } from '../utils/screen';

type GetLines = (rows: number) => string[];

interface StageOptions {
  getLastLines: GetLines;
  onClose: () => void;
}

const interruptGroup = () => process.kill(0, 'SIGINT');
const hangUp = () => process.kill(process.pid, 'SIGHUP');

export function openStage({ getLastLines, onClose }: StageOptions) {
  let screen = makeScreen(process.stdout);
  const keyboard = makeKeyboard({
    input: process.stdin,
    actions: {
      return: onClose,
      enter: onClose,
      q: onClose,
      'ctrl-c': interruptGroup,
      'ctrl-z': () => jobs.suspend(),
    },
    onEnd: hangUp,
  });
  let isOpen = false;

  const enter = () => {
    isOpen = true;
    screen = makeScreen(process.stdout);
    // A stopped process is not told of a new size: this makes Node read it again.
    process.emit('SIGWINCH');
    // The shell may have changed the mode of the terminal behind Node's back: only a real switch sets it again.
    keyboard.stop();
    keyboard.start();
    process.stdout.write(MARK_PASTES);
  };
  const leave = () => {
    if (!isOpen) return;
    isOpen = false;
    screen.close(getLastLines(screen.getRows()));
    process.stdout.write(LEAVE_PASTES);
    keyboard.stop();
  };
  const jobs = handleJobControl({ leave, enter });

  process.once('exit', leave);
  enter();
  return {
    draw: (getLines: GetLines) => {
      if (isOpen) screen.draw(getLines(screen.getRows()));
    },
    close: () => {
      jobs.stop();
      leave();
      process.off('exit', leave);
    },
  };
}
