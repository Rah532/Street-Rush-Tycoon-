import { GameAudio } from './audio';
import {
  depthScale,
  depthY,
  drawButton,
  drawPickup,
  drawScooter,
  drawVehicle,
  drawWorld,
  hitButton,
  laneX,
  lerp,
  makeView,
  type View,
} from './draw';
import { GameInput, type LaneDir } from './input';
import {
  BAG_COSTS,
  ENGINE_COSTS,
  SHIELD_COSTS,
  loadSave,
  writeSave,
} from './save';
import type {
  Particle,
  Pickup,
  Popup,
  RunStats,
  SaveData,
  Screen,
  Traffic,
  VehicleKind,
} from './types';
import { ZONE_ORDER, ZONES } from './zones';
import {
  gameplayStart,
  gameplayStop,
  happytime,
  initPortalSdk,
  requestRewardedAd,
} from '../sdk/portalSdk';

const RUN_SECONDS = 60;
const PLAYER_Z = 0.9;

export class StreetRushGame {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly input: GameInput;
  private readonly audio = new GameAudio();
  private save: SaveData = loadSave();
  private screen: Screen = 'title';
  private view: View = makeView(360, 640);
  private dpr = 1;
  private last = 0;
  private time = 0;
  private paused = false;
  private adBusy = false;

