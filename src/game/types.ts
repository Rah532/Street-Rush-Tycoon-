export type Screen = 'title' | 'play' | 'crash' | 'summary' | 'garage';

export type ZoneId = 'portside' | 'sunset' | 'uptown';

export type VehicleKind = 'car' | 'van' | 'bus';

export type PickupKind = 'parcel' | 'coin';

export interface SaveData {
  cash: number;
  engine: number;
  bag: number;
  shield: number;
  unlocked: ZoneId[];
  zone: ZoneId;
  muted: boolean;
  hintDone: boolean;
  bestCash: number;
  runs: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  blurb: string;
  unlockCost: number;
  speed: number;
  payout: number;
  skyTop: string;
  skyBot: string;
  sun: string;
  ocean: string;
  oceanDeep: string;
  sand: string;
  road: string;
  roadEdge: string;
  foliage: string;
  building: string;
  accent: string;
}

export interface Traffic {
  kind: VehicleKind;
  lane: number;
  z: number;
  hue: number;
  nearMissed: boolean;
  hit: boolean;
}

export interface Pickup {
  kind: PickupKind;
  lane: number;
  z: number;
  taken: boolean;
  bob: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

export interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export interface Button {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  enabled: boolean;
}

export interface RunStats {
  cash: number;
  parcels: number;
  coins: number;
  nearMisses: number;
  crashes: number;
  doubled: boolean;
  revived: boolean;
}
