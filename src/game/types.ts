export type Screen =
  | 'title'
  | 'starter'
  | 'levels'
  | 'garage'
  | 'play'
  | 'crash'
  | 'clear'
  | 'fail'
  | 'crate';

export type ZoneId =
  | 'portside'
  | 'palm'
  | 'sunset'
  | 'coral'
  | 'neon'
  | 'uptown'
  | 'rain'
  | 'midnight'
  | 'skyline'
  | 'crown'
  | 'tide'
  | 'lagoon'
  | 'ember'
  | 'jade'
  | 'pulse'
  | 'storm'
  | 'fog'
  | 'eclipse'
  | 'aurora'
  | 'apex';

export type BodyClass = 'scooter' | 'starter' | 'hatch' | 'coupe' | 'muscle' | 'sport' | 'hyper' | 'legend';

export type StarterKind = 'car' | 'scooter';

export type TrafficKind = 'car' | 'van' | 'bus' | 'scooter' | 'boost';

export type PickupKind = 'parcel' | 'coin' | 'turbo' | 'magnet' | 'frenzy' | 'shield';

export type HazardKind = 'cone' | 'oil' | 'barrier';

export type PowerId = 'turbo' | 'magnet' | 'frenzy' | 'shield';

export interface SaveData {
  version: 2;
  cash: number;
  muted: boolean;
  hintDone: boolean;
  bestCash: number;
  runs: number;
  starter: StarterKind | null;
  owned: number[];
  equipped: number;
  unlockedLevel: number;
  selectedLevel: number;
  stars: number[];
  crates: number[];
  migratedFromV1: boolean;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  blurb: string;
  skyTop: string;
  skyBot: string;
  sun: string;
  haze: string;
  ground: string;
  groundDeep: string;
  road: string;
  roadEdge: string;
  lane: string;
  foliage: string;
  building: string;
  buildingDark: string;
  accent: string;
  window: string;
  night: boolean;
  musicRoot: number;
  musicBpm: number;
  musicScale: number[];
}

export interface VehicleDef {
  id: number;
  name: string;
  body: BodyClass;
  color: string;
  accent: string;
  trail: string;
  price: number;
  speed: number;
  handling: number;
  cashMult: number;
  width: number;
  height: number;
  spoiler: boolean;
}

export interface LevelDef {
  id: number;
  zone: ZoneId;
  name: string;
  duration: number;
  goalCash: number;
  star2: number;
  star3: number;
  speed: number;
  trafficGap: number;
  hazardGap: number;
  surgeEvery: number;
  payout: number;
}

export interface Traffic {
  kind: TrafficKind;
  lane: number;
  z: number;
  hue: number;
  nearMissed: boolean;
  hit: boolean;
  tall: boolean;
  boosted: boolean;
}

export interface Pickup {
  kind: PickupKind;
  lane: number;
  z: number;
  taken: boolean;
  bob: number;
}

export interface Hazard {
  kind: HazardKind;
  lane: number;
  z: number;
  hit: boolean;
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
  maxLife: number;
  color: string;
  size: number;
}

export interface PowerState {
  turbo: number;
  magnet: number;
  frenzy: number;
  shield: number;
}

export interface RunStats {
  cash: number;
  parcels: number;
  coins: number;
  nearMisses: number;
  bestStreak: number;
  crashes: number;
  doubled: boolean;
  revived: boolean;
  stars: number;
  cleared: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
