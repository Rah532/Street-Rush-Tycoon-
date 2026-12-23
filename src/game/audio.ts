import type { ZoneDef, ZoneId } from './types';

interface Groove {
  kick: number[];
  snare: number[];
  clap: number[];
  hat: number[];
  openHat: number[];
  bass: Array<number | null>;
  lead: Array<number | null>;
  bassWave: OscillatorType;
  leadWave: OscillatorType;
}

const GROOVES: Record<ZoneId, Groove> = {
  portside: groove(
    [0, 8, 16, 24],
    [8, 24],
    [8, 24],
    [0, 4, 8, 12, 16, 20, 24, 28],
    [14, 30],
    [0, null, 0, 4, 7, null, 4, 0, 0, null, 7, 4, 9, null, 7, 4, 0, null, 0, 4, 7, null, 4, 2, 0, null, 7, 4, 9, 7, 4, 0],
    [null, null, 4, null, 7, null, 9, null, null, 7, null, 4, null, null, 2, null, null, null, 4, null, 7, 9, null, 7, null, 4, null, 2, 0, null, null, null],
    'triangle',
    'sine',
  ),
  palm: groove(
    [0, 6, 8, 16, 22, 24],
    [8, 24],
    [8, 24],
    [2, 6, 10, 14, 18, 22, 26, 30],
    [4, 20],
    [0, null, 7, null, 4, 0, null, 9, 0, null, 7, 4, null, 2, 4, null, 0, null, 7, null, 4, 0, null, 9, 7, null, 4, 2, 0, null, 4, 7],
    [4, null, null, 7, null, 9, null, null, 7, null, 4, null, 2, null, 0, null, 4, null, 7, null, 9, null, 11, null, 9, null, 7, 4, null, 2, null, 0],
    'sawtooth',
    'triangle',
  ),
  sunset: groove(
    [0, 10, 16, 26],
    [8, 24],
    [8, 24],
    [0, 4, 8, 12, 16, 20, 24, 28],
    [6, 22],
    [0, null, null, 3, 7, null, 5, null, 0, null, 3, null, 7, null, 8, 7, 0, null, null, 3, 7, null, 5, 3, 0, null, 7, null, 8, 7, 5, 3],
    [null, 7, null, null, 5, null, 3, null, null, 2, null, 0, null, null, 3, null, null, 7, null, 8, null, 7, null, 5, 3, null, 2, null, 0, null, null, null],
    'triangle',
    'sine',
  ),
  coral: groove(
    [0, 8, 12, 16, 24, 28],
    [8, 24],
    [8, 24],
    [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
    [15, 31],
    [0, 0, null, 7, 5, null, 4, null, 0, 0, null, 9, 7, null, 5, 4, 0, 0, null, 7, 5, null, 4, 2, 0, null, 7, 5, 4, 2, 0, null],
    [null, null, 7, null, null, 9, null, 11, null, 9, null, 7, null, 4, null, null, null, null, 7, 9, null, 11, null, 9, 7, null, 4, null, 2, null, 0, null],
    'sawtooth',
    'square',
  ),
  neon: groove(
    [0, 4, 8, 12, 16, 20, 24, 28],
    [8, 24],
    [4, 12, 20, 28],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
    [7, 15, 23, 31],
    [0, null, 0, 3, null, 7, 0, null, 8, null, 7, 3, 0, null, 5, 3, 0, null, 0, 3, null, 7, 0, null, 10, 8, 7, 5, 3, null, 2, 0],
    [7, null, 8, 7, null, 5, 3, null, 7, null, 10, null, 8, 7, null, 5, 7, null, 8, 7, 10, null, 12, null, 10, 8, 7, null, 5, 3, null, 0],
    'sawtooth',
    'square',
  ),
  uptown: groove(
    [0, 7, 8, 16, 23, 24],
    [8, 24],
    [8, 24],
    [2, 4, 6, 10, 12, 14, 18, 20, 22, 26, 28, 30],
    [15, 31],
    [0, null, 3, null, 5, 7, null, 5, 0, null, 3, 5, null, 7, null, 8, 0, null, 3, null, 5, 7, null, 10, 8, null, 7, 5, 3, null, 2, 0],
    [null, 5, null, 7, null, 8, 7, null, 5, null, 3, null, 0, null, 3, null, null, 5, 7, null, 8, null, 10, null, 8, 7, null, 5, null, 3, 0, null],
    'triangle',
    'triangle',
  ),
  rain: groove(
    [0, 16, 22],
    [8, 24],
    [24],
    [4, 12, 20, 28],
    [14, 30],
    [0, null, null, null, 3, null, null, 7, null, null, 5, null, 3, null, null, null, 0, null, null, null, 3, null, 5, null, 7, null, null, 5, 3, null, 0, null],
    [null, null, 7, null, null, null, 5, null, null, 3, null, null, 2, null, null, 0, null, null, 7, null, 8, null, null, 7, null, 5, null, 3, null, null, 0, null],
    'sine',
    'sine',
  ),
  midnight: groove(
    [0, 6, 8, 14, 16, 22, 24, 30],
    [8, 24],
    [8, 24],
    [0, 3, 4, 7, 8, 11, 12, 15, 16, 19, 20, 23, 24, 27, 28, 31],
    [10, 26],
    [0, null, 0, null, 3, null, 7, null, 0, null, 8, 7, null, 5, 3, null, 0, null, 0, null, 3, 5, null, 7, 8, null, 7, null, 5, 3, null, 0],
    [null, 7, null, 8, null, 7, null, 5, 3, null, 5, null, 7, null, 8, null, null, 10, null, 8, 7, null, 5, null, 3, null, 2, null, 0, null, 3, null],
    'sawtooth',
    'square',
  ),
  skyline: groove(
    [0, 4, 8, 12, 16, 20, 24, 28],
    [8, 24],
    [8, 24],
    [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
    [6, 14, 22, 30],
    [0, null, 4, 7, null, 9, 7, 4, 0, null, 4, 7, 9, null, 11, 9, 0, null, 4, 7, null, 9, 7, 4, 2, 4, 7, 9, 11, 9, 7, 4],
    [4, null, 7, null, 9, 11, null, 9, 7, null, 4, null, 2, null, 0, null, 4, 7, null, 9, null, 11, 12, null, 11, 9, 7, null, 4, null, 2, 0],
    'sawtooth',
    'triangle',
  ),
  crown: groove(
    [0, 3, 8, 11, 16, 19, 24, 27],
    [8, 24],
    [4, 12, 20, 28],
    [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
    [7, 15, 23, 31],
    [0, 0, null, 3, 7, null, 8, 7, 0, 0, null, 5, 3, null, 2, 0, 0, 0, null, 3, 7, 8, null, 10, 8, 7, null, 5, 3, 2, 0, null],
    [7, 8, null, 10, 8, 7, null, 5, 7, null, 8, 10, null, 12, 10, 8, 7, 8, null, 10, 12, null, 11, 10, 8, 7, null, 5, 3, null, 2, 0],
    'sawtooth',
    'square',
  ),
  tide: groove(
    [0, 8, 16, 20, 24],
    [8, 24],
    [8, 24],
    [0, 4, 8, 12, 16, 20, 24, 28],
    [6, 22],
    [0, null, 4, null, 7, 5, null, 4, 0, null, 7, null, 9, null, 7, 5, 0, null, 4, 7, null, 5, 4, null, 2, null, 4, 5, 7, null, 4, 0],
    [null, 4, null, 7, null, 9, 7, null, 5, null, 4, null, 2, null, 0, null, null, 4, 5, null, 7, null, 9, null, 7, 5, null, 4, null, 2, 0, null],
    'triangle',
    'sine',
  ),
  lagoon: groove(
    [0, 6, 8, 16, 22, 24],
    [8, 24],
    [8, 24],
    [2, 6, 10, 14, 18, 22, 26, 30],
    [4, 12, 20, 28],
    [0, null, 7, 4, null, 0, null, 9, 7, null, 4, null, 2, 4, null, 0, 0, null, 7, 4, null, 9, null, 7, 4, null, 2, 0, null, 4, 7, null],
    [7, null, null, 9, null, 11, null, 9, 7, null, 4, null, 7, null, 9, null, 7, 9, null, 11, null, 12, null, 11, 9, null, 7, 4, null, 2, null, 0],
    'sawtooth',
    'triangle',
  ),
  ember: groove(
    [0, 10, 16, 26],
    [8, 24],
    [8, 24],
    [0, 4, 8, 12, 16, 20, 24, 28],
    [14, 30],
    [0, null, null, 3, 5, null, 7, null, 0, null, 3, 5, null, 7, 8, null, 0, null, 3, null, 5, 7, null, 8, 7, null, 5, 3, null, 2, 0, null],
    [null, 7, null, 8, null, 7, 5, null, 3, null, 5, null, 7, null, null, 3, null, 7, 8, null, 10, null, 8, 7, 5, null, 3, null, 2, null, 0, null],
    'triangle',
    'sine',
  ),
  jade: groove(
    [0, 8, 12, 16, 24, 28],
    [8, 24],
    [8, 24],
    [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
    [15, 31],
    [0, 0, null, 5, 7, null, 4, 2, 0, null, 7, null, 9, 7, null, 5, 0, 0, null, 5, 7, 9, null, 7, 5, null, 4, 2, 0, null, 2, 4],
    [null, null, 5, null, 7, null, 9, null, 7, 5, null, 4, null, 2, null, 0, null, 5, null, 7, 9, null, 11, null, 9, null, 7, 5, null, 4, 2, null],
    'sawtooth',
    'triangle',
  ),
  pulse: groove(
    [0, 4, 8, 12, 16, 20, 24, 28],
    [8, 24],
    [4, 12, 20, 28],
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
    [3, 7, 11, 15, 19, 23, 27, 31],
    [0, null, 0, 3, 7, null, 0, 8, null, 7, 3, null, 0, 5, null, 3, 0, null, 0, 3, 7, 8, null, 10, 8, null, 7, 5, 3, null, 2, 0],
    [8, null, 7, null, 10, 8, null, 7, 5, null, 7, 8, null, 10, null, 12, 8, 10, null, 12, null, 10, 8, 7, null, 5, 7, null, 3, null, 0, null],
    'sawtooth',
    'square',
  ),
  storm: groove(
    [0, 7, 8, 16, 23, 24],
    [8, 24],
    [8, 24],
    [2, 6, 10, 14, 18, 22, 26, 30],
    [12, 28],
    [0, null, 3, null, 5, null, 7, 5, 0, null, 8, null, 7, 5, null, 3, 0, null, 3, 5, null, 7, null, 8, 7, null, 5, 3, 0, null, 3, null],
    [null, 5, 7, null, 8, null, 7, 5, null, 3, null, 0, null, 3, 5, null, null, 7, null, 8, 10, null, 8, null, 7, 5, null, 3, null, 2, 0, null],
    'triangle',
    'sine',
  ),
  fog: groove(
    [0, 16],
    [8, 24],
    [24],
    [4, 12, 20, 28],
    [14, 30],
    [0, null, null, 3, null, null, 7, null, null, 5, null, null, 3, null, 2, null, 0, null, null, 3, null, 5, null, null, 7, null, 5, null, 3, null, 0, null],
    [null, null, null, 7, null, null, 5, null, null, null, 3, null, null, 2, null, null, null, 7, null, null, 8, null, null, 7, null, 5, null, 3, null, null, 0, null],
    'sine',
    'sine',
  ),
  eclipse: groove(
    [0, 6, 8, 14, 16, 22, 24, 30],
    [8, 24],
    [8, 24],
    [0, 3, 4, 7, 8, 11, 12, 15, 16, 19, 20, 23, 24, 27, 28, 31],
    [11, 27],
    [0, null, 0, 3, null, 7, null, 8, 0, null, 7, null, 5, 3, null, 2, 0, null, 0, 3, 5, null, 7, null, 8, 7, null, 5, 3, null, 0, null],
    [null, 7, 8, null, 10, null, 8, 7, null, 5, null, 7, 8, null, 10, null, 12, null, 10, 8, null, 7, null, 5, 7, null, 3, null, 2, 0, null, 3],
    'sawtooth',
    'square',
  ),
  aurora: groove(
    [0, 4, 8, 12, 16, 20, 24, 28],
    [8, 24],
    [8, 24],
    [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
    [6, 14, 22, 30],
    [0, 4, null, 7, 9, null, 11, 9, 7, null, 4, 0, null, 4, 7, null, 0, 4, 7, null, 9, 11, null, 12, 11, 9, null, 7, 4, null, 2, 0],
    [4, 7, null, 9, 11, null, 12, null, 11, 9, 7, null, 4, null, 2, 0, 4, null, 7, 9, null, 11, 12, 14, null, 12, 11, 9, 7, null, 4, null],
    'sawtooth',
    'triangle',
  ),
  apex: groove(
    [0, 3, 8, 11, 16, 19, 24, 27],
    [8, 24],
    [4, 12, 20, 28],
    [0, 1, 2, 4, 6, 8, 10, 12, 14, 16, 17, 18, 20, 22, 24, 26, 28, 30],
    [7, 15, 23, 31],
    [0, 0, 3, null, 7, 8, null, 7, 0, 0, 5, null, 3, 2, null, 0, 0, 0, 3, 7, null, 8, 10, null, 8, 7, 5, null, 3, 2, 0, null],
    [7, null, 8, 10, null, 12, 10, 8, 7, 8, null, 10, 12, null, 14, 12, 10, 8, 7, null, 8, 10, 12, null, 11, 10, 8, 7, 5, 3, 2, 0],
    'sawtooth',
    'square',
  ),
};

function groove(
  kick: number[],
  snare: number[],
  clap: number[],
  hat: number[],
  openHat: number[],
  bass: Array<number | null>,
  lead: Array<number | null>,
  bassWave: OscillatorType,
  leadWave: OscillatorType,
): Groove {
  return { kick, snare, clap, hat, openHat, bass, lead, bassWave, leadWave };
}

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  muted = false;
  private adMuted = false;
  private musicTimer: number | null = null;
  private nextNote = 0;
  private step = 0;
  private zone: ZoneDef | null = null;
  private fever = false;
  private playing = false;
  private noiseBuffer: AudioBuffer | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.applyGain();
    if (muted) this.pauseMusic();
    else if (this.playing) this.resumeMusic();
  }

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
  }

  startMusic(zone: ZoneDef): void {
    this.zone = zone;
    this.playing = true;
    this.unlock();
    this.resumeMusic();
  }

  stopMusic(): void {
    this.playing = false;
    this.pauseMusic();
  }

  setFever(on: boolean): void {
    this.fever = on;
  }

  setZone(zone: ZoneDef): void {
    this.zone = zone;
  }

  pickup(combo: number): void {
    const pitch = 520 + Math.min(combo, 16) * 26;
    this.tone(pitch, 0.09, 'triangle', 0.08);
    this.tone(pitch * 1.5, 0.12, 'sine', 0.05, 0.04);
  }

  coin(): void {
    this.tone(980, 0.06, 'square', 0.04);
    this.tone(1320, 0.08, 'square', 0.035, 0.05);
  }

  nearMiss(streak: number): void {
    const pitch = 420 + Math.min(streak, 10) * 55;
    this.noise(0.14, 0.07, 700 + streak * 80);
    this.tone(pitch, 0.1, 'sine', 0.06);
    this.tone(pitch * 1.5, 0.12, 'triangle', 0.045, 0.05);
  }

  feverChime(step: number): void {
    this.tone(660 + step * 40, 0.1, 'triangle', 0.05);
  }

  power(): void {
    this.tone(392, 0.08, 'sawtooth', 0.05);
    this.tone(587, 0.1, 'triangle', 0.06, 0.06);
    this.tone(784, 0.14, 'sine', 0.05, 0.12);
  }

  boost(): void {
    this.tone(330, 0.08, 'sawtooth', 0.06);
    this.tone(494, 0.1, 'triangle', 0.07, 0.05);
    this.tone(740, 0.14, 'sine', 0.06, 0.1);
    this.tone(988, 0.16, 'triangle', 0.045, 0.16);
  }

  shieldWarn(): void {
    this.tone(880, 0.08, 'square', 0.04);
    this.tone(660, 0.1, 'square', 0.035, 0.1);
  }

  crash(): void {
    this.tone(90, 0.22, 'sawtooth', 0.12);
    this.noise(0.18, 0.1, 240);
  }

  upgrade(): void {
    this.tone(392, 0.1, 'triangle', 0.07);
    this.tone(523, 0.1, 'triangle', 0.07, 0.09);
    this.tone(659, 0.12, 'triangle', 0.07, 0.18);
    this.tone(784, 0.18, 'sine', 0.06, 0.28);
  }

  click(): void {
    this.tone(640, 0.05, 'square', 0.03);
  }

  clearFanfare(): void {
    this.tone(523, 0.12, 'triangle', 0.07);
    this.tone(659, 0.12, 'triangle', 0.07, 0.1);
    this.tone(784, 0.14, 'triangle', 0.07, 0.2);
    this.tone(1046, 0.22, 'sine', 0.06, 0.32);
  }

  async renderSample(seconds = 8): Promise<Blob> {
    const sampleRate = 44100;
    const offline = new OfflineAudioContext(2, Math.floor(sampleRate * seconds), sampleRate);
    const music = offline.createGain();
    music.gain.value = 0.78;
    music.connect(offline.destination);
    const noise = offline.createBuffer(1, Math.floor(sampleRate * 0.2), sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const zone = this.zone;
    if (!zone) throw new Error('No zone for music sample');
    const grooveDef = GROOVES[zone.id];
    const bpm = zone.musicBpm * (this.fever ? 1.18 : 1);
    const stepDur = 60 / bpm / 4;
    let t = 0.04;
    let step = 0;
    while (t < seconds - 0.2) {
      this.renderStep(offline, music, noise, zone, grooveDef, step, t, stepDur, this.fever);
      t += stepDur;
      step = (step + 1) % 32;
    }
    const buffer = await offline.startRendering();
    return encodeWav(buffer);
  }

  private pauseMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private resumeMusic(): void {
    if (!this.playing || this.muted || this.adMuted) return;
    const ctx = this.ensure();
    this.nextNote = ctx.currentTime + 0.05;
    if (this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => this.schedule(), 40);
  }

  private schedule(): void {
    if (!this.playing || !this.zone || this.muted || this.adMuted) return;
    const ctx = this.ensure();
    const bpm = this.zone.musicBpm * (this.fever ? 1.18 : 1);
    const stepDur = 60 / bpm / 4;
    while (this.nextNote < ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextNote, stepDur);
      this.nextNote += stepDur;
      this.step = (this.step + 1) % 32;
    }
  }

  private playStep(step: number, time: number, dur: number): void {
    if (!this.zone || !this.ctx || !this.musicGain) return;
    this.renderStep(this.ctx, this.musicGain, this.ensureNoise(), this.zone, GROOVES[this.zone.id], step, time, dur, this.fever);
  }

  private renderStep(
    ctx: BaseAudioContext,
    dest: AudioNode,
    noise: AudioBuffer,
    zone: ZoneDef,
    grooveDef: Groove,
    step: number,
    time: number,
    dur: number,
    fever: boolean,
  ): void {
    const scale = zone.musicScale;
    const root = zone.musicRoot;
    if (grooveDef.kick.includes(step) || (fever && step % 8 === 4)) this.kick(ctx, dest, time, fever ? 0.28 : 0.22);
    if (grooveDef.snare.includes(step)) this.snare(ctx, dest, noise, time, fever ? 0.15 : 0.12);
    if (grooveDef.clap.includes(step)) this.clap(ctx, dest, noise, time, fever ? 0.12 : 0.095);
    if (grooveDef.hat.includes(step) || (fever && step % 2 === 1)) this.hat(ctx, dest, noise, time, fever ? 0.055 : 0.038, false);
    if (grooveDef.openHat.includes(step) || (fever && step % 16 === 14)) this.hat(ctx, dest, noise, time, fever ? 0.07 : 0.048, true);
    if (fever && step % 4 === 2) this.snare(ctx, dest, noise, time, 0.035);

    const bassDeg = grooveDef.bass[step];
    if (bassDeg !== null) {
      const freq = root * 0.5 * Math.pow(2, scale[bassDeg % scale.length] / 12);
      this.bass(ctx, dest, freq, time, dur * (fever ? 1.15 : 1.35), grooveDef.bassWave, fever ? 0.15 : 0.12);
    }

    const leadDeg = grooveDef.lead[step];
    if (leadDeg !== null && (step % 2 === 0 || fever || zone.night)) {
      const oct = zone.night ? 1 : 2;
      const freq = root * oct * Math.pow(2, scale[leadDeg % scale.length] / 12) * (fever ? 2 : 1);
      this.musicTone(ctx, dest, freq, time, dur * (fever ? 0.85 : 1.05), grooveDef.leadWave, fever ? 0.07 : 0.048);
    }
  }

  private musicTone(ctx: BaseAudioContext, dest: AudioNode, freq: number, time: number, dur: number, type: OscillatorType, gain: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private bass(ctx: BaseAudioContext, dest: AudioNode, freq: number, time: number, dur: number, type: OscillatorType, gain: number): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + dur);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private kick(ctx: BaseAudioContext, dest: AudioNode, time: number, gain: number): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(156, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.13);
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private snare(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, time: number, gain: number): void {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + 0.13);
    this.musicTone(ctx, dest, 190, time, 0.08, 'triangle', gain * 0.45);
  }

  private clap(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, time: number, gain: number): void {
    for (const delay of [0, 0.012, 0.024]) {
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, time + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, time + delay + 0.08);
      src.connect(filter);
      filter.connect(g);
      g.connect(dest);
      src.start(time + delay);
      src.stop(time + delay + 0.09);
    }
  }

  private hat(ctx: BaseAudioContext, dest: AudioNode, noise: AudioBuffer, time: number, gain: number, open: boolean): void {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = open ? 5200 : 7000;
    const g = ctx.createGain();
    const dur = open ? 0.12 : 0.045;
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  private applyGain(): void {
    if (!this.master) return;
    const silent = this.muted || this.adMuted;
    this.master.gain.value = silent ? 0 : 0.9;
    if (silent) this.pauseMusic();
    else if (this.playing) this.resumeMusic();
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.72;
      this.sfxGain.gain.value = 1;
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyGain();
    }
    return this.ctx;
  }

  private ensureNoise(): AudioBuffer {
    const ctx = this.ensure();
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0): void {
    if (this.muted || this.adMuted) return;
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = ctx.currentTime + delay;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, cutoff: number): void {
    if (this.muted || this.adMuted) return;
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = this.ensureNoise();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}

function encodeWav(buffer: AudioBuffer): Blob {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  const sampleRate = buffer.sampleRate;
  const bytes = 44 + length * channels * 2;
  const view = new DataView(new ArrayBuffer(bytes));
  writeString(view, 0, 'RIFF');
  view.setUint32(4, bytes - 8, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, length * channels * 2, true);
  let offset = 44;
  const chans = Array.from({ length: channels }, (_, i) => buffer.getChannelData(i));
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < channels; c += 1) {
      const sample = Math.max(-1, Math.min(1, chans[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}
