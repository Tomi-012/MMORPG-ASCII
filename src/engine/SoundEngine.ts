/**
 * Procedural Web Audio synthesizer for atmospheric waterfall rush, footsteps,
 * horse hooves, steel slashes, skill spells, and crisp UI/loot cues.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private waterfallGain: GainNode | null = null;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initialized = true;
      this.setupWaterfallAmbient();
    } catch {
      // Audio unavailable
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.waterfallGain && this.ctx) {
      this.waterfallGain.gain.setTargetAtTime(enabled ? 0.04 : 0, this.ctx.currentTime, 0.1);
    }
  }

  private setupWaterfallAmbient(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.035 * white) / 1.035;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
    this.waterfallGain = gain;
  }

  public updateWaterfallProximity(distance: number): void {
    if (!this.ctx || !this.waterfallGain) return;
    if (!this.enabled || this.ctx.state !== 'running') {
      this.waterfallGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      return;
    }
    const proximity = Math.max(0, 1 - distance / 42);
    const targetGain = 0.012 + proximity * proximity * 0.14;
    this.waterfallGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.12);
  }

  public playStep(inWater: boolean, mounted: boolean): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (inWater) {
      this.playNoiseBurst(now, 0.09, 1400, mounted ? 0.08 : 0.045);
    } else if (mounted) {
      // Crisp wooden/stone hoof clop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.055);
      gain.gain.setValueAtTime(0.065, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } else {
      this.playNoiseBurst(now, 0.04, 600, 0.02);
    }
  }

  public playSlash(heavy = false): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(now, heavy ? 0.18 : 0.11, heavy ? 900 : 1850, heavy ? 0.11 : 0.075);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 240 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 75 : 150, now + (heavy ? 0.16 : 0.1));
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playSkill(type: string): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (type === 'thunderBolt' || type === 'judgementPillar') {
      this.playNoiseBurst(now, 0.34, 1600, 0.16);
      this.playTone(now, 920, 120, 0.28, 'sawtooth', 0.08);
    } else if (type === 'dragonWave' || type === 'eclipseSlash') {
      this.playNoiseBurst(now, 0.38, 420, 0.16);
      this.playTone(now, 190, 62, 0.35, 'sawtooth', 0.09);
    } else if (type === 'consecrateRing' || type === 'oathAura' || type === 'waterParry') {
      this.playTone(now, 440, 660, 0.32, 'sine', 0.075);
      this.playTone(now + 0.06, 660, 880, 0.36, 'triangle', 0.055);
    } else {
      this.playSlash(true);
      this.playTone(now, 320, 110, 0.22, 'triangle', 0.075);
    }
  }

  public playHit(crit = false): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(now, crit ? 780 : 280, crit ? 1180 : 95, crit ? 0.14 : 0.08, crit ? 'triangle' : 'square', crit ? 0.075 : 0.045);
  }

  public playWhistle(): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(1060, now + 0.32);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playEquip(): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(now, 520, 740, 0.08, 'triangle', 0.055);
    this.playTone(now + 0.05, 860, 1020, 0.09, 'sine', 0.04);
  }

  public playLoot(): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTone(now, 587, 587, 0.09, 'triangle', 0.055);
    this.playTone(now + 0.08, 880, 1174, 0.16, 'triangle', 0.06);
  }

  private playTone(
    start: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private playNoiseBurst(start: number, duration: number, freq: number, volume: number): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(start);
  }
}
