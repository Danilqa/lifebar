const COME_BACK_MS = 50;

interface JobControlOptions {
  leave: () => void;
  enter: () => void;
}

// Node sets the mode of the terminal as it exits, which would stop a background job again instead of ending it.
function dieInBackground(): void {
  process.removeAllListeners('SIGTERM');
  process.kill(process.pid, 'SIGTERM');
}

export function handleJobControl({ leave, enter }: JobControlOptions) {
  let timer: NodeJS.Timeout | null = null;
  let entering: NodeJS.Immediate | null = null;

  const suspend = () => {
    if (timer !== null) return;
    leave();
    process.off('SIGTSTP', suspend);
    // The signal does nothing where no shell could continue the process: the timer then opens the view again.
    timer = setTimeout(comeBack, COME_BACK_MS);
    process.kill(0, 'SIGTSTP');
  };

  const comeBack = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
      process.on('SIGTSTP', suspend);
    }
    // `kill %1` sends SIGTERM along with SIGCONT. It must be read first: taking the terminal stops a background job again.
    entering = setImmediate(() => {
      entering = null;
      enter();
    });
  };

  process.on('SIGTSTP', suspend);
  process.on('SIGCONT', comeBack);
  return {
    suspend,
    stop: () => {
      if (timer !== null || entering !== null) process.once('exit', dieInBackground);
      if (timer !== null) clearTimeout(timer);
      if (entering !== null) clearImmediate(entering);
      process.off('SIGTSTP', suspend);
      process.off('SIGCONT', comeBack);
    },
  };
}