  private lane = 1;
  private laneVisual = 1;
  private lean = 0;
  private hintAlpha = 0;
  private hintArmed = false;
  private scroll = 0;
  private timeLeft = RUN_SECONDS;
  private combo = 0;
  private comboTimer = 0;
  private invuln = 0;
  private hitsLeft = 1;
  private shake = 0;
  private spawnTraffic = 0;
  private spawnPickup = 0;
  private traffic: Traffic[] = [];
  private pickups: Pickup[] = [];
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private stats: RunStats = emptyStats();
  private reviveUsed = false;
  private doubled = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.input = new GameInput(canvas);
    this.audio.setMuted(this.save.muted);
    this.input.onAny = () => this.audio.unlock();
    this.input.onLane = (dir) => this.handleLane(dir);
    this.input.onPointer = (x, y) => this.handlePointer(x, y);
    window.addEventListener('resize', this.resize);
    this.resize();
    void initPortalSdk();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private resize = (): void => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.view = makeView(w, h);
  };

  private frame = (now: number): void => {
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    if (!this.paused) this.update(dt);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    this.laneVisual = lerp(this.laneVisual, this.lane, 1 - Math.pow(0.0008, dt));
    this.lean = lerp(this.lean, (this.lane - this.laneVisual) * 1.6, 0.2);
    this.shake = Math.max(0, this.shake - dt * 8);
    this.updateFx(dt);

    if (this.screen !== 'play') return;

    const zone = ZONES[this.save.zone];
    const speed = (0.42 + this.save.engine * 0.035) * zone.speed;
    this.scroll += speed * dt;
    this.timeLeft -= dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.hintArmed) this.hintAlpha = Math.min(1, this.hintAlpha + dt * 2);
    else this.hintAlpha = Math.max(0, this.hintAlpha - dt * 2.4);

    this.spawnTraffic -= dt;
    this.spawnPickup -= dt;
    if (this.spawnTraffic <= 0) {
      this.trySpawnTraffic();
      this.spawnTraffic = 0.72 / zone.speed;
    }
    if (this.spawnPickup <= 0) {
      this.trySpawnPickup();
      this.spawnPickup = 0.55;
    }

    for (const car of this.traffic) car.z += speed * dt * 0.92;
    for (const item of this.pickups) {
      item.z += speed * dt;
      item.bob += dt * 6;
      if (this.save.shield > 0 && !item.taken && item.z > 0.62 && Math.abs(item.lane - this.lane) === 1) {
        item.lane = lerp(item.lane, this.lane, dt * (1.4 + this.save.shield));
      }
    }

    this.resolvePickups();
    this.resolveTraffic();
    this.traffic = this.traffic.filter((car) => car.z < 1.15);
    this.pickups = this.pickups.filter((item) => !item.taken && item.z < 1.15);
    this.emitExhaust();

    if (this.timeLeft <= 0) this.endRun();
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.y -= 28 * dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  private handleLane(dir: LaneDir): void {
    if (this.screen !== 'play' || this.paused) return;
    const next = Math.max(0, Math.min(2, this.lane + dir));
    if (next === this.lane) return;
    this.lane = next;
    if (this.hintArmed) {
      this.hintArmed = false;
      this.save.hintDone = true;
      writeSave(this.save);
    }
  }

  private handlePointer(x: number, y: number): void {
    if (this.adBusy) return;
    const { w, h } = this.view;
    if (hitButton(x, y, w - 58, 14, 44, 36)) {
      this.toggleMute();
      return;
    }

    if (this.screen === 'title') {
      const playY = h < 520 ? h * 0.58 : h * 0.62;
      if (hitButton(x, y, w * 0.5 - 110, playY, 220, 64)) this.startRun();
      else if (hitButton(x, y, w * 0.5 - 110, playY + 78, 220, 52)) this.openGarage();
      return;
    }

    if (this.screen === 'play') {
      this.handleLane(x < w * 0.5 ? -1 : 1);
      return;
    }

    if (this.screen === 'crash') {
      if (!this.reviveUsed && hitButton(x, y, w * 0.5 - 120, h * 0.52, 240, 56)) {
        void this.watchRevive();
      } else if (hitButton(x, y, w * 0.5 - 120, h * 0.52 + 70, 240, 50)) {
        this.endRun();
      }
      return;
    }

    if (this.screen === 'summary') {
      if (!this.doubled && hitButton(x, y, w * 0.5 - 130, h * 0.58, 260, 52)) {
        void this.watchDouble();
      } else if (hitButton(x, y, w * 0.5 - 130, h * 0.58 + 64, 260, 50)) {
        this.openGarage();
      } else if (hitButton(x, y, w * 0.5 - 130, h * 0.58 + 124, 260, 50)) {
        this.startRun();
      }
      return;
    }

    if (this.screen === 'garage') this.handleGaragePointer(x, y);
  }

  private handleGaragePointer(x: number, y: number): void {
    const layout = this.garageLayout();
    if (hitButton(x, y, layout.play.x, layout.play.y, layout.play.w, layout.play.h)) {
      this.startRun();
      return;
    }
    if (this.tryBuy(x, y, 'engine', ENGINE_COSTS, 5, layout.engine)) return;
    if (this.tryBuy(x, y, 'bag', BAG_COSTS, 5, layout.bag)) return;
    if (this.tryBuy(x, y, 'shield', SHIELD_COSTS, 3, layout.shield)) return;
    for (const zoneBtn of layout.zones) {
      if (!hitButton(x, y, zoneBtn.x, zoneBtn.y, zoneBtn.w, zoneBtn.h)) continue;
      const zone = ZONES[zoneBtn.id];
      if (this.save.unlocked.includes(zone.id)) {
        this.save.zone = zone.id;
        writeSave(this.save);
        this.audio.click();
      } else if (this.save.cash >= zone.unlockCost) {
        this.save.cash -= zone.unlockCost;
        this.save.unlocked.push(zone.id);
        this.save.zone = zone.id;
        writeSave(this.save);
        this.audio.upgrade();
        happytime();
      }
    }
  }

  private tryBuy(
    px: number,
    py: number,
    key: 'engine' | 'bag' | 'shield',
    costs: number[],
    max: number,
    box: { x: number; y: number; w: number; h: number },
  ): boolean {
    if (!hitButton(px, py, box.x, box.y, box.w, box.h)) return false;
    const level = this.save[key];
    if (level >= max) return true;
    const cost = costs[level];
    if (this.save.cash < cost) return true;
    this.save.cash -= cost;
    this.save[key] = level + 1;
    writeSave(this.save);
    this.audio.upgrade();
    happytime();
    return true;
  }

  private startRun(): void {
    this.audio.unlock();
    this.audio.click();
    this.screen = 'play';
    this.lane = 1;
    this.laneVisual = 1;
    this.lean = 0;
    this.scroll = 0;
    this.timeLeft = RUN_SECONDS;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 1.1;
    this.hitsLeft = 1 + this.save.shield;
    this.traffic = [];
    this.pickups = [];
    this.particles = [];
    this.popups = [];
    this.stats = emptyStats();
    this.reviveUsed = false;
    this.doubled = false;
    this.spawnTraffic = 0.4;
    this.spawnPickup = 0.2;
    this.hintArmed = !this.save.hintDone;
    this.hintAlpha = this.hintArmed ? 1 : 0;
    gameplayStart();
  }

  private openGarage(): void {
    this.audio.click();
    this.screen = 'garage';
    gameplayStop();
  }

  private endRun(): void {
    this.stats.cash = Math.round(this.stats.cash);
    this.save.cash += this.stats.cash;
    this.save.bestCash = Math.max(this.save.bestCash, this.stats.cash);
    this.save.runs += 1;
    writeSave(this.save);
    this.screen = 'summary';
    gameplayStop();
    if (this.stats.cash >= 120) happytime();
  }

  private async watchRevive(): Promise<void> {
    if (this.reviveUsed || this.adBusy) return;
    this.adBusy = true;
    const ok = await requestRewardedAd({
      onPause: () => this.pauseForAd(),
      onResume: () => this.resumeFromAd(),
    });
    this.adBusy = false;
    if (!ok) return;
    this.reviveUsed = true;
    this.stats.revived = true;
    this.hitsLeft = 1;
    this.invuln = 1.6;
    this.traffic = this.traffic.filter((car) => car.z < 0.7);
    this.screen = 'play';
    gameplayStart();
  }

  private async watchDouble(): Promise<void> {
    if (this.doubled || this.adBusy) return;
    this.adBusy = true;
    const ok = await requestRewardedAd({
      onPause: () => this.pauseForAd(),
      onResume: () => this.resumeFromAd(),
    });
    this.adBusy = false;
    if (!ok) return;
    this.doubled = true;
    this.stats.doubled = true;
    this.save.cash += this.stats.cash;
    this.stats.cash *= 2;
    this.save.bestCash = Math.max(this.save.bestCash, this.stats.cash);
    writeSave(this.save);
    this.audio.upgrade();
  }

  private pauseForAd(): void {
    this.paused = true;
    this.audio.setAdMuted(true);
    gameplayStop();
  }

  private resumeFromAd(): void {
    this.paused = false;
    this.audio.setAdMuted(false);
    if (this.screen === 'play') gameplayStart();
  }

  private toggleMute(): void {
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    writeSave(this.save);
    this.audio.click();
  }

  private trySpawnTraffic(): void {
    const lane = Math.floor(Math.random() * 3);
    if (this.traffic.some((car) => car.lane === lane && car.z < 0.22)) return;
    const windowCars = this.traffic.filter((car) => car.z < 0.28);
    const blocked = new Set(windowCars.map((car) => car.lane));
    blocked.add(lane);
    if (blocked.size >= 3) return;
    const kinds: VehicleKind[] = ['car', 'car', 'van', 'bus'];
    this.traffic.push({
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      lane,
      z: 0.02,
      hue: 10 + Math.random() * 300,
      nearMissed: false,
      hit: false,
    });
  }

  private trySpawnPickup(): void {
    const lane = Math.floor(Math.random() * 3);
    if (this.pickups.some((item) => item.lane === lane && item.z < 0.2)) return;
    if (this.traffic.some((car) => car.lane === lane && car.z < 0.18)) return;
    this.pickups.push({
      kind: Math.random() < 0.38 ? 'coin' : 'parcel',
      lane,
      z: 0.03,
      taken: false,
      bob: Math.random() * 6,
    });
  }

  private resolvePickups(): void {
    const magnet = this.save.shield > 0 ? 0.55 : 0.38;
    for (const item of this.pickups) {
      if (item.taken) continue;
      if (Math.abs(item.z - PLAYER_Z) > 0.07) continue;
      if (Math.abs(item.lane - this.lane) > magnet) continue;
      item.taken = true;
      const mult = this.multiplier();
      const zone = ZONES[this.save.zone];
      if (item.kind === 'coin') {
        const value = Math.round((8 + this.save.engine * 2) * zone.payout * mult);
        this.stats.cash += value;
        this.stats.coins += 1;
        this.audio.coin();
        this.popup(`+$${value}`, '#ffd166');
      } else {
        const value = Math.round((16 + this.save.bag * 7) * zone.payout * mult);
        this.stats.cash += value;
        this.stats.parcels += 1;
        this.bumpCombo();
        this.audio.pickup(this.combo);
        this.popup(`PARCEL +$${value}`, '#ffe8a3');
      }
      this.burst(laneX(this.view, this.laneVisual, PLAYER_Z), depthY(this.view, PLAYER_Z) - 20, item.kind === 'coin' ? '#ffd166' : '#f4a261');
    }
  }

  private resolveTraffic(): void {
    for (const car of this.traffic) {
      if (car.hit) continue;
      const dz = Math.abs(car.z - PLAYER_Z);
      const laneDelta = Math.abs(car.lane - this.lane);
      if (dz < 0.055 && laneDelta < 0.45) {
        if (this.invuln > 0) continue;
        car.hit = true;
        this.hitsLeft -= 1;
        this.stats.crashes += 1;
        this.invuln = 1.15;
        this.shake = 1;
        this.combo = 0;
        this.audio.crash();
        this.burst(laneX(this.view, this.laneVisual, PLAYER_Z), depthY(this.view, PLAYER_Z), '#ff6b6b');
        if (this.hitsLeft <= 0) {
          if (!this.reviveUsed) {
            this.screen = 'crash';
            gameplayStop();
          } else {
            this.endRun();
          }
        } else {
          this.popup('SHIELD!', '#80ffdb');
        }
        continue;
      }
      if (!car.nearMissed && dz < 0.07 && laneDelta > 0.55 && laneDelta < 1.45) {
        car.nearMissed = true;
        this.stats.nearMisses += 1;
        const bonus = Math.round(6 * ZONES[this.save.zone].payout * this.multiplier());
        this.stats.cash += bonus;
        this.audio.nearMiss();
        this.popup(`NEAR MISS +$${bonus}`, '#80ffdb');
        this.bumpCombo();
      }
    }
  }

  private bumpCombo(): void {
    this.combo += 1;
    this.comboTimer = 2.4;
  }

  private multiplier(): number {
    if (this.combo >= 12) return 5;
    if (this.combo >= 9) return 4;
    if (this.combo >= 6) return 3;
    if (this.combo >= 3) return 2;
    return 1;
  }

  private popup(text: string, color: string): void {
    this.popups.push({
      x: laneX(this.view, this.laneVisual, PLAYER_Z),
      y: depthY(this.view, PLAYER_Z) - 48,
      text,
      life: 0.9,
      color,
    });
  }

  private burst(x: number, y: number, color: string): void {
    for (let i = 0; i < 14; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 90;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 2 + Math.random() * 3,
        color,
        gravity: 80,
      });
    }
  }

  private emitExhaust(): void {
    if (Math.random() > 0.45) return;
    const x = laneX(this.view, this.laneVisual, PLAYER_Z) - 18;
    const y = depthY(this.view, PLAYER_Z) + 10;
    this.particles.push({
      x,
      y,
      vx: -20 - Math.random() * 20,
      vy: 10 + Math.random() * 16,
      life: 0.35,
      maxLife: 0.35,
      size: 3 + this.save.engine,
      color: 'rgba(210,210,210,0.7)',
      gravity: -10,
    });
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const shakeX = this.shake ? (Math.random() - 0.5) * 10 * this.shake : 0;
    const shakeY = this.shake ? (Math.random() - 0.5) * 8 * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawWorld(ctx, this.view, ZONES[this.save.zone], this.scroll, this.time);

    if (this.screen === 'play' || this.screen === 'crash') {
      this.drawEntities();
      drawScooter(
        ctx,
        laneX(this.view, this.laneVisual, PLAYER_Z),
        depthY(this.view, PLAYER_Z),
        this.lean,
        this.save.engine,
        this.save.bag,
        this.save.shield,
        this.invuln > 0,
        this.time,
      );
    } else if (this.screen === 'title') {
      drawScooter(ctx, this.view.w * 0.5, this.view.h * 0.46, Math.sin(this.time * 1.4) * 0.15, this.save.engine, this.save.bag, this.save.shield, false, this.time);
    }

    this.drawFx();
    ctx.restore();
    this.drawHud();
  }

  private drawEntities(): void {
    const items = [
      ...this.traffic.map((car) => ({ z: car.z, draw: () => {
        drawVehicle(
          this.ctx,
          laneX(this.view, car.lane, car.z),
          depthY(this.view, car.z),
          depthScale(car.z),
          car.kind,
          car.hue,
        );
      } })),
      ...this.pickups.map((item) => ({ z: item.z, draw: () => {
        drawPickup(
          this.ctx,
          laneX(this.view, item.lane, item.z),
          depthY(this.view, item.z) - 10 * depthScale(item.z),
          depthScale(item.z),
          item.kind,
          item.bob,
          this.save.bag / 5,
        );
      } })),
    ].sort((a, b) => a.z - b.z);
    for (const item of items) item.draw();
  }

  private drawFx(): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px Trebuchet MS, sans-serif';
    for (const popup of this.popups) {
      ctx.globalAlpha = Math.max(0, popup.life / 0.9);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawHud(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    drawButton(ctx, w - 58, 14, 44, 36, this.save.muted ? '🔇' : '🔊', '#ffe8a3');

    if (this.screen === 'title') {
      const compact = h < 520;
      const titleSize = Math.min(compact ? 40 : 54, w * 0.09);
      const titleY = compact ? h * 0.12 : h * 0.15;
      const playY = compact ? h * 0.58 : h * 0.62;
      ctx.fillStyle = 'rgba(6, 30, 40, 0.28)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff8e7';
      ctx.textAlign = 'center';
      ctx.font = `bold ${titleSize}px Trebuchet MS, sans-serif`;
      ctx.fillText('STREET RUSH', w * 0.5, titleY);
      ctx.fillStyle = '#ffd166';
      ctx.fillText('TYCOON', w * 0.5, titleY + titleSize * 0.95);
      ctx.fillStyle = '#e9f7f4';
      ctx.font = `${compact ? 14 : 16}px Trebuchet MS, sans-serif`;
      ctx.fillText('60s island courier hustle', w * 0.5, titleY + titleSize * 1.7);
      drawButton(ctx, w * 0.5 - 110, playY, 220, 64, 'PLAY', '#ffd166');
      drawButton(ctx, w * 0.5 - 110, playY + 78, 220, 52, 'GARAGE', '#80ffdb');
      ctx.fillStyle = '#fff';
      ctx.font = '14px Trebuchet MS, sans-serif';
      if (compact) {
        ctx.textAlign = 'left';
        ctx.fillText(`Bank $${this.save.cash}   Best $${this.save.bestCash}`, 16, 28);
        ctx.textAlign = 'center';
      } else {
        ctx.fillText(`Bank $${this.save.cash}   Best $${this.save.bestCash}`, w * 0.5, h * 0.94);
      }
      return;
    }

    if (this.screen === 'play' || this.screen === 'crash') {
      ctx.fillStyle = 'rgba(8, 24, 32, 0.45)';
      ctx.fillRect(12, 12, 168, 78);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 18px Trebuchet MS, sans-serif';
      ctx.fillText(`TIME ${Math.ceil(Math.max(0, this.timeLeft))}`, 22, 36);
      ctx.fillText(`$${Math.round(this.stats.cash)}`, 22, 58);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`COMBO x${this.multiplier()}`, 22, 80);
      if (this.screen === 'play' && this.hintAlpha > 0.02) {
        ctx.globalAlpha = this.hintAlpha;
        ctx.fillStyle = 'rgba(8,24,32,0.62)';
        ctx.fillRect(w * 0.12, h * 0.5, w * 0.76, 54);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 16px Trebuchet MS, sans-serif';
        const hint = window.matchMedia('(pointer: coarse)').matches
          ? 'Swipe or tap left / right to switch lanes'
          : 'Arrow keys or A / D to switch lanes';
        ctx.fillText(hint, w * 0.5, h * 0.5 + 32);
        ctx.globalAlpha = 1;
      }
    }

    if (this.screen === 'crash') {
      this.overlay();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 32px Trebuchet MS, sans-serif';
      ctx.fillText('WIPEOUT', w * 0.5, h * 0.4);
      drawButton(ctx, w * 0.5 - 120, h * 0.52, 240, 56, 'REVIVE', '#80ffdb', !this.reviveUsed);
      drawButton(ctx, w * 0.5 - 120, h * 0.52 + 70, 240, 50, 'END RUN', '#ffd166');
    }

    if (this.screen === 'summary') {
      this.overlay();
      ctx.fillStyle = '#fff8e7';
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px Trebuchet MS, sans-serif';
      ctx.fillText('RUN COMPLETE', w * 0.5, h * 0.22);
      ctx.font = '20px Trebuchet MS, sans-serif';
      ctx.fillText(`Cash $${this.stats.cash}`, w * 0.5, h * 0.32);
      ctx.fillText(`Parcels ${this.stats.parcels}   Coins ${this.stats.coins}`, w * 0.5, h * 0.38);
      ctx.fillText(`Near misses ${this.stats.nearMisses}`, w * 0.5, h * 0.44);
      ctx.fillText(`Bank $${this.save.cash}`, w * 0.5, h * 0.5);
      if (!this.doubled) drawButton(ctx, w * 0.5 - 130, h * 0.58, 260, 52, '2X RUN CASH', '#80ffdb');
      drawButton(ctx, w * 0.5 - 130, h * 0.58 + 64, 260, 50, 'GARAGE', '#ffe8a3');
      drawButton(ctx, w * 0.5 - 130, h * 0.58 + 124, 260, 50, 'PLAY AGAIN', '#ffd166');
    }

    if (this.screen === 'garage') this.drawGarage();
    if (this.adBusy) {
      this.overlay();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Trebuchet MS, sans-serif';
      ctx.fillText('Reward break…', w * 0.5, h * 0.5);
    }
  }

  private overlay(): void {
    this.ctx.fillStyle = 'rgba(6, 22, 30, 0.82)';
    this.ctx.fillRect(0, 0, this.view.w, this.view.h);
  }

  private garageLayout() {
    const { w, h } = this.view;
    const landscape = w > h;
    const cardW = Math.min(landscape ? 240 : 300, w * (landscape ? 0.42 : 0.86));
    const left = landscape ? w * 0.08 : w * 0.5 - cardW / 2;
    const right = landscape ? w * 0.52 : left;
    const top = landscape ? 86 : h * 0.16;
    const gap = landscape ? 50 : 64;
    return {
      engine: { x: left, y: top, w: cardW, h: landscape ? 46 : 56 },
      bag: { x: left, y: top + gap, w: cardW, h: landscape ? 46 : 56 },
      shield: { x: left, y: top + gap * 2, w: cardW, h: landscape ? 46 : 56 },
      zones: ZONE_ORDER.map((id, i) => ({
        id,
        x: right,
        y: landscape ? top + i * 50 : top + gap * 3 + 18 + i * 50,
        w: cardW,
        h: 44,
      })),
      play: {
        x: landscape ? right : left,
        y: landscape ? top + 168 : Math.min(h - 64, top + gap * 3 + 178),
        w: cardW,
        h: 48,
      },
    };
  }

  private drawGarage(): void {
    const ctx = this.ctx;
    const { w } = this.view;
    this.overlay();
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px Trebuchet MS, sans-serif';
    ctx.fillText('GARAGE & UPGRADES', w * 0.5, 48);
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText(`Bank $${this.save.cash}   Zone ${ZONES[this.save.zone].name}`, w * 0.5, 74);

    const layout = this.garageLayout();
    this.drawUpgradeCard(layout.engine, 'Scooter Engine', this.save.engine, 5, ENGINE_COSTS);
    this.drawUpgradeCard(layout.bag, 'Delivery Bag', this.save.bag, 5, BAG_COSTS);
    this.drawUpgradeCard(layout.shield, 'Bumper Shield', this.save.shield, 3, SHIELD_COSTS);

    for (const zoneBtn of layout.zones) {
      const zone = ZONES[zoneBtn.id];
      const unlocked = this.save.unlocked.includes(zone.id);
      const selected = this.save.zone === zone.id;
      const label = unlocked
        ? `${selected ? '▶ ' : ''}${zone.name}`
        : `${zone.name}  $${zone.unlockCost}`;
      drawButton(ctx, zoneBtn.x, zoneBtn.y, zoneBtn.w, zoneBtn.h, label, selected ? '#ffd166' : '#caf0f8', unlocked || this.save.cash >= zone.unlockCost);
    }
    drawButton(ctx, layout.play.x, layout.play.y, layout.play.w, layout.play.h, 'START RUN', '#ffd166');
  }

  private drawUpgradeCard(
    box: { x: number; y: number; w: number; h: number },
    name: string,
    level: number,
    max: number,
    costs: number[],
  ): void {
    const maxed = level >= max;
    const cost = maxed ? 0 : costs[level];
    const label = maxed ? `${name}  MAX` : `${name}  Lv${level}  $${cost}`;
    drawButton(this.ctx, box.x, box.y, box.w, box.h, label, '#ffe8a3', maxed || this.save.cash >= cost);
  }

}

function emptyStats(): RunStats {
  return { cash: 0, parcels: 0, coins: 0, nearMisses: 0, crashes: 0, doubled: false, revived: false };
}

export function bootGame(canvas: HTMLCanvasElement): StreetRushGame {
  return new StreetRushGame(canvas);
}
