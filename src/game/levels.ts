import type { LevelDef } from './types';
import { zoneForLevel } from './zones';

export const LEVEL_COUNT = 200;

const LEVEL_NAMES = [
  'First Parcel',
  'Dock Dash',
  'Market Run',
  'Harbor Hop',
  'Crate Sprint',
  'Tide Timing',
  'Pier Pressure',
  'Wharf Rush',
  'Sunset Prep',
  'Portside Crown',
];

const LATE_NAMES = [
  'Return Run',
  'Echo Dash',
  'Relay Rush',
  'Night Hop',
  'Storm Sprint',
  'Bridge Timing',
  'Fog Pressure',
  'Skyline Rush',
  'Apex Prep',
  'Tycoon Crown',
];

export function goalCashFor(level: number): number {
  if (level <= 100) return Math.round(92 + level * 26 + level * level * 0.52);
  const base = goalCashFor(100);
  const late = level - 100;
  return Math.round(base + late * 38 + late * late * 0.16);
}

export function vehiclePrice(level: number): number {
  if (level <= 1) return 0;
  const prevGoal = goalCashFor(level - 1);
  return Math.round(prevGoal * 0.82 + 36 + level * 4);
}

export function makeLevel(id: number): LevelDef {
  const zone = zoneForLevel(id);
  const goalCash = goalCashFor(id);
  const local = ((id - 1) % 10) + 1;
  const names = id > 100 ? LATE_NAMES : LEVEL_NAMES;
  const late = Math.max(0, id - 100);
  const flavor = id > 100 ? id % 5 : -1;

  let duration = Math.round(46 + Math.min(18, id * 0.16));
  let speed = 0.4 + Math.min(id, 100) * 0.0024;
  let trafficGap = Math.max(0.34, 0.78 - Math.min(id, 100) * 0.0042);
  let hazardGap = Math.max(1.15, 3.4 - Math.min(id, 100) * 0.02);
  let surgeEvery = Math.max(4.2, 13.5 - Math.min(id, 100) * 0.08);
  let payout = 1 + Math.min(id, 100) * 0.028;

  if (id > 100) {
    const t = late / 100;
    duration = Math.round(62 + t * 6);
    speed = 0.64 + t * 0.09;
    trafficGap = 0.36 - t * 0.035;
    hazardGap = 1.38 - t * 0.22;
    surgeEvery = 5.45 - t * 1.05;
    payout = 3.8 + t * 1.85;
    if (flavor === 0) trafficGap *= 0.94;
    if (flavor === 1) hazardGap *= 0.9;
    if (flavor === 2) surgeEvery *= 0.9;
    if (flavor === 3) duration += 4;
    if (flavor === 4) speed *= 1.025;
    trafficGap = Math.max(0.31, trafficGap);
    hazardGap = Math.max(1.05, hazardGap);
    surgeEvery = Math.max(4.05, surgeEvery);
    speed = Math.min(0.76, speed);
  }

  return {
    id,
    zone: zone.id,
    name: `${zone.name.split(' ')[0]} ${names[local - 1]}`,
    duration,
    goalCash,
    star2: Math.round(goalCash * 1.42),
    star3: Math.round(goalCash * 1.88),
    speed,
    trafficGap,
    hazardGap,
    surgeEvery,
    payout,
  };
}

export const LEVELS: LevelDef[] = Array.from({ length: LEVEL_COUNT }, (_, i) => makeLevel(i + 1));

export function starsForCash(level: LevelDef, cash: number): number {
  if (cash >= level.star3) return 3;
  if (cash >= level.star2) return 2;
  if (cash >= level.goalCash) return 1;
  return 0;
}

export function crateLevel(level: number): boolean {
  return level > 0 && level % 10 === 0;
}

export function crateReward(level: number): number {
  return Math.round(80 + level * 18 + level * level * 0.2);
}
