export interface Process {
  pid: number;
  parentPid: number;
  name: string;
  cpuSeconds: number;
}

export interface Sample {
  atMs: number;
  processes: Process[];
}

export type BytesByPid = Map<number, number>;

export interface ProcessSource {
  readProcesses: (signal?: AbortSignal) => Process[] | Promise<Process[]>;
  readMemory: (signal?: AbortSignal) => BytesByPid | Promise<BytesByPid>;
}

export interface ProcessGroup {
  name: string;
  count: number;
  amount: number;
}
