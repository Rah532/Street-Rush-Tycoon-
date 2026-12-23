import type { BodyClass, StarterKind, VehicleDef } from './types';
import { LEVEL_COUNT, vehiclePrice } from './levels';

const COLORS = [
  '#ff6b35',
  '#ffd166',
  '#2ec4b6',
  '#4cc9f0',
  '#f72585',
  '#80ed99',
  '#f4a261',
  '#e9ecef',
  '#ef476f',
  '#118ab2',
  '#9b5de5',
  '#fee440',
];

const NAMES: Record<BodyClass, string[]> = {
  scooter: ['Zip', 'Dart', 'Flick', 'Nimble', 'Buzz'],
  starter: ['Port Hatch', 'Dock Bug', 'Isle Mini', 'Quay Cub'],
  hatch: ['Harbor Hatch', 'Palm Compact', 'Coral Five', 'Breeze RS'],
  coupe: ['Sunset Coupe', 'Marina GT', 'Neon Twin', 'Glassline'],
  muscle: ['Thunder V8', 'Overpass RR', 'Dockyard Brute', 'Night Hammer'],
  sport: ['Skyline S', 'Crown Aero', 'Rush Spec', 'Apex Lane'],
  hyper: ['Hyper Isle', 'Zenith X', 'Tycoon One', 'Final Rush'],
  legend: ['Apex Phantom', 'Crown Vector', 'Isle Legend', 'Tycoon Nova'],
};

export function bodyForLevel(level: number): BodyClass {
  if (level <= 1) return 'starter';
  if (level <= 12) return level % 3 === 0 ? 'scooter' : 'starter';
  if (level <= 28) return 'hatch';
  if (level <= 44) return 'coupe';
  if (level <= 60) return 'muscle';
  if (level <= 80) return 'sport';
  if (level <= 120) return 'hyper';
  if (level <= 160) return level % 4 === 0 ? 'sport' : 'hyper';
  return 'legend';
}

export function starterVehicle(kind: StarterKind): VehicleDef {
  if (kind === 'scooter') {
    return {
      id: 1,
      name: 'Dock Scooter',
      body: 'scooter',
      color: '#ff6b35',
      accent: '#ffe8a3',
      trail: 'rgba(255, 209, 102, 0.7)',
      price: 0,
      speed: 1,
      handling: 1.18,
      cashMult: 1,
      width: 28,
      height: 34,
      spoiler: false,
    };
  }
  return {
    id: 1,
    name: 'Port Hatch',
    body: 'starter',
    color: '#2ec4b6',
    accent: '#fff3bf',
    trail: 'rgba(46, 196, 182, 0.65)',
    price: 0,
    speed: 1.02,
    handling: 1,
    cashMult: 1.04,
    width: 40,
    height: 26,
    spoiler: false,
  };
}

export function vehicleById(id: number, starter: StarterKind | null): VehicleDef {
  if (id <= 1) return starterVehicle(starter ?? 'scooter');
  const body = bodyForLevel(id);
  const names = NAMES[body];
  const t = (id - 1) / (LEVEL_COUNT - 1);
  return {
    id,
    name: `${names[id % names.length]} ${id}`,
    body,
    color: COLORS[id % COLORS.length],
    accent: COLORS[(id + 3) % COLORS.length],
    trail: body === 'legend' ? 'rgba(182, 255, 59, 0.85)' : body === 'hyper' ? 'rgba(255, 209, 102, 0.9)' : body === 'sport' ? 'rgba(76, 201, 240, 0.8)' : 'rgba(255,255,255,0.45)',
    price: vehiclePrice(id),
    speed: 1 + t * 0.48,
    handling: 1 + t * 0.32,
    cashMult: 1 + t * 0.95,
    width: body === 'scooter' ? 28 : body === 'muscle' ? 46 : body === 'hyper' || body === 'legend' ? 48 : 42,
    height: body === 'scooter' ? 34 : body === 'legend' ? 21 : body === 'hyper' ? 22 : body === 'sport' ? 23 : 26,
    spoiler: body === 'sport' || body === 'hyper' || body === 'muscle' || body === 'legend',
  };
}

export const VEHICLE_COUNT = LEVEL_COUNT;
