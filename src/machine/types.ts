export interface Memory {
  usedBytes: number;
  totalBytes: number;
}

export interface Vitals {
  cpuPercent: number;
  memory: Memory;
  diskFreeBytes: number;
}
