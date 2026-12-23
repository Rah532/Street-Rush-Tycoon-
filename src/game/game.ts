import { GameAudio } from './audio';
import {
  clamp,
  drawBar,
  drawButton,
  drawPanel,
  drawRide,
  hitButton,
  roundRect,
  lerp,
  makeView,
  type View,
} from './draw';
import { GameInput, type LaneDir } from './input';
import { PLAYER_Z, WorldRenderer } from './renderer3d';
import { LEVEL_COUNT, LEVELS, crateLevel, crateReward, starsForCash, vehiclePrice } from './levels';
import { canEnterLevel, loadSave, ownsVehicle, writeSave } from './save';
import type {
  Hazard,
  HazardKind,
  Particle,
  Pickup,
  PickupKind,
  Popup,
  PowerState,
  RunStats,
  SaveData,
  Screen,
  StarterKind,
  Traffic,
  TrafficKind,
} from './types';
import { VEHICLE_COUNT, vehicleById } from './vehicles';
import { zoneForLevel } from './zones';
import { gameplayStart, gameplayStop, happytime, initPortalSdk, requestRewardedAd } from '../sdk/portalSdk';

const POWER_TIME = { turbo: 6.5, magnet: 7.5, frenzy: 8, shield: 7.2 };
const SHIELD_WARN = 2.1;

export class StreetRushGame {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly input: GameInput;
  private readonly renderer: WorldRenderer | null;
  private readonly audio = new GameAudio();
  private save: SaveData = loadSave();
  private screen: Screen = 'title';
  private view: View = makeView(360, 640);
  private dpr = 1;
  private last = 0;
  private time = 0;
  private paused = false;
  private adBusy = false;

