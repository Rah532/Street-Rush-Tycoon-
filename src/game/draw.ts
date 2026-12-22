import type { ZoneDef } from './types';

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
    horizon: h * (portrait ? 0.24 : 0.2),
    playerY: h * (portrait ? 0.78 : 0.8),
    roadNear: Math.min(w * (portrait ? 0.46 : 0.28), h * 0.42),
    roadFar: Math.min(w * (portrait ? 0.1 : 0.07), h * 0.08),
  };
}

export function laneX(view: View, lane: number, z: number): number {
  const half = lerp(view.roadFar, view.roadNear, z);
  return view.w * 0.5 + (lane - 1) * ((half * 2) / 3);
}

export function depthY(view: View, z: number): number {
  return lerp(view.horizon, view.playerY + view.h * 0.08, z);
}

export function depthScale(z: number): number {
  return lerp(0.22, 1.12, z);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function drawWorld(
  ctx: CanvasRenderingContext2D,
  view: View,
  zone: ZoneDef,
  scroll: number,
  time: number,
): void {
  const { w, h, horizon } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, zone.skyTop);
  sky.addColorStop(1, zone.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = zone.sun;
  ctx.beginPath();
  ctx.arc(w * 0.78, horizon * 0.55, Math.min(w, h) * 0.07, 0, Math.PI * 2);
  ctx.fill();

  drawCloud(ctx, ((scroll * 18) % (w + 160)) - 80, horizon * 0.28, 46, 'rgba(255,255,255,0.55)');
  drawCloud(ctx, ((scroll * 12 + 220) % (w + 180)) - 90, horizon * 0.42, 34, 'rgba(255,255,255,0.4)');

  ctx.fillStyle = zone.oceanDeep;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = zone.ocean;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= w; x += 16) {
    const y = horizon + 10 + Math.sin(x * 0.03 + time * 2.2) * 4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, horizon + h * 0.18);
  ctx.lineTo(0, horizon + h * 0.18);
  ctx.fill();

  ctx.fillStyle = zone.sand;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 8);
  ctx.lineTo(w * 0.5 - view.roadFar - 8, horizon);
  ctx.lineTo(w * 0.5 - view.roadNear - 18, h);
  ctx.lineTo(0, h);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, horizon + 8);
  ctx.lineTo(w * 0.5 + view.roadFar + 8, horizon);
  ctx.lineTo(w * 0.5 + view.roadNear + 18, h);
  ctx.lineTo(w, h);
  ctx.fill();

  drawRoad(ctx, view, zone, scroll);
  drawScenery(ctx, view, zone, scroll);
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
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - view.roadFar, horizon);
  ctx.lineTo(w * 0.5 - view.roadNear, h);
  ctx.moveTo(w * 0.5 + view.roadFar, horizon);
  ctx.lineTo(w * 0.5 + view.roadNear, h);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 16]);
  ctx.lineDashOffset = -scroll * 80;
  for (const lane of [0.5, 1.5]) {
    ctx.beginPath();
    ctx.moveTo(laneX(view, lane, 0), horizon);
    ctx.lineTo(laneX(view, lane, 1.05), h);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawScenery(ctx: CanvasRenderingContext2D, view: View, zone: ZoneDef, scroll: number): void {
  for (let i = 0; i < 8; i += 1) {
    const z = ((i / 8 + scroll * 0.35) % 1);
    const scale = depthScale(z);
    const y = depthY(view, z);
    const left = view.w * 0.5 - lerp(view.roadFar, view.roadNear, z) - 28 * scale;
    const right = view.w * 0.5 + lerp(view.roadFar, view.roadNear, z) + 28 * scale;
    drawPalm(ctx, left, y, 34 * scale, zone.foliage);
    drawPalm(ctx, right, y, 30 * scale, zone.foliage);
    if (i % 2 === 0) {
      drawStall(ctx, left - 36 * scale, y + 8 * scale, 28 * scale, zone);
      drawStall(ctx, right + 10 * scale, y + 8 * scale, 26 * scale, zone);
    }
  }
}

function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, leaf: string): void {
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

function drawStall(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, zone: ZoneDef): void {
  ctx.fillStyle = zone.building;
  ctx.fillRect(x, y - size, size, size);
  ctx.fillStyle = zone.accent;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - size);
  ctx.lineTo(x + size * 0.5, y - size * 1.35);
  ctx.lineTo(x + size + 4, y - size);
  ctx.fill();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.45, 0, Math.PI * 2);
  ctx.arc(x + s * 0.4, y - s * 0.1, s * 0.38, 0, Math.PI * 2);
  ctx.arc(x + s * 0.8, y, s * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export function drawVehicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: 'car' | 'van' | 'bus',
  hue: number,
): void {
  const w = (kind === 'bus' ? 62 : kind === 'van' ? 52 : 44) * scale;
  const h = (kind === 'bus' ? 40 : kind === 'van' ? 34 : 26) * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.42, w * 0.48, h * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${hue} 70% 48%)`;
  roundRect(ctx, -w / 2, -h / 2, w, h, 6 * scale);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,230,255,0.85)';
  roundRect(ctx, -w * 0.32, -h * 0.38, w * 0.64, h * 0.32, 3 * scale);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(-w * 0.28, h * 0.38, 5 * scale, 0, Math.PI * 2);
  ctx.arc(w * 0.28, h * 0.38, 5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  kind: 'parcel' | 'coin',
  bob: number,
  glow: number,
): void {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 4 * scale);
  if (kind === 'coin') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(0, 0, 10 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4a261';
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.fillStyle = '#fff3bf';
    ctx.font = `bold ${11 * scale}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
  } else {
    ctx.shadowColor = `rgba(255, 209, 102, ${0.35 + glow * 0.4})`;
    ctx.shadowBlur = 12 + glow * 10;
    ctx.fillStyle = '#e9c46a';
    roundRect(ctx, -11 * scale, -9 * scale, 22 * scale, 18 * scale, 3 * scale);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#bc6c25';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -9 * scale);
    ctx.lineTo(0, 9 * scale);
    ctx.moveTo(-11 * scale, 0);
    ctx.lineTo(11 * scale, 0);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawScooter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lean: number,
  engine: number,
  bag: number,
  shield: number,
  invuln: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean * 0.28);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 28, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (shield > 0) {
    ctx.strokeStyle = `rgba(128,255,219,${0.35 + Math.sin(time * 6) * 0.15})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 + shield * 2, 40 + shield * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (invuln && Math.floor(time * 16) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.arc(-12, 22, 8, 0, Math.PI * 2);
  ctx.arc(14, 22, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff6b35';
  roundRect(ctx, -18, -2, 40, 16, 6);
  ctx.fill();
  ctx.fillStyle = engine > 2 ? '#ffe066' : '#f4f1de';
  roundRect(ctx, -8, -16, 22, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.beginPath();
  ctx.arc(4, -22, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(4, -24, 6, 0, Math.PI * 2);
  ctx.fill();

  const bagSize = 12 + bag * 2;
  ctx.shadowColor = bag > 0 ? 'rgba(255, 209, 102, 0.8)' : 'transparent';
  ctx.shadowBlur = bag * 4;
  ctx.fillStyle = bag > 2 ? '#ffd166' : '#bc6c25';
  roundRect(ctx, -22, -8, bagSize, bagSize, 3);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (engine > 0) {
    ctx.fillStyle = `rgba(180,180,180,${0.25 + engine * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(-24 - engine, 10, 8 + engine, 4, 0, 0, Math.PI * 2);
    ctx.fill();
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
  ctx.globalAlpha = enabled ? 1 : 0.72;
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.fillStyle = '#102027';
  ctx.font = `bold ${Math.max(16, h * 0.38)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

export function hitButton(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}
