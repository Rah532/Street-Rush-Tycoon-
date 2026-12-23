import type { BodyClass, HazardKind, PickupKind, TrafficKind, VehicleDef, ZoneDef } from './types';

export interface View {
  w: number;
  h: number;
  horizon: number;
  playerY: number;
  roadNear: number;
  roadFar: number;
}

export function makeView(w: number, h: number): View {
  const portrait = h >= w;
  return {
    w,
    h,
    horizon: h * (portrait ? 0.26 : 0.22),
    playerY: h * (portrait ? 0.78 : 0.8),
    roadNear: Math.min(w * (portrait ? 0.48 : 0.3), h * 0.46),
    roadFar: Math.min(w * (portrait ? 0.09 : 0.065), h * 0.07),
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function laneX(view: View, lane: number, z: number): number {
  const half = lerp(view.roadFar, view.roadNear, z);
  return view.w * 0.5 + (lane - 1) * ((half * 2) / 3);
}

export function depthY(view: View, z: number): number {
  const t = z * z * 0.22 + z * 0.78;
  return lerp(view.horizon + 6, view.playerY + view.h * 0.1, t);
}

export function depthScale(z: number): number {
  return lerp(0.16, 1.18, z * z * 0.35 + z * 0.65);
}

export function pointerToLane(view: View, x: number): number {
  const half = view.roadNear;
  const left = view.w * 0.5 - half;
  const width = half * 2;
  const t = (x - left) / width;
  return clamp(t * 3 - 0.5, 0, 2);
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  view: View,
  zone: ZoneDef,
  scroll: number,
  time: number,
  fever: boolean,
): void {
  const { w, h, horizon } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 50);
  sky.addColorStop(0, zone.skyTop);
  sky.addColorStop(1, zone.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = zone.sun;
  ctx.beginPath();
  ctx.arc(w * 0.78, horizon * 0.48, Math.min(w, h) * 0.065, 0, Math.PI * 2);
  ctx.fill();

  drawCloud(ctx, ((scroll * 16) % (w + 180)) - 90, horizon * 0.26, 48, zone.night ? 'rgba(180,190,255,0.18)' : 'rgba(255,255,255,0.5)');
  drawCloud(ctx, ((scroll * 11 + 240) % (w + 200)) - 100, horizon * 0.4, 34, zone.night ? 'rgba(180,190,255,0.12)' : 'rgba(255,255,255,0.38)');

  drawSkyline(ctx, view, zone, time);

  ctx.fillStyle = zone.groundDeep;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = zone.ground;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 10);
  ctx.lineTo(w * 0.5 - view.roadFar - 6, horizon);
  ctx.lineTo(w * 0.5 - view.roadNear - 22, h);
  ctx.lineTo(0, h);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, horizon + 10);
  ctx.lineTo(w * 0.5 + view.roadFar + 6, horizon);
  ctx.lineTo(w * 0.5 + view.roadNear + 22, h);
  ctx.lineTo(w, h);
  ctx.fill();

  drawRoad(ctx, view, zone, scroll);
  drawScenery(ctx, view, zone, scroll);

  if (fever) {
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const x = ((i * 97 + time * 420) % (w + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(x, horizon);
      ctx.lineTo(x + 18, h);
      ctx.stroke();
    }
  }
}

function drawSkyline(ctx: CanvasRenderingContext2D, view: View, zone: ZoneDef, time: number): void {
  const { w, horizon } = view;
  const base = horizon + 4;
  for (let i = 0; i < 18; i += 1) {
    const bw = 18 + ((i * 17) % 28);
    const bh = 28 + ((i * 29) % 70) + (zone.night ? 10 : 0);
    const x = (i / 18) * w - 8;
    ctx.fillStyle = i % 2 === 0 ? zone.buildingDark : zone.building;
    ctx.fillRect(x, base - bh, bw, bh);
    ctx.fillStyle = zone.window;
    ctx.globalAlpha = zone.night ? 0.55 + Math.sin(time * 2 + i) * 0.15 : 0.35;
    for (let wy = base - bh + 6; wy < base - 8; wy += 10) {
      for (let wx = x + 4; wx < x + bw - 4; wx += 8) {
        ctx.fillRect(wx, wy, 3, 4);
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = zone.haze;
  ctx.globalAlpha = 0.18;
  ctx.fillRect(0, horizon - 8, w, 22);
  ctx.globalAlpha = 1;
}

function drawRoad(ctx: CanvasRenderingContext2D, view: View, zone: ZoneDef, scroll: number): void {
  const { w, h, horizon } = view;
  ctx.fillStyle = zone.road;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - view.roadFar, horizon);
  ctx.lineTo(w * 0.5 + view.roadFar, horizon);
  ctx.lineTo(w * 0.5 + view.roadNear, h);
  ctx.lineTo(w * 0.5 - view.roadNear, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = zone.roadEdge;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - view.roadFar, horizon);
  ctx.lineTo(w * 0.5 - view.roadNear, h);
  ctx.moveTo(w * 0.5 + view.roadFar, horizon);
  ctx.lineTo(w * 0.5 + view.roadNear, h);
  ctx.stroke();

  ctx.strokeStyle = zone.lane;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 14]);
  ctx.lineDashOffset = -scroll * 90;
  for (const lane of [0.5, 1.5]) {
    ctx.beginPath();
    ctx.moveTo(laneX(view, lane, 0), horizon);
    ctx.lineTo(laneX(view, lane, 1.08), h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawScenery(ctx: CanvasRenderingContext2D, view: View, zone: ZoneDef, scroll: number): void {
  for (let i = 0; i < 9; i += 1) {
    const z = (i / 9 + scroll * 0.32) % 1;
    const scale = depthScale(z);
    const y = depthY(view, z);
    const left = view.w * 0.5 - lerp(view.roadFar, view.roadNear, z) - 26 * scale;
    const right = view.w * 0.5 + lerp(view.roadFar, view.roadNear, z) + 26 * scale;
    drawExtrudedBuilding(ctx, left - 34 * scale, y, 30 * scale, 38 * scale, zone, scale);
    drawExtrudedBuilding(ctx, right + 6 * scale, y, 28 * scale, 34 * scale, zone, scale);
    if (i % 2 === 0) {
      drawPalm(ctx, left, y, 32 * scale, zone.foliage);
      drawPalm(ctx, right, y, 28 * scale, zone.foliage);
    }
  }
}

function drawExtrudedBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  zone: ZoneDef,
  scale: number,
): void {
  const d = 8 * scale;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.5, y + 4 * scale, w * 0.55, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = zone.buildingDark;
  ctx.beginPath();
  ctx.moveTo(x + w, y - h);
  ctx.lineTo(x + w + d, y - h - d * 0.4);
  ctx.lineTo(x + w + d, y - d * 0.4);
  ctx.lineTo(x + w, y);
  ctx.fill();
  ctx.fillStyle = zone.building;
  ctx.fillRect(x, y - h, w, h);
  ctx.fillStyle = zone.accent;
  ctx.beginPath();
  ctx.moveTo(x - 3, y - h);
  ctx.lineTo(x + w * 0.5, y - h - 10 * scale);
  ctx.lineTo(x + w + 3, y - h);
  ctx.fill();
}

function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, leaf: string): void {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, size * 0.28, size * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d5a2b';
  ctx.fillRect(x - size * 0.06, y - size * 0.7, size * 0.12, size * 0.7);
  ctx.fillStyle = leaf;
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI * 0.95 + i * 0.38;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * size * 0.34, y - size * 0.78 + Math.sin(a) * size * 0.12, size * 0.36, size * 0.11, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.45, 0, Math.PI * 2);
  ctx.arc(x + s * 0.4, y - s * 0.1, s * 0.38, 0, Math.PI * 2);
  ctx.arc(x + s * 0.8, y, s * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.08, w * 0.52, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTraffic(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: TrafficKind,
  hue: number,
): void {
  const rider = kind === 'scooter' || kind === 'boost';
  const body: BodyClass = rider ? 'scooter' : kind === 'bus' ? 'muscle' : kind === 'van' ? 'hatch' : 'coupe';
  const fake: VehicleDef = {
    id: 0,
    name: kind,
    body,
    color: kind === 'boost' ? '#b6ff3b' : `hsl(${hue} 68% 48%)`,
    accent: kind === 'boost' ? '#eaff9a' : `hsl(${hue} 70% 72%)`,
    trail: 'rgba(255,255,255,0.3)',
    price: 0,
    speed: 1,
    handling: 1,
    cashMult: 1,
    width: kind === 'bus' ? 50 : kind === 'van' ? 44 : rider ? 24 : 40,
    height: kind === 'bus' ? 36 : kind === 'van' ? 30 : rider ? 28 : 24,
    spoiler: kind === 'car',
  };
  drawRide(ctx, x, y, scale, fake, 0, false, 0, false);
}

export function drawRide(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  vehicle: VehicleDef,
  lean: number,
  shield: boolean,
  time: number,
  invuln: boolean,
): void {
  const w = vehicle.width * scale * 1.18;
  const h = vehicle.height * scale * 1.18;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.32);
  drawShadow(ctx, 0, h * 0.42, w, h);

  if (shield) {
    const pulse = 0.35 + Math.sin(time * 8) * 0.12;
    ctx.strokeStyle = `rgba(128,255,219,${pulse})`;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.05, w * 0.72, h * 0.85, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(128,255,219,${0.08 + pulse * 0.08})`;
    ctx.fill();
  }
  if (invuln && Math.floor(time * 16) % 2 === 0) ctx.globalAlpha = 0.5;

  if (vehicle.body === 'scooter') drawScooterBody(ctx, w, h, vehicle, scale);
  else drawCarBody(ctx, w, h, vehicle, scale);

  ctx.fillStyle = vehicle.trail;
  ctx.beginPath();
  ctx.ellipse(-w * 0.18, h * 0.38, 5 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.18, h * 0.38, 5 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScooterBody(ctx: CanvasRenderingContext2D, w: number, h: number, vehicle: VehicleDef, scale: number): void {
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.ellipse(-w * 0.22, h * 0.34, 6 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.24, h * 0.34, 6 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = vehicle.color;
  roundRect(ctx, -w * 0.42, -h * 0.08, w * 0.84, h * 0.38, 6 * scale);
  ctx.fill();
  ctx.fillStyle = vehicle.accent;
  roundRect(ctx, -w * 0.18, -h * 0.42, w * 0.42, h * 0.36, 5 * scale);
  ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.beginPath();
  ctx.arc(w * 0.04, -h * 0.52, 7 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(w * 0.04, -h * 0.56, 5.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-w * 0.08, h * 0.08, w * 0.16, 4 * scale);
}

function drawCarBody(ctx: CanvasRenderingContext2D, w: number, h: number, vehicle: VehicleDef, scale: number): void {
  const roofH = vehicle.body === 'hyper' || vehicle.body === 'sport' || vehicle.body === 'legend' ? h * 0.28 : h * 0.38;
  ctx.fillStyle = shade(vehicle.color, -28);
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.05);
  ctx.lineTo(-w * 0.42, -h * 0.42);
  ctx.lineTo(w * 0.42, -h * 0.42);
  ctx.lineTo(w * 0.5, -h * 0.05);
  ctx.lineTo(w * 0.46, h * 0.28);
  ctx.lineTo(-w * 0.46, h * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = vehicle.color;
  roundRect(ctx, -w * 0.48, -h * 0.12, w * 0.96, h * 0.42, 5 * scale);
  ctx.fill();

  ctx.fillStyle = shade(vehicle.color, 18);
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h * 0.12);
  ctx.lineTo(-w * 0.26, -h * 0.12 - roofH);
  ctx.lineTo(w * 0.26, -h * 0.12 - roofH);
  ctx.lineTo(w * 0.34, -h * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(170, 220, 255, 0.88)';
  ctx.beginPath();
  ctx.moveTo(-w * 0.22, -h * 0.14);
  ctx.lineTo(-w * 0.18, -h * 0.14 - roofH * 0.72);
  ctx.lineTo(w * 0.18, -h * 0.14 - roofH * 0.72);
  ctx.lineTo(w * 0.22, -h * 0.14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.ellipse(-w * 0.32, h * 0.3, 8 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.32, h * 0.3, 8 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfd8dc';
  ctx.beginPath();
  ctx.ellipse(-w * 0.32, h * 0.3, 3.4 * scale, 2.6 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.32, h * 0.3, 3.4 * scale, 2.6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(-w * 0.46, h * 0.16, w * 0.92, 5 * scale);
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(-w * 0.44, h * 0.02, 9 * scale, 5 * scale);
  ctx.fillRect(w * 0.44 - 9 * scale, h * 0.02, 9 * scale, 5 * scale);
  ctx.fillStyle = '#ffe8a3';
  ctx.fillRect(-6 * scale, h * 0.08, 12 * scale, 5 * scale);

  if (vehicle.spoiler) {
    ctx.fillStyle = vehicle.accent;
    ctx.fillRect(-w * 0.28, -h * 0.2 - roofH, w * 0.56, 3.5 * scale);
  }
}

function shade(hex: string, amt: number): string {
  if (!hex.startsWith('#') || hex.length < 7) return hex;
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function drawPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: PickupKind,
  bob: number,
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 5 * scale);
  ctx.shadowColor = pickupGlow(kind);
  ctx.shadowBlur = 14 * scale;
  if (kind === 'coin') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 11 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3bf';
    ctx.font = `bold ${12 * scale}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
  } else if (kind === 'parcel') {
    ctx.fillStyle = '#e9c46a';
    roundRect(ctx, -12 * scale, -10 * scale, 24 * scale, 20 * scale, 3 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#bc6c25';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -10 * scale);
    ctx.lineTo(0, 10 * scale);
    ctx.moveTo(-12 * scale, 0);
    ctx.lineTo(12 * scale, 0);
    ctx.stroke();
  } else {
    const colors: Record<string, string> = {
      turbo: '#ff6b35',
      magnet: '#4cc9f0',
      frenzy: '#ffd166',
      shield: '#80ffdb',
    };
    ctx.fillStyle = colors[kind] ?? '#fff';
    roundRect(ctx, -13 * scale, -13 * scale, 26 * scale, 26 * scale, 7 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#102027';
    ctx.font = `bold ${9 * scale}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = kind === 'turbo' ? 'GO' : kind === 'magnet' ? 'MAG' : kind === 'frenzy' ? '2X' : 'SH';
    ctx.fillText(label, 0, 1);
  }
  ctx.restore();
}

function pickupGlow(kind: PickupKind): string {
  if (kind === 'coin') return 'rgba(255,209,102,0.9)';
  if (kind === 'parcel') return 'rgba(255,232,163,0.85)';
  if (kind === 'shield') return 'rgba(128,255,219,0.95)';
  if (kind === 'magnet') return 'rgba(76,201,240,0.95)';
  if (kind === 'frenzy') return 'rgba(255,209,102,0.95)';
  return 'rgba(255,107,53,0.95)';
}

export function drawHazard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: HazardKind,
): void {
  ctx.save();
  ctx.translate(x, y);
  drawShadow(ctx, 0, 8 * scale, 22 * scale, 12 * scale);
  if (kind === 'cone') {
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.moveTo(0, -16 * scale);
    ctx.lineTo(9 * scale, 8 * scale);
    ctx.lineTo(-9 * scale, 8 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-6 * scale, -2 * scale, 12 * scale, 3 * scale);
  } else if (kind === 'oil') {
    ctx.fillStyle = 'rgba(20,20,28,0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 16 * scale, 7 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(128,255,219,0.25)';
    ctx.beginPath();
    ctx.ellipse(-3 * scale, 0, 6 * scale, 2.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e9ecef';
    ctx.fillRect(-16 * scale, -8 * scale, 32 * scale, 12 * scale);
    ctx.fillStyle = '#ef476f';
    ctx.fillRect(-16 * scale, -8 * scale, 8 * scale, 12 * scale);
    ctx.fillRect(0, -8 * scale, 8 * scale, 12 * scale);
  }
  ctx.restore();
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = 'rgba(12, 38, 52, 0.72)',
  radius = 18,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, x + 2, y + 3, w, h, radius);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(8, radius - 1));
  ctx.stroke();
  ctx.restore();
}

export function drawButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  fill: string,
  enabled = true,
): void {
  ctx.save();
  ctx.globalAlpha = enabled ? 1 : 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, x + 2, y + 4, w, h, 18);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 16);
  ctx.stroke();
  ctx.fillStyle = '#102027';
  ctx.font = `bold ${Math.max(14, Math.min(20, h * 0.38))}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function hitButton(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}

export function drawBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  fill: string,
  back = 'rgba(8,24,32,0.55)',
): void {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, Math.max(h, w * clamp(t, 0, 1)), h, h / 2);
  ctx.fill();
}