  private playerX = 1;
  private playerTarget = 1;
  private lean = 0;
  private lastPlayerX = 1;
  private hintAlpha = 0;
  private hintArmed = false;
  private scroll = 0;
  private timeLeft = 50;
  private combo = 0;
  private comboTimer = 0;
  private invuln = 0;
  private shake = 0;
  private spawnTraffic = 0;
  private spawnPickup = 0;
  private spawnHazard = 0;
  private surgeTimer = 0;
  private traffic: Traffic[] = [];
  private pickups: Pickup[] = [];
  private hazards: Hazard[] = [];
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private stats: RunStats = emptyStats();
  private reviveUsed = false;
  private doubled = false;
  private powers: PowerState = emptyPowers();
  private fever = 0;
  private feverTime = 0;
  private nearStreak = 0;
  private nearTimer = 0;
  private shieldWarnPlayed = false;
  private slip = 0;
  private levelId = 1;
  private crateCash = 0;
  private celebrate = 0;
  private garagePage = 0;
  private levelPage = 0;
  private shopFocus = 1;
  private fps = 60;
  private fpsAccum = 0;
  private fpsFrames = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly hud: HTMLCanvasElement,
  ) {
    const ctx = hud.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.renderer = WorldRenderer.tryCreate(canvas);
    this.input = new GameInput(hud);
    this.audio.setMuted(this.save.muted);
    this.input.onAny = () => this.audio.unlock();
    this.input.onLane = (dir) => this.handleLane(dir);
    this.input.onPointer = (x, y) => this.handlePointer(x, y);
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVis);
    this.resize();
    void initPortalSdk();
    this.exposeDebug();
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private resize = (): void => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.hud.width = Math.floor(w * this.dpr);
    this.hud.height = Math.floor(h * this.dpr);
    this.hud.style.width = `${w}px`;
    this.hud.style.height = `${h}px`;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.view = makeView(w, h);
    this.renderer?.resize(w, h);
  };

  private onVis = (): void => {
    if (document.hidden) {
      this.paused = true;
      this.audio.setAdMuted(true);
    } else if (!this.adBusy) {
      this.paused = false;
      this.audio.setAdMuted(false);
    }
  };

  private frame = (now: number): void => {
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.033, raw);
    this.last = now;
    this.time += dt;
    this.fpsAccum += raw;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
    if (!this.paused) this.update(dt);
    this.draw();
    requestAnimationFrame(this.frame);
  };

  private update(dt: number): void {
    this.updateSteer(dt);
    this.shake = Math.max(0, this.shake - dt * 8);
    this.celebrate = Math.max(0, this.celebrate - dt);
    this.updateFx(dt);
    if (this.screen !== 'play') return;

    const level = LEVELS[this.levelId - 1];
    const ride = vehicleById(this.save.equipped, this.save.starter);
    const turbo = this.powers.turbo > 0 ? 1.32 : 1;
    const feverBoost = this.feverTime > 0 ? 1.18 : 1;
    const speed = (level.speed + ride.speed * 0.08) * turbo * feverBoost;
    this.scroll += speed * dt;
    this.timeLeft -= dt;
    this.invuln = Math.max(0, this.invuln - dt);
    this.slip = Math.max(0, this.slip - dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    this.nearTimer -= dt;
    if (this.nearTimer <= 0) this.nearStreak = 0;
    if (this.hintArmed) this.hintAlpha = Math.min(1, this.hintAlpha + dt * 2);
    else this.hintAlpha = Math.max(0, this.hintAlpha - dt * 2.4);

    this.tickPowers(dt);
    this.tickFever(dt);

    this.spawnTraffic -= dt;
    this.spawnPickup -= dt;
    this.spawnHazard -= dt;
    this.surgeTimer -= dt;
    if (this.spawnTraffic <= 0) {
      this.trySpawnTraffic();
      this.spawnTraffic = level.trafficGap;
    }
    if (this.spawnPickup <= 0) {
      this.trySpawnPickup();
      this.spawnPickup = 0.52;
    }
    if (this.spawnHazard <= 0) {
      this.trySpawnHazard();
      this.spawnHazard = level.hazardGap;
    }
    if (this.surgeTimer <= 0) {
      this.spawnSurge();
      this.surgeTimer = level.surgeEvery;
    }

    for (const car of this.traffic) car.z += speed * dt * 0.9;
    for (const item of this.pickups) {
      item.z += speed * dt;
      item.bob += dt * 6;
      if (this.powers.magnet > 0 && !item.taken && item.kind !== 'turbo' && item.kind !== 'magnet' && item.kind !== 'frenzy' && item.kind !== 'shield') {
        if (item.z > 0.42 && Math.abs(item.lane - this.playerX) < 1.7) {
          item.lane = lerp(item.lane, this.playerX, dt * 4.2);
        }
      }
    }
    for (const hazard of this.hazards) hazard.z += speed * dt;

    this.resolvePickups();
    this.resolveTraffic();
    this.resolveHazards();
    this.traffic = this.traffic.filter((car) => car.z < 1.16);
    this.pickups = this.pickups.filter((item) => !item.taken && item.z < 1.16);
    this.hazards = this.hazards.filter((item) => !item.hit && item.z < 1.16);
    this.emitTrail();

    if (this.timeLeft <= 0) this.finishRun();
  }

  private updateSteer(dt: number): void {
    const ride = vehicleById(this.save.equipped, this.save.starter);
    const follow = 18 * ride.handling;
    const slipMul = this.slip > 0 ? 0.45 : 1;
    this.playerX = lerp(this.playerX, this.playerTarget, 1 - Math.exp(-follow * slipMul * dt));
    this.playerX = clamp(this.playerX, 0, 2);
    const vx = (this.playerX - this.lastPlayerX) / Math.max(dt, 0.001);
    this.lean = lerp(this.lean, clamp(vx * 0.18, -1.15, 1.15), 1 - Math.exp(-18 * dt));
    this.lastPlayerX = this.playerX;
  }

  private tickPowers(dt: number): void {
    (Object.keys(this.powers) as (keyof PowerState)[]).forEach((key) => {
      this.powers[key] = Math.max(0, this.powers[key] - dt);
    });
    if (this.powers.shield > 0 && this.powers.shield <= SHIELD_WARN && !this.shieldWarnPlayed) {
      this.shieldWarnPlayed = true;
      this.audio.shieldWarn();
    }
    if (this.powers.shield <= 0) this.shieldWarnPlayed = false;
  }

  private tickFever(dt: number): void {
    if (this.feverTime > 0) {
      this.feverTime -= dt;
      if (Math.random() < dt * 8) {
        const value = Math.round(6 * LEVELS[this.levelId - 1].payout * this.cashMult());
        this.stats.cash += value;
        this.popup(`+$${value}`, '#ffd166', 16);
      }
      if (Math.floor(this.time * 6) !== Math.floor((this.time - dt) * 6)) {
        this.audio.feverChime(Math.floor(this.time * 6) % 8);
      }
      if (this.feverTime <= 0) {
        this.fever = 0;
        this.audio.setFever(false);
      }
      return;
    }
    this.fever = Math.max(0, this.fever - dt * 4);
  }

  private updateFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-90);
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.y -= 30 * dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  private handleLane(dir: LaneDir): void {
    if (this.screen === 'levels') {
      this.save.selectedLevel = clamp(this.save.selectedLevel + dir, 1, this.save.unlockedLevel);
      this.levelPage = Math.floor((this.save.selectedLevel - 1) / 10);
      writeSave(this.save);
      return;
    }
    if (this.screen !== 'play' || this.paused) return;
    const nearest = Math.round(this.playerTarget);
    this.playerTarget = clamp(nearest + dir, 0, 2);
    this.dismissHint();
  }

  private dismissHint(): void {
    if (!this.hintArmed) return;
    this.hintArmed = false;
    this.save.hintDone = true;
    writeSave(this.save);
  }

  private handlePointer(x: number, y: number): void {
    if (this.adBusy) return;
    const { w, h } = this.view;
    if (hitButton(x, y, w - 58, 14, 44, 36)) {
      this.toggleMute();
      return;
    }

    if (this.screen === 'title') {
      const playY = h < 520 ? h * 0.56 : h * 0.6;
      if (hitButton(x, y, w * 0.5 - 120, playY, 240, 58)) this.onPlayPressed();
      else if (hitButton(x, y, w * 0.5 - 120, playY + 70, 240, 48)) this.openLevels();
      else if (hitButton(x, y, w * 0.5 - 120, playY + 128, 240, 48)) this.openGarage();
      return;
    }

    if (this.screen === 'starter') {
      if (hitButton(x, y, w * 0.5 - 150, h * 0.62, 140, 52)) this.chooseStarter('scooter');
      else if (hitButton(x, y, w * 0.5 + 10, h * 0.62, 140, 52)) this.chooseStarter('car');
      return;
    }

    if (this.screen === 'levels') {
      this.handleLevelPointer(x, y);
      return;
    }

    if (this.screen === 'play') {
      this.handleLane(x < w * 0.5 ? -1 : 1);
      return;
    }

    if (this.screen === 'crash') {
      if (!this.reviveUsed && hitButton(x, y, w * 0.5 - 120, h * 0.52, 240, 56)) void this.watchRevive();
      else if (hitButton(x, y, w * 0.5 - 120, h * 0.52 + 70, 240, 50)) this.finishRun();
      return;
    }

    if (this.screen === 'clear' || this.screen === 'fail') {
      this.handleEndPointer(x, y);
      return;
    }

    if (this.screen === 'crate') {
      if (hitButton(x, y, w * 0.5 - 120, h * 0.62, 240, 52)) this.afterCrate();
      return;
    }

    if (this.screen === 'garage') this.handleGaragePointer(x, y);
  }

  private onPlayPressed(): void {
    if (!this.save.starter) {
      this.screen = 'starter';
      this.audio.click();
      return;
    }
    this.openLevels();
  }

  private chooseStarter(kind: StarterKind): void {
    this.save.starter = kind;
    if (!this.save.owned.includes(1)) this.save.owned.push(1);
    this.save.equipped = 1;
    writeSave(this.save);
    this.audio.upgrade();
    this.openLevels();
  }

  private openLevels(): void {
    this.audio.click();
    this.screen = 'levels';
    this.levelPage = Math.floor((this.save.selectedLevel - 1) / 10);
    this.audio.stopMusic();
    gameplayStop();
  }

  private openGarage(focus?: number): void {
    this.audio.click();
    this.shopFocus = focus ?? Math.min(VEHICLE_COUNT, this.save.unlockedLevel);
    this.garagePage = Math.floor((this.shopFocus - 1) / 4);
    this.screen = 'garage';
    this.audio.stopMusic();
    gameplayStop();
  }

  private handleLevelPointer(x: number, y: number): void {
    const layout = this.levelLayout();
    if (hitButton(x, y, layout.back.x, layout.back.y, layout.back.w, layout.back.h)) {
      this.screen = 'title';
      this.audio.click();
      return;
    }
    if (hitButton(x, y, layout.play.x, layout.play.y, layout.play.w, layout.play.h)) {
      this.tryStartSelected();
      return;
    }
    if (hitButton(x, y, layout.prev.x, layout.prev.y, layout.prev.w, layout.prev.h)) {
      this.levelPage = Math.max(0, this.levelPage - 1);
      this.audio.click();
      return;
    }
    if (hitButton(x, y, layout.next.x, layout.next.y, layout.next.w, layout.next.h)) {
      this.levelPage = Math.min(Math.ceil(LEVEL_COUNT / 10) - 1, this.levelPage + 1);
      this.audio.click();
      return;
    }
    for (const cell of layout.cells) {
      if (!hitButton(x, y, cell.x, cell.y, cell.w, cell.h)) continue;
      if (cell.id > this.save.unlockedLevel) return;
      this.save.selectedLevel = cell.id;
      writeSave(this.save);
      this.audio.click();
      return;
    }
  }

  private tryStartSelected(): void {
    const level = this.save.selectedLevel;
    if (!canEnterLevel(this.save, level)) {
      this.openGarage(level);
      this.popup('Buy this ride to enter', '#ffd166', 18);
      return;
    }
    this.startLevel(level);
  }

  private handleEndPointer(x: number, y: number): void {
    const { w, h } = this.view;
    const cleared = this.screen === 'clear';
    if (!this.doubled && hitButton(x, y, w * 0.5 - 130, h * 0.62, 260, 48)) {
      void this.watchDouble();
      return;
    }
    if (cleared && hitButton(x, y, w * 0.5 - 130, h * 0.62 + 58, 260, 48)) {
      this.goNextLevel();
      return;
    }
    if (hitButton(x, y, w * 0.5 - 130, h * 0.62 + (cleared ? 116 : 58), 260, 46)) {
      this.openLevels();
      return;
    }
    if (hitButton(x, y, w * 0.5 - 130, h * 0.62 + (cleared ? 170 : 112), 260, 46)) {
      this.startLevel(this.levelId);
    }
  }

  private goNextLevel(): void {
    const next = Math.min(LEVEL_COUNT, this.levelId + 1);
    this.save.selectedLevel = next;
    writeSave(this.save);
    if (!canEnterLevel(this.save, next)) {
      this.openGarage(next);
      return;
    }
    this.startLevel(next);
  }

  private afterCrate(): void {
    this.audio.click();
    this.screen = 'clear';
  }

  private handleGaragePointer(x: number, y: number): void {
    const layout = this.garageLayout();
    if (hitButton(x, y, layout.back.x, layout.back.y, layout.back.w, layout.back.h)) {
      this.screen = this.save.starter ? 'levels' : 'title';
      this.audio.click();
      return;
    }
    if (hitButton(x, y, layout.prev.x, layout.prev.y, layout.prev.w, layout.prev.h)) {
      this.garagePage = Math.max(0, this.garagePage - 1);
      this.audio.click();
      return;
    }
    if (hitButton(x, y, layout.next.x, layout.next.y, layout.next.w, layout.next.h)) {
      this.garagePage = Math.min(Math.ceil(VEHICLE_COUNT / 4) - 1, this.garagePage + 1);
      this.audio.click();
      return;
    }
    for (const card of layout.cards) {
      if (!hitButton(x, y, card.x, card.y, card.w, card.h)) continue;
      this.shopFocus = card.id;
      if (ownsVehicle(this.save, card.id)) {
        this.save.equipped = card.id;
        writeSave(this.save);
        this.audio.click();
      } else if (card.id <= this.save.unlockedLevel && this.save.cash >= vehiclePrice(card.id)) {
        this.save.cash -= vehiclePrice(card.id);
        this.save.owned.push(card.id);
        this.save.equipped = card.id;
        writeSave(this.save);
        this.audio.upgrade();
        happytime();
      }
      return;
    }
    if (hitButton(x, y, layout.play.x, layout.play.y, layout.play.w, layout.play.h)) {
      this.save.selectedLevel = Math.min(this.save.selectedLevel, this.save.unlockedLevel);
      this.tryStartSelected();
    }
  }

  private startLevel(levelId: number): void {
    this.audio.unlock();
    this.audio.click();
    this.levelId = levelId;
    this.save.selectedLevel = levelId;
    writeSave(this.save);
    const level = LEVELS[levelId - 1];
    this.screen = 'play';
    this.input.playMode = true;
    this.playerX = 1;
    this.playerTarget = 1;
    this.lastPlayerX = 1;
    this.lean = 0;
    this.scroll = 0;
    this.timeLeft = level.duration;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 1.8;
    this.traffic = [];
    this.pickups = [];
    this.hazards = [];
    this.particles = [];
    this.popups = [];
    this.stats = emptyStats();
    this.reviveUsed = false;
    this.doubled = false;
    this.powers = emptyPowers();
    this.fever = 0;
    this.feverTime = 0;
    this.nearStreak = 0;
    this.spawnTraffic = 0.85;
    this.spawnPickup = 0.18;
    this.spawnHazard = 1.4;
    this.surgeTimer = level.surgeEvery;
    this.hintArmed = !this.save.hintDone;
    this.hintAlpha = this.hintArmed ? 1 : 0;
    this.audio.setZone(zoneForLevel(levelId));
    this.audio.startMusic(zoneForLevel(levelId));
    this.audio.setFever(false);
    gameplayStart();
  }

  private finishRun(): void {
    const level = LEVELS[this.levelId - 1];
    this.stats.cash = Math.round(this.stats.cash);
    this.stats.stars = starsForCash(level, this.stats.cash);
    this.stats.cleared = this.stats.stars > 0;
    this.save.cash += this.stats.cash;
    this.save.bestCash = Math.max(this.save.bestCash, this.stats.cash);
    this.save.runs += 1;
    if (this.stats.cleared) {
      this.save.stars[this.levelId - 1] = Math.max(this.save.stars[this.levelId - 1], this.stats.stars);
      this.save.unlockedLevel = Math.max(this.save.unlockedLevel, Math.min(LEVEL_COUNT, this.levelId + 1));
      this.celebrate = 1.6;
      this.audio.clearFanfare();
      happytime();
    }
    writeSave(this.save);
    this.input.playMode = false;
    this.audio.stopMusic();
    gameplayStop();
    if (this.stats.cleared && crateLevel(this.levelId) && !this.save.crates.includes(this.levelId)) {
      this.crateCash = crateReward(this.levelId);
      this.save.cash += this.crateCash;
      this.save.crates.push(this.levelId);
      writeSave(this.save);
      this.screen = 'crate';
      this.audio.upgrade();
      return;
    }
    this.screen = this.stats.cleared ? 'clear' : 'fail';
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
    this.invuln = 1.6;
    this.powers.shield = Math.max(this.powers.shield, 2.4);
    this.traffic = this.traffic.filter((car) => car.z < 0.7);
    this.screen = 'play';
    this.input.playMode = true;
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
    if (this.traffic.some((car) => car.lane === lane && car.z < 0.2)) return;
    const windowCars = this.traffic.filter((car) => car.z < 0.26);
    const blocked = new Set(windowCars.map((car) => car.lane));
    blocked.add(lane);
    if (blocked.size >= 3) return;
    const kinds: TrafficKind[] = this.levelId > 40 ? ['car', 'van', 'bus', 'scooter'] : ['car', 'car', 'van', 'scooter'];
    let kind = kinds[Math.floor(Math.random() * kinds.length)];
    if (kind === 'scooter' && Math.random() < 0.42) kind = 'boost';
    else if (Math.random() < 0.08) kind = 'boost';
    this.traffic.push({
      kind,
      lane,
      z: 0.02,
      hue: kind === 'boost' ? 96 : 10 + Math.random() * 300,
      nearMissed: false,
      hit: false,
      tall: kind === 'bus' || kind === 'van',
      boosted: false,
    });
  }

  private spawnSurge(): void {
    const open = Math.floor(Math.random() * 3);
    for (let lane = 0; lane < 3; lane += 1) {
      if (lane === open) continue;
      this.traffic.push({
        kind: this.levelId > 60 ? 'bus' : 'van',
        lane,
        z: 0.01 + lane * 0.03,
        hue: 20 + Math.random() * 280,
        nearMissed: false,
        hit: false,
        tall: true,
        boosted: false,
      });
    }
    this.popup('TRAFFIC SURGE!', '#ff6b6b', 18);
  }

  private trySpawnPickup(): void {
    const lane = Math.floor(Math.random() * 3);
    if (this.pickups.some((item) => item.lane === lane && item.z < 0.18)) return;
    const roll = Math.random();
    let kind: PickupKind = roll < 0.34 ? 'coin' : 'parcel';
    if (roll > 0.9) {
      const powers: PickupKind[] = ['turbo', 'magnet', 'frenzy', 'shield'];
      kind = powers[Math.floor(Math.random() * powers.length)];
    }
    this.pickups.push({ kind, lane, z: 0.03, taken: false, bob: Math.random() * 6 });
  }

  private trySpawnHazard(): void {
    if (this.levelId < 4) return;
    const lane = Math.floor(Math.random() * 3);
    if (this.hazards.some((item) => item.lane === lane && item.z < 0.2)) return;
    if (this.traffic.some((car) => car.lane === lane && car.z < 0.16)) return;
    const kinds: HazardKind[] = this.levelId > 50 ? ['cone', 'oil', 'barrier'] : ['cone', 'oil'];
    this.hazards.push({
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      lane,
      z: 0.03,
      hit: false,
    });
  }

  private resolvePickups(): void {
    const magnet = this.powers.magnet > 0 ? 0.95 : 0.48;
    for (const item of this.pickups) {
      if (item.taken) continue;
      if (Math.abs(item.z - PLAYER_Z) > 0.075) continue;
      if (Math.abs(item.lane - this.playerX) > magnet) continue;
      item.taken = true;
      this.collectPickup(item.kind);
    }
  }

  private collectPickup(kind: PickupKind): void {
    const screen = this.screenPos(this.playerX, PLAYER_Z);
    const px = screen.x;
    const py = screen.y - 20;
    if (kind === 'coin' || kind === 'parcel') {
      const mult = this.multiplier() * this.cashMult();
      const level = LEVELS[this.levelId - 1];
      if (kind === 'coin') {
        const value = Math.round((9 + this.levelId * 0.35) * level.payout * mult);
        this.stats.cash += value;
        this.stats.coins += 1;
        this.audio.coin();
        this.popup(`+$${value}`, '#ffd166', 16);
      } else {
        const value = Math.round((18 + this.levelId * 0.55) * level.payout * mult);
        this.stats.cash += value;
        this.stats.parcels += 1;
        this.bumpCombo();
        this.audio.pickup(this.combo);
        this.popup(`PARCEL +$${value}`, '#ffe8a3', 16);
      }
      this.fever = Math.min(100, this.fever + 6);
      this.burst(px, py, kind === 'coin' ? '#ffd166' : '#f4a261');
      return;
    }
    this.powers[kind] = POWER_TIME[kind];
    if (kind === 'shield') this.shieldWarnPlayed = false;
    this.audio.power();
    const labels = { turbo: 'TURBO!', magnet: 'MAGNET!', frenzy: '2X CASH!', shield: 'SHIELD!' };
    this.popup(labels[kind], '#80ffdb', 20);
    this.burst(px, py, '#80ffdb');
  }

  private resolveTraffic(): void {
    for (const car of this.traffic) {
      if (car.hit) continue;
      const dz = Math.abs(car.z - PLAYER_Z);
      const laneDelta = Math.abs(car.lane - this.playerX);
      if (dz < 0.055 && laneDelta < 0.42) {
        if (this.invuln > 0 || this.powers.shield > 0) {
          if (this.powers.shield > 0) this.popup('BLOCKED!', '#80ffdb', 16);
          continue;
        }
        car.hit = true;
        this.stats.crashes += 1;
        this.invuln = 1.15;
        this.shake = 1;
        this.combo = 0;
        this.nearStreak = 0;
        this.audio.crash();
        const hitAt = this.screenPos(this.playerX, PLAYER_Z);
        this.burst(hitAt.x, hitAt.y, '#ff6b6b');
        if (!this.reviveUsed) {
          this.screen = 'crash';
          this.input.playMode = false;
          gameplayStop();
        } else {
          this.finishRun();
        }
        continue;
      }
      if (!car.nearMissed && dz < 0.08 && laneDelta > 0.42 && laneDelta < 0.98) {
        car.nearMissed = true;
        this.registerNearMiss();
      }
      if (car.kind === 'boost' && !car.boosted && !car.hit) {
        const passingClose = dz < 0.11 && laneDelta > 0.38 && laneDelta < 1.08;
        const overtaking = car.z > PLAYER_Z + 0.01 && car.z < PLAYER_Z + 0.16 && laneDelta < 1.08;
        if (passingClose || overtaking) this.grantRiderBoost(car);
      }
    }
  }

  private grantRiderBoost(car: Traffic): void {
    car.boosted = true;
    this.powers.turbo = Math.max(this.powers.turbo, 2.6);
    this.audio.boost();
    this.popup('BOOST!', '#b6ff3b', 24);
    const at = this.screenPos(this.playerX, PLAYER_Z);
    this.burst(at.x, at.y - 12, '#b6ff3b');
    this.fever = Math.min(100, this.fever + 10);
    if (this.fever >= 100 && this.feverTime <= 0) this.startFever();
  }

  private registerNearMiss(): void {
    this.stats.nearMisses += 1;
    this.nearStreak += 1;
    this.nearTimer = 1.8;
    this.stats.bestStreak = Math.max(this.stats.bestStreak, this.nearStreak);
    const streakMul = 1 + Math.min(6, this.nearStreak - 1) * 0.35;
    const bonus = Math.round(10 * LEVELS[this.levelId - 1].payout * this.multiplier() * this.cashMult() * streakMul);
    this.stats.cash += bonus;
    this.audio.nearMiss(this.nearStreak);
    this.popup(`CLOSE CALL! +$${bonus}`, '#80ffdb', 20);
    const nearAt = this.screenPos(this.playerX, PLAYER_Z);
    this.burst(nearAt.x, nearAt.y - 10, '#fff3bf');
    this.fever = Math.min(100, this.fever + 14 + this.nearStreak * 2);
    this.bumpCombo();
    if (this.nearStreak >= 3 && this.nearStreak % 3 === 0) {
      const burstPay = Math.round(28 * LEVELS[this.levelId - 1].payout * this.cashMult());
      this.stats.cash += burstPay;
      this.powers.turbo = Math.max(this.powers.turbo, 1.6);
      this.popup(`STREAK BURST +$${burstPay}`, '#ffd166', 20);
      this.fever = Math.min(100, this.fever + 18);
    }
    if (this.fever >= 100 && this.feverTime <= 0) this.startFever();
  }

  private startFever(): void {
    this.feverTime = 6.2;
    this.audio.setFever(true);
    this.popup('RUSH FEVER!', '#ffd166', 24);
    happytime();
  }

  private resolveHazards(): void {
    for (const hazard of this.hazards) {
      if (hazard.hit) continue;
      if (Math.abs(hazard.z - PLAYER_Z) > 0.05) continue;
      if (Math.abs(hazard.lane - this.playerX) > 0.4) continue;
      hazard.hit = true;
      if (this.powers.shield > 0 || this.invuln > 0) continue;
      if (hazard.kind === 'oil') {
        this.slip = 0.7;
        this.popup('SLICK!', '#90e0ef', 16);
      } else {
        this.shake = 0.7;
        this.combo = 0;
        this.audio.crash();
        this.popup('HAZARD!', '#ff6b6b', 16);
        this.stats.cash = Math.max(0, this.stats.cash - 8);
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

  private cashMult(): number {
    const ride = vehicleById(this.save.equipped, this.save.starter);
    return ride.cashMult * (this.powers.frenzy > 0 ? 2 : 1);
  }

  private popup(text: string, color: string, size: number): void {
    const at = this.screenPos(this.playerX, PLAYER_Z);
    this.popups.push({
      x: at.x,
      y: at.y - 78,
      text,
      life: 0.95,
      maxLife: 0.95,
      color,
      size,
    });
  }

  private burst(x: number, y: number, color: string): void {
    for (let i = 0; i < 12; i += 1) {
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

  private emitTrail(): void {
    // 3D exhaust / Fever trails are drawn by the world renderer.
  }

  private screenPos(lane: number, z: number): { x: number; y: number } {
    if (this.renderer) return this.renderer.projectLane(lane, z);
    return { x: this.view.w * 0.5, y: this.view.h * 0.72 };
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.view.w, this.view.h);
    const zone = this.screen === 'play' || this.screen === 'crash' ? zoneForLevel(this.levelId) : zoneForLevel(this.save.selectedLevel || 1);
    const ride = vehicleById(this.save.equipped, this.save.starter);
    if (this.renderer) {
      this.renderer.render({
        screen: this.screen,
        zone,
        scroll: this.scroll,
        time: this.time,
        fever: this.feverTime > 0,
        turbo: this.powers.turbo > 0,
        playerX: this.playerX,
        lean: this.lean,
        shield: this.powers.shield,
        shieldWarn: this.powers.shield > 0 && this.powers.shield <= SHIELD_WARN,
        invuln: this.invuln,
        ride,
        traffic: this.traffic,
        pickups: this.pickups,
        hazards: this.hazards,
        shake: this.shake,
        showcase: this.screen === 'title' ? 'title' : this.screen === 'starter' ? 'starter' : this.screen === 'garage' ? 'garage' : null,
        garageRide: this.screen === 'garage' ? vehicleById(this.shopFocus, this.save.starter) : null,
      });
    } else {
      ctx.fillStyle = zone.skyTop;
      ctx.fillRect(0, 0, this.view.w, this.view.h);
      ctx.fillStyle = '#fff8e7';
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px Trebuchet MS, sans-serif';
      ctx.fillText('WebGL is required to play Street Rush Tycoon 3D.', this.view.w * 0.5, this.view.h * 0.48);
    }

    const shakeX = this.shake ? (Math.random() - 0.5) * 10 * this.shake : 0;
    const shakeY = this.shake ? (Math.random() - 0.5) * 8 * this.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawFx();
    ctx.restore();
    this.drawHud();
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
    for (const popup of this.popups) {
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.fillStyle = popup.color;
      ctx.font = `bold ${popup.size}px Trebuchet MS, sans-serif`;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawHud(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    drawButton(ctx, w - 58, 14, 44, 36, this.save.muted ? '🔇' : '🔊', '#ffe8a3');

    if (this.screen === 'title') this.drawTitle();
    else if (this.screen === 'starter') this.drawStarter();
    else if (this.screen === 'levels') this.drawLevels();
    else if (this.screen === 'play' || this.screen === 'crash') this.drawPlayHud();
    else if (this.screen === 'clear' || this.screen === 'fail') this.drawEnd();
    else if (this.screen === 'crate') this.drawCrate();
    else if (this.screen === 'garage') this.drawGarage();

    if (this.screen === 'crash') {
      this.overlay();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 32px Trebuchet MS, sans-serif';
      ctx.fillText('WIPEOUT', w * 0.5, h * 0.4);
      drawButton(ctx, w * 0.5 - 120, h * 0.52, 240, 56, 'REVIVE', '#80ffdb', !this.reviveUsed);
      drawButton(ctx, w * 0.5 - 120, h * 0.52 + 70, 240, 50, 'END RUN', '#ffd166');
    }

    if (this.adBusy) {
      this.overlay();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Trebuchet MS, sans-serif';
      ctx.fillText('Reward break…', w * 0.5, h * 0.5);
    }

    if (new URLSearchParams(location.search).has('debug')) {
      ctx.fillStyle = '#fff';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`FPS ${this.fps.toFixed(0)}  ${this.screen}`, 12, h - 12);
    }
  }

  private drawTitle(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    const compact = h < 520;
    const titleSize = Math.min(compact ? 38 : 52, w * 0.09);
    const titleY = compact ? h * 0.11 : h * 0.14;
    const playY = compact ? h * 0.56 : h * 0.6;
    ctx.fillStyle = 'rgba(8, 42, 58, 0.22)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = `bold ${titleSize}px Trebuchet MS, sans-serif`;
    ctx.fillText('STREET RUSH', w * 0.5, titleY);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('TYCOON', w * 0.5, titleY + titleSize * 0.95);
    ctx.fillStyle = '#e9f7f4';
    ctx.font = `${compact ? 14 : 16}px Trebuchet MS, sans-serif`;
    ctx.fillText('200-level 3D island courier rush', w * 0.5, titleY + titleSize * 1.7);
    drawButton(ctx, w * 0.5 - 120, playY, 240, 58, this.save.starter ? 'PLAY' : 'START', '#ffd166');
    drawButton(ctx, w * 0.5 - 120, playY + 70, 240, 48, 'LEVELS', '#80ffdb');
    drawButton(ctx, w * 0.5 - 120, playY + 128, 240, 48, 'GARAGE', '#ffe8a3');
    ctx.fillStyle = '#fff';
    ctx.font = '14px Trebuchet MS, sans-serif';
    ctx.fillText(`Bank $${this.save.cash}   Best $${this.save.bestCash}   Lv ${this.save.unlockedLevel}`, w * 0.5, h * 0.94);
  }

  private drawStarter(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    ctx.fillStyle = 'rgba(8, 36, 52, 0.34)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px Trebuchet MS, sans-serif';
    ctx.fillText('CHOOSE YOUR STARTER', w * 0.5, h * 0.16);
    ctx.font = '15px Trebuchet MS, sans-serif';
    ctx.fillText('Free ride for Level 1', w * 0.5, h * 0.22);
    ctx.fillStyle = '#ffe8a3';
    ctx.font = 'bold 14px Trebuchet MS, sans-serif';
    ctx.fillText('SCOOTER', w * 0.28, h * 0.5);
    ctx.fillText('STARTER CAR', w * 0.72, h * 0.5);
    drawButton(ctx, w * 0.5 - 150, h * 0.62, 140, 52, 'SCOOTER', '#ffd166');
    drawButton(ctx, w * 0.5 + 10, h * 0.62, 140, 52, 'STARTER CAR', '#80ffdb');
  }

  private drawLevels(): void {
    const ctx = this.ctx;
    const { w } = this.view;
    this.overlay();
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText('LEVEL SELECT', w * 0.5, 42);
    const layout = this.levelLayout();
    ctx.font = '14px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#caf0f8';
    ctx.fillText(`${zoneForLevel(this.levelPage * 10 + 1).name}   ${this.levelPage + 1}/${Math.ceil(LEVEL_COUNT / 10)}`, w * 0.5, 64);
    for (const cell of layout.cells) {
      const locked = cell.id > this.save.unlockedLevel;
      const gated = !locked && !ownsVehicle(this.save, cell.id);
      const selected = this.save.selectedLevel === cell.id;
      ctx.fillStyle = locked ? '#31404c' : selected ? '#ffd166' : gated ? '#f4a261' : '#caf0f8';
      roundRect(ctx, cell.x, cell.y, cell.w, cell.h, Math.min(10, cell.w * 0.22));
      ctx.fill();
      ctx.strokeStyle = selected ? '#fff8e7' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      roundRect(ctx, cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2, Math.min(9, cell.w * 0.2));
      ctx.stroke();
      ctx.fillStyle = locked ? '#f4f1de' : '#102027';
      ctx.font = `bold ${Math.max(10, cell.h * 0.38)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(locked ? '🔒' : String(cell.id), cell.x + cell.w / 2, cell.y + cell.h / 2 - 4);
      if (!locked) {
        const stars = this.save.stars[cell.id - 1];
        ctx.font = `${Math.max(8, cell.h * 0.22)}px Trebuchet MS, sans-serif`;
        ctx.fillText(stars ? '★'.repeat(stars) : '·', cell.x + cell.w / 2, cell.y + cell.h * 0.78);
      }
    }
    const level = LEVELS[this.save.selectedLevel - 1];
    ctx.fillStyle = '#fff';
    ctx.font = '14px Trebuchet MS, sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${level.name}  Goal $${level.goalCash}  ${zoneForLevel(level.id).name}`, w * 0.5, w < 520 ? layout.back.y - 10 : layout.play.y - 12);
    const canPlay = canEnterLevel(this.save, this.save.selectedLevel);
    drawButton(ctx, layout.play.x, layout.play.y, layout.play.w, layout.play.h, canPlay ? 'START LEVEL' : 'BUY RIDE', canPlay ? '#ffd166' : '#f4a261');
    drawButton(ctx, layout.back.x, layout.back.y, layout.back.w, layout.back.h, 'BACK', '#ffe8a3');
    drawButton(ctx, layout.prev.x, layout.prev.y, layout.prev.w, layout.prev.h, 'PREV', '#caf0f8', this.levelPage > 0);
    drawButton(ctx, layout.next.x, layout.next.y, layout.next.w, layout.next.h, 'NEXT', '#caf0f8', this.levelPage < Math.ceil(LEVEL_COUNT / 10) - 1);
  }

  private drawPlayHud(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    const level = LEVELS[this.levelId - 1];
    drawPanel(ctx, 10, 10, 196, 98, 'rgba(10, 42, 58, 0.78)', 20);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px Trebuchet MS, sans-serif';
    ctx.fillText(`LV ${this.levelId}   TIME ${Math.ceil(Math.max(0, this.timeLeft))}`, 24, 36);
    ctx.fillText(`$${Math.round(this.stats.cash)} / $${level.goalCash}`, 24, 56);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`COMBO x${this.multiplier()}   STREAK ${this.nearStreak}`, 24, 76);
    drawBar(ctx, 24, 86, 164, 12, this.stats.cash / level.goalCash, '#80ffdb');
    const feverX = w < 560 ? 12 : w * 0.5 - 70;
    const feverY = w < 560 ? 110 : 16;
    drawBar(ctx, feverX, feverY, w < 560 ? 188 : 140, 12, this.fever / 100, this.feverTime > 0 ? '#ffd166' : '#f4a261');
    ctx.fillStyle = '#fff';
    ctx.textAlign = w < 560 ? 'left' : 'center';
    ctx.font = 'bold 11px Trebuchet MS, sans-serif';
    ctx.fillText(this.feverTime > 0 ? `FEVER ${this.feverTime.toFixed(1)}s` : 'FEVER', w < 560 ? 16 : w * 0.5, feverY + 26);

    this.drawPowerHud();

    if (this.hintAlpha > 0.02) {
      ctx.globalAlpha = this.hintAlpha;
      drawPanel(ctx, w * 0.1, h * 0.5, w * 0.8, 54, 'rgba(10,42,58,0.78)', 18);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      const hint = window.matchMedia('(pointer: coarse)').matches
        ? 'Swipe once per lane, or tap left / right'
        : 'Arrows / A D, or tap left / right';
      ctx.fillText(hint, w * 0.5, h * 0.5 + 32);
      ctx.globalAlpha = 1;
    }
  }

  private drawPowerHud(): void {
    const ctx = this.ctx;
    const items: { key: keyof PowerState; label: string; max: number; color: string }[] = [
      { key: 'turbo', label: 'TURBO', max: POWER_TIME.turbo, color: '#ff6b35' },
      { key: 'magnet', label: 'MAGNET', max: POWER_TIME.magnet, color: '#4cc9f0' },
      { key: 'frenzy', label: '2X CASH', max: POWER_TIME.frenzy, color: '#ffd166' },
      { key: 'shield', label: 'SHIELD', max: POWER_TIME.shield, color: '#80ffdb' },
    ];
    let y = this.view.w < 560 ? 148 : 112;
    for (const item of items) {
      const left = this.powers[item.key];
      if (left <= 0) continue;
      const warn = item.key === 'shield' && left <= SHIELD_WARN;
      const pulse = warn ? 0.55 + Math.sin(this.time * 14) * 0.45 : 1;
      ctx.globalAlpha = pulse;
      drawPanel(ctx, 10, y, 176, 30, 'rgba(10,42,58,0.78)', 14);
      ctx.fillStyle = warn ? '#ff6b6b' : '#fff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px Trebuchet MS, sans-serif';
      ctx.fillText(`${item.label} ${left.toFixed(1)}s`, 20, y + 13);
      drawBar(ctx, 20, y + 17, 154, 8, left / item.max, warn ? '#ff6b6b' : item.color);
      ctx.globalAlpha = 1;
      y += 32;
    }
  }

  private drawEnd(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    this.overlay();
    const cleared = this.screen === 'clear';
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.fillText(cleared ? 'LEVEL CLEAR' : 'GOAL MISSED', w * 0.5, h * 0.18);
    if (cleared) {
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 28px Trebuchet MS, sans-serif';
      ctx.fillText('★'.repeat(this.stats.stars) + '☆'.repeat(3 - this.stats.stars), w * 0.5, h * 0.26);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '18px Trebuchet MS, sans-serif';
    ctx.fillText(`Cash $${this.stats.cash}`, w * 0.5, h * 0.34);
    ctx.fillText(`Parcels ${this.stats.parcels}   Near misses ${this.stats.nearMisses}`, w * 0.5, h * 0.4);
    ctx.fillText(`Best streak ${this.stats.bestStreak}   Bank $${this.save.cash}`, w * 0.5, h * 0.46);
    if (!this.doubled) drawButton(ctx, w * 0.5 - 130, h * 0.62, 260, 48, '2X RUN CASH', '#80ffdb');
    if (cleared) drawButton(ctx, w * 0.5 - 130, h * 0.62 + 58, 260, 48, 'NEXT LEVEL', '#ffd166');
    drawButton(ctx, w * 0.5 - 130, h * 0.62 + (cleared ? 116 : 58), 260, 46, 'LEVELS', '#ffe8a3');
    drawButton(ctx, w * 0.5 - 130, h * 0.62 + (cleared ? 170 : 112), 260, 46, 'RETRY', '#caf0f8');
  }

  private drawCrate(): void {
    const ctx = this.ctx;
    const { w, h } = this.view;
    this.overlay();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Trebuchet MS, sans-serif';
    ctx.fillText('MILESTONE CRATE', w * 0.5, h * 0.32);
    ctx.fillStyle = '#fff';
    ctx.font = '20px Trebuchet MS, sans-serif';
    ctx.fillText(`Level ${this.levelId} bonus +$${this.crateCash}`, w * 0.5, h * 0.42);
    ctx.fillText(`Bank $${this.save.cash}`, w * 0.5, h * 0.48);
    drawButton(ctx, w * 0.5 - 120, h * 0.62, 240, 52, 'COLLECT', '#80ffdb');
  }

  private overlay(): void {
    this.ctx.fillStyle = 'rgba(6, 22, 30, 0.82)';
    this.ctx.fillRect(0, 0, this.view.w, this.view.h);
  }

  private levelLayout() {
    const { w, h } = this.view;
    const cols = w > 520 ? 5 : 5;
    const rows = 2;
    const pad = 12;
    const top = 78;
    const bottom = w < 520 ? 168 : 128;
    const gridH = h - top - bottom;
    const cellW = (w - pad * 2) / cols;
    const cellH = Math.min(92, gridH / rows);
    const cells = [];
    const start = this.levelPage * 10;
    for (let i = 0; i < 10; i += 1) {
      const id = start + i + 1;
      if (id > LEVEL_COUNT) break;
      const c = i % cols;
      const r = Math.floor(i / cols);
      cells.push({
        id,
        x: pad + c * cellW + 3,
        y: top + r * cellH + 4,
        w: cellW - 6,
        h: cellH - 8,
      });
    }
    const compact = w < 520;
    return {
      cells,
      play: { x: compact ? 12 : w - 232, y: h - 58, w: compact ? w - 24 : 220, h: 44 },
      back: { x: 12, y: compact ? h - 108 : h - 58, w: 80, h: 40 },
      prev: { x: 100, y: compact ? h - 108 : h - 58, w: 72, h: 40 },
      next: { x: 180, y: compact ? h - 108 : h - 58, w: 72, h: 40 },
    };
  }

  private garageLayout() {
    const { w, h } = this.view;
    const cards = [];
    const start = this.garagePage * 4 + 1;
    for (let i = 0; i < 4; i += 1) {
      const id = start + i;
      if (id > VEHICLE_COUNT) break;
      cards.push({
        id,
        x: w * 0.5 - Math.min(170, w * 0.42),
        y: 96 + i * 78,
        w: Math.min(340, w * 0.84),
        h: 70,
      });
    }
    return {
      cards,
      prev: { x: 16, y: h - 58, w: 70, h: 42 },
      next: { x: 94, y: h - 58, w: 70, h: 42 },
      play: { x: w - 150, y: h - 58, w: 134, h: 42 },
      back: { x: 12, y: 12, w: 80, h: 32 },
    };
  }

  private drawGarage(): void {
    const ctx = this.ctx;
    const { w } = this.view;
    ctx.fillStyle = 'rgba(8, 36, 52, 0.48)';
    ctx.fillRect(0, 0, w, this.view.h);
    ctx.fillStyle = '#fff8e7';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText('GARAGE & RIDES', w * 0.5, w < 520 ? 64 : 36);
    ctx.font = '14px Trebuchet MS, sans-serif';
    ctx.fillText(`Bank $${this.save.cash}   Unlocked Lv ${this.save.unlockedLevel}`, w * 0.5, 78);
    const layout = this.garageLayout();
    for (const card of layout.cards) {
      const ride = vehicleById(card.id, this.save.starter);
      const owned = ownsVehicle(this.save, card.id);
      const unlocked = card.id <= this.save.unlockedLevel;
      const equipped = this.save.equipped === card.id;
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      roundRect(ctx, card.x + 2, card.y + 3, card.w, card.h, 18);
      ctx.fill();
      ctx.fillStyle = equipped ? '#ffd166' : owned ? '#caf0f8' : unlocked ? '#ffe8a3' : '#3d4c59';
      roundRect(ctx, card.x, card.y, card.w, card.h, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      roundRect(ctx, card.x + 1, card.y + 1, card.w - 2, card.h - 2, 16);
      ctx.stroke();
      drawRide(ctx, card.x + 42, card.y + 42, 0.72, ride, 0, false, this.time, false);
      ctx.fillStyle = unlocked || owned ? '#102027' : '#f4f1de';
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px Trebuchet MS, sans-serif';
      ctx.fillText(`${ride.name}`, card.x + 78, card.y + 26);
      ctx.font = '13px Trebuchet MS, sans-serif';
      const status = owned ? (equipped ? 'EQUIPPED' : 'TAP TO EQUIP') : unlocked ? `BUY $${ride.price}` : `Clear Lv ${card.id - 1}`;
      ctx.fillText(`${status}   SPD ${ride.speed.toFixed(2)}  CASH x${ride.cashMult.toFixed(2)}`, card.x + 78, card.y + 48);
    }
    drawButton(ctx, layout.prev.x, layout.prev.y, layout.prev.w, layout.prev.h, 'PREV', '#caf0f8', this.garagePage > 0);
    drawButton(ctx, layout.next.x, layout.next.y, layout.next.w, layout.next.h, 'NEXT', '#caf0f8', this.garagePage < Math.ceil(VEHICLE_COUNT / 4) - 1);
    drawButton(ctx, layout.play.x, layout.play.y, layout.play.w, layout.play.h, 'DRIVE', '#ffd166');
    drawButton(ctx, layout.back.x, layout.back.y, layout.back.w, layout.back.h, 'BACK', '#ffe8a3');
  }

  private exposeDebug(): void {
    if (!new URLSearchParams(location.search).has('debug')) return;
    const api = {
      state: () => ({
        screen: this.screen,
        cash: this.save.cash,
        level: this.levelId,
        shield: this.powers.shield,
        turbo: this.powers.turbo,
        nearStreak: this.nearStreak,
        fps: this.fps,
        playerX: this.playerX,
        playerTarget: this.playerTarget,
        webgl: Boolean(this.renderer),
        save: this.save,
      }),
      giveCash: (n: number) => {
        this.save.cash += n;
        writeSave(this.save);
      },
      chooseStarter: (kind: StarterKind) => this.chooseStarter(kind),
      startLevel: (id: number) => {
        const levelId = Math.max(1, Math.min(LEVEL_COUNT, Math.floor(id)));
        if (!this.save.starter) this.chooseStarter('scooter');
        if (!this.save.owned.includes(levelId)) this.save.owned.push(levelId);
        this.save.unlockedLevel = Math.max(this.save.unlockedLevel, levelId);
        this.startLevel(levelId);
      },
      spawnBoostRider: (lane = 0) => {
        this.traffic.push({
          kind: 'boost',
          lane: Math.max(0, Math.min(2, Math.floor(lane))),
          z: 0.58,
          hue: 96,
          nearMissed: false,
          hit: false,
          tall: false,
          boosted: false,
        });
      },
      renderMusicSample: async () => {
        this.audio.setZone(zoneForLevel(this.levelId || 1));
        const blob = await this.audio.renderSample(8);
        return URL.createObjectURL(blob);
      },
      giveShield: () => {
        this.powers.shield = POWER_TIME.shield;
        this.shieldWarnPlayed = false;
        this.invuln = Math.max(this.invuln, 0.4);
      },
      god: (on: boolean) => {
        this.invuln = on ? 999 : 0;
      },
      forceNearMiss: () => this.registerNearMiss(),
      forceClear: () => {
        this.stats.cash = LEVELS[this.levelId - 1].star3;
        this.finishRun();
      },
      openLevels: () => this.openLevels(),
      openGarage: () => this.openGarage(),
      openStarter: () => {
        this.screen = 'starter';
      },
    };
    (window as unknown as { __srt: typeof api }).__srt = api;
  }
}

function emptyStats(): RunStats {
  return {
    cash: 0,
    parcels: 0,
    coins: 0,
    nearMisses: 0,
    bestStreak: 0,
    crashes: 0,
    doubled: false,
    revived: false,
    stars: 0,
    cleared: false,
  };
}

function emptyPowers(): PowerState {
  return { turbo: 0, magnet: 0, frenzy: 0, shield: 0 };
}

export function bootGame(canvas: HTMLCanvasElement, hud: HTMLCanvasElement): StreetRushGame {
  return new StreetRushGame(canvas, hud);
}
