export interface UsageWindow {
  lengthMs: number;
  usedPercent: number;
  resetsAtMs: number | null;
}

export interface Usage {
  fetchedAtMs: number;
  windows: UsageWindow[];
}

export interface RefreshOptions {
  saved: Usage | null;
  signal: AbortSignal;
  giveUpMs: number;
}

export interface UsageSource {
  tool: string;
  readSaved: () => Promise<Usage | null>;
  refresh: (options: RefreshOptions) => Promise<Usage | null>;
}
