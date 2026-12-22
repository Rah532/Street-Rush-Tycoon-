import type { ZoneDef } from './types';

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
    const bpm = this.zone.musicBpm * (this.fever ? 1.2 : 1);
    const stepDur = 60 / bpm / 2;
    while (this.nextNote < ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextNote, stepDur);
      this.nextNote += stepDur;
      this.step = (this.step + 1) % 16;
    }
  }

  private playStep(step: number, time: number, dur: number): void {
    if (!this.zone || !this.ctx || !this.musicGain) return;
    const scale = this.zone.musicScale;
    const root = this.zone.musicRoot;
    const bassNote = scale[step % scale.length];
    if (step % 2 === 0) {
      this.musicTone(root * 0.5 * Math.pow(2, bassNote / 12), time, dur * 1.6, 'triangle', 0.07);
    }
    if (step % 4 === 0) this.kick(time);
    if (step % 4 === 2) this.hat(time, this.fever ? 0.045 : 0.028);
    if (this.fever && step % 2 === 1) this.hat(time, 0.03);
    const leadIndex = (step * 3 + (this.fever ? 2 : 0)) % scale.length;
    if (step % 2 === 0 || this.fever) {
      const freq = root * Math.pow(2, scale[leadIndex] / 12) * (this.zone.night ? 1 : 2);
      this.musicTone(freq, time, dur * 0.9, this.zone.night ? 'square' : 'sine', this.fever ? 0.045 : 0.03);
    }
  }

  private musicTone(freq: number, time: number, dur: number, type: OscillatorType, gain: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private kick(time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.12);
    g.gain.setValueAtTime(0.16, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private hat(time: number, gain: number): void {
    if (!this.ctx || !this.musicGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.ensureNoise();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 4000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.06);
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
      this.musicGain.gain.value = 0.55;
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
