import type { SaveData, ZoneId } from './types';

const KEY = 'street-rush-tycoon-v1';

export const DEFAULT_SAVE: SaveData = {
  cash: 0,
  engine: 0,
  bag: 0,
  shield: 0,
  unlocked: ['portside'],
  zone: 'portside',
  muted: false,
  hintDone: false,
  bestCash: 0,
  runs: 0,
};

function isZone(value: unknown): value is ZoneId {
  return value === 'portside' || value === 'sunset' || value === 'uptown';
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SAVE, unlocked: ['portside'] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlocked = Array.isArray(parsed.unlocked)
      ? parsed.unlocked.filter(isZone)
      : (['portside'] as ZoneId[]);
    if (!unlocked.includes('portside')) unlocked.unshift('portside');
    const zone = isZone(parsed.zone) && unlocked.includes(parsed.zone) ? parsed.zone : 'portside';
    return {
      cash: Math.max(0, Number(parsed.cash) || 0),
      engine: clampLevel(parsed.engine, 5),
      bag: clampLevel(parsed.bag, 5),
      shield: clampLevel(parsed.shield, 3),
      unlocked,
      zone,
      muted: Boolean(parsed.muted),
      hintDone: Boolean(parsed.hintDone),
      bestCash: Math.max(0, Number(parsed.bestCash) || 0),
      runs: Math.max(0, Number(parsed.runs) || 0),
    };
  } catch {
    return { ...DEFAULT_SAVE, unlocked: ['portside'] };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Private mode or blocked storage should not crash the game.
  }
}

function clampLevel(value: unknown, max: number): number {
  const n = Math.floor(Number(value) || 0);
  return Math.max(0, Math.min(max, n));
}

export const ENGINE_COSTS = [80, 160, 280, 450, 700];
export const BAG_COSTS = [70, 150, 260, 420, 650];
export const SHIELD_COSTS = [120, 250, 450];
