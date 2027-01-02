export type Charger = 'charging' | 'plugged in' | 'unplugged';

export interface Battery {
  percent: number;
  charger: Charger;
}

export interface Power {
  battery: Battery | null;
  awake: string | null;
}
