import type { LevelDef } from './types';
import { zoneForLevel } from './zones';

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

export function goalCashFor(level: number): number {
  return Math.round(92 + level * 26 + level * level * 0.52);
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
  return {
    id,
    zone: zone.id,
    name: `${zone.name.split(' ')[0]} ${LEVEL_NAMES[local - 1]}`,
    duration: Math.round(46 + Math.min(18, id * 0.16)),
    goalCash,
    star2: Math.round(goalCash * 1.42),
    star3: Math.round(goalCash * 1.88),
    speed: 0.4 + id * 0.0024,
    trafficGap: Math.max(0.34, 0.78 - id * 0.0042),
    hazardGap: Math.max(1.15, 3.4 - id * 0.02),
    surgeEvery: Math.max(4.2, 13.5 - id * 0.08),
    payout: 1 + id * 0.028,
  };
}

export const LEVELS: LevelDef[] = Array.from({ length: 100 }, (_, i) => makeLevel(i + 1));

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
