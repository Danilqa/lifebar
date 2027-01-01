const COME_BACK_MS = 50;

interface JobControlOptions {
  leave: () => void;
  enter: () => void;
}

export interface JobControl {
  suspend: () => void;
  stop: () => void;
}

export function handleJobControl({ leave, enter }: JobControlOptions): JobControl {
  let timer: NodeJS.Timeout | null = null;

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
    enter();
  };

  process.on('SIGTSTP', suspend);
  process.on('SIGCONT', comeBack);
  return {
    suspend,
    stop: () => {
      if (timer !== null) clearTimeout(timer);
      process.off('SIGTSTP', suspend);
      process.off('SIGCONT', comeBack);
    },
  };
}
