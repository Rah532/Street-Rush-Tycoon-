export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private adMuted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.applyGain();
  }

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  pickup(combo: number): void {
    const pitch = 520 + Math.min(combo, 12) * 28;
    this.tone(pitch, 0.09, 'triangle', 0.08);
    this.tone(pitch * 1.5, 0.12, 'sine', 0.05, 0.04);
  }

  coin(): void {
    this.tone(980, 0.06, 'square', 0.04);
    this.tone(1320, 0.08, 'square', 0.035, 0.05);
  }

  nearMiss(): void {
    this.noise(0.16, 0.07, 900);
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

  private applyGain(): void {
    if (!this.master) return;
    this.master.gain.value = this.muted || this.adMuted ? 0 : 0.9;
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyGain();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
  ): void {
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
    g.connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, cutoff: number): void {
    if (this.muted || this.adMuted) return;
    const ctx = this.ensure();
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
