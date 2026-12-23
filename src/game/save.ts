import type { SaveData, StarterKind } from './types';
import { LEVEL_COUNT } from './levels';

const V1_KEY = 'street-rush-tycoon-v1';
const V2_KEY = 'street-rush-tycoon-v2';

export const DEFAULT_SAVE: SaveData = {
  version: 2,
  cash: 0,
  muted: false,
  hintDone: false,
  bestCash: 0,
  runs: 0,
  starter: null,
  owned: [],
  equipped: 1,
  unlockedLevel: 1,
  selectedLevel: 1,
  stars: Array.from({ length: LEVEL_COUNT }, () => 0),
  crates: [],
  migratedFromV1: false,
};

function clampInt(value: unknown, min: number, max: number): number {
  const n = Math.floor(Number(value) || 0);
  return Math.max(min, Math.min(max, n));
}

function uniqueLevels(values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  const out: number[] = [];
  for (const value of values) {
    const n = clampInt(value, 1, LEVEL_COUNT);
    if (!out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

function starsFrom(values: unknown): number[] {
  const stars = Array.from({ length: LEVEL_COUNT }, () => 0);
  if (!Array.isArray(values)) return stars;
  const limit = Math.min(LEVEL_COUNT, values.length);
  for (let i = 0; i < limit; i += 1) {
    stars[i] = clampInt(values[i], 0, 3);
  }
  return stars;
}

function isStarter(value: unknown): value is StarterKind {
  return value === 'car' || value === 'scooter';
}

function migrateV1(raw: string): SaveData {
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const unlocked = Array.isArray(parsed.unlocked) ? parsed.unlocked.map(String) : ['portside'];
  let unlockedLevel = 1;
  if (unlocked.includes('uptown')) unlockedLevel = 41;
  else if (unlocked.includes('sunset')) unlockedLevel = 21;
  const engine = clampInt(parsed.engine, 0, 5);
  const bag = clampInt(parsed.bag, 0, 5);
  const shield = clampInt(parsed.shield, 0, 3);
  const bonus = engine * 55 + bag * 48 + shield * 70;
  const owned = Array.from({ length: unlockedLevel }, (_, i) => i + 1);
  const stars = Array.from({ length: LEVEL_COUNT }, (_, i) => (i + 1 < unlockedLevel ? 1 : 0));
  return {
    version: 2,
    cash: Math.max(0, Number(parsed.cash) || 0) + bonus,
    muted: Boolean(parsed.muted),
    hintDone: Boolean(parsed.hintDone),
    bestCash: Math.max(0, Number(parsed.bestCash) || 0),
    runs: Math.max(0, Number(parsed.runs) || 0),
    starter: 'scooter',
    owned,
    equipped: Math.min(unlockedLevel, Math.max(1, 1 + engine)),
    unlockedLevel,
    selectedLevel: unlockedLevel,
    stars,
    crates: [],
    migratedFromV1: true,
  };
}

export function normalizeSave(parsed: Partial<SaveData>): SaveData {
  const starter = isStarter(parsed.starter) ? parsed.starter : null;
  const owned = uniqueLevels(parsed.owned);
  if (starter && !owned.includes(1)) owned.unshift(1);
  const unlockedLevel = clampInt(parsed.unlockedLevel, 1, LEVEL_COUNT);
  const equipped = owned.includes(clampInt(parsed.equipped, 1, LEVEL_COUNT))
    ? clampInt(parsed.equipped, 1, LEVEL_COUNT)
    : owned[owned.length - 1] ?? 1;
  return {
    version: 2,
    cash: Math.max(0, Number(parsed.cash) || 0),
    muted: Boolean(parsed.muted),
    hintDone: Boolean(parsed.hintDone),
    bestCash: Math.max(0, Number(parsed.bestCash) || 0),
    runs: Math.max(0, Number(parsed.runs) || 0),
    starter,
    owned,
    equipped: starter ? equipped : 1,
    unlockedLevel,
    selectedLevel: clampInt(parsed.selectedLevel, 1, unlockedLevel),
    stars: starsFrom(parsed.stars),
    crates: uniqueLevels(parsed.crates).filter((n) => n % 10 === 0),
    migratedFromV1: Boolean(parsed.migratedFromV1),
  };
}

export function loadSave(): SaveData {
  try {
    const v2 = localStorage.getItem(V2_KEY);
    if (v2) return normalizeSave(JSON.parse(v2) as Partial<SaveData>);
    const v1 = localStorage.getItem(V1_KEY);
    if (v1) {
      const migrated = migrateV1(v1);
      writeSave(migrated);
      return migrated;
    }
    return { ...DEFAULT_SAVE, stars: Array.from({ length: LEVEL_COUNT }, () => 0), owned: [], crates: [] };
  } catch {
    return { ...DEFAULT_SAVE, stars: Array.from({ length: LEVEL_COUNT }, () => 0), owned: [], crates: [] };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(V2_KEY, JSON.stringify(data));
  } catch {
    // Private mode or blocked storage should not crash the game.
  }
}

export function ownsVehicle(save: SaveData, id: number): boolean {
  return save.owned.includes(id);
}

export function canEnterLevel(save: SaveData, level: number): boolean {
  if (level < 1 || level > save.unlockedLevel) return false;
  if (!save.starter) return false;
  return ownsVehicle(save, level);
}
