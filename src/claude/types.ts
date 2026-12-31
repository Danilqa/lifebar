export interface UsageWindow {
  usedPercent: number;
  resetsAtMs: number | null;
}

export interface Usage {
  fetchedAtMs: number;
  weekly: UsageWindow | null;
  fiveHour: UsageWindow | null;
}
