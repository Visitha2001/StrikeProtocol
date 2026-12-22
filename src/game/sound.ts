import { WeaponId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.8;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, sr * 1.0, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private ensureReady(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playNoiseBurst(
    freq: number,
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType = 'bandpass',
    q = 1.0
  ): void {
    const ready = this.ensureReady();
    if (!ready || !this.noiseBuffer) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    src.start(now);
    src.stop(now + duration);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = 'triangle',
    delay = 0
  ): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playGunshot(weaponId: WeaponId, volumeScale = 1): void {
    const v = Math.min(1, Math.max(0.08, volumeScale));
    switch (weaponId) {
      case 'knife':
        this.playNoiseBurst(1600, 0.08, 0.14 * v, 'highpass', 1.5);
        break;
      case 'usp':
        this.playNoiseBurst(1400, 0.075, 0.18 * v, 'bandpass', 1.2);
        this.playTone(220, 90, 0.06, 0.12 * v, 'sine');
        break;
      case 'glock':
        this.playNoiseBurst(1100, 0.09, 0.22 * v, 'bandpass', 0.9);
        this.playTone(190, 75, 0.08, 0.15 * v, 'triangle');
        break;
      case 'deagle':
        this.playNoiseBurst(700, 0.24, 0.36 * v, 'lowpass', 0.7);
        this.playTone(165, 42, 0.18, 0.32 * v, 'sawtooth');
        break;
      case 'mp9':
        this.playNoiseBurst(1800, 0.065, 0.19 * v, 'bandpass', 1.1);
        this.playTone(250, 95, 0.055, 0.11 * v, 'square');
        break;
      case 'ak47':
        this.playNoiseBurst(620, 0.17, 0.34 * v, 'lowpass', 0.8);
        this.playTone(145, 48, 0.13, 0.24 * v, 'sawtooth');
        break;
      case 'm4a4':
        this.playNoiseBurst(920, 0.13, 0.28 * v, 'bandpass', 0.9);
        this.playTone(175, 60, 0.1, 0.18 * v, 'triangle');
        break;
      case 'm249':
        this.playNoiseBurst(520, 0.16, 0.36 * v, 'lowpass', 0.7);
        this.playTone(130, 42, 0.14, 0.28 * v, 'sawtooth');
        break;
      case 'laser':
        this.playTone(1800, 320, 0.12, 0.22 * v, 'sawtooth');
        this.playTone(960, 180, 0.11, 0.14 * v, 'sine');
        break;
      case 'awp':
        this.playNoiseBurst(420, 0.42, 0.45 * v, 'lowpass', 0.6);
        this.playTone(120, 28, 0.32, 0.4 * v, 'sawtooth');
        this.playTone(880, 320, 0.12, 0.08 * v, 'sine', 0.28);
        break;
      case 'flash':
      case 'smoke':
      case 'he':
        this.playNoiseBurst(2200, 0.09, 0.14 * v, 'highpass', 1.0);
        break;
    }
  }

  public playHeadshotDink(): void {
    this.playTone(1750, 1250, 0.12, 0.24, 'sine');
    this.playTone(2600, 1900, 0.08, 0.18, 'triangle');
  }

  public playKillConfirm(): void {
    this.playTone(820, 1240, 0.12, 0.16, 'triangle', 0);
    this.playTone(1240, 1660, 0.16, 0.14, 'sine', 0.06);
  }

  public playHitmarker(): void {
    this.playTone(1100, 750, 0.045, 0.1, 'square');
  }

  public playHitTaken(): void {
    this.playTone(180, 65, 0.14, 0.22, 'sawtooth');
    this.playNoiseBurst(520, 0.08, 0.14, 'lowpass', 0.9);
  }

  public playAdsToggle(): void {
    this.playTone(540, 780, 0.045, 0.06, 'sine');
  }

  public playPlantStart(): void {
    this.playTone(880, 1100, 0.06, 0.08, 'square', 0);
    this.playTone(1100, 920, 0.06, 0.08, 'square', 0.08);
  }

  public playReload(): void {
    this.playTone(480, 320, 0.06, 0.09, 'square', 0);
    this.playTone(620, 880, 0.07, 0.09, 'square', 0.22);
    this.playTone(720, 520, 0.05, 0.11, 'triangle', 0.42);
  }

  public playFootstep(): void {
    this.playNoiseBurst(380 + Math.random() * 120, 0.055, 0.05, 'lowpass', 0.8);
  }

  public playBombBeep(urgent = false): void {
    this.playTone(urgent ? 2450 : 1950, urgent ? 2450 : 1950, 0.07, urgent ? 0.22 : 0.14, 'sine');
  }

  public playBombPlanted(): void {
    this.playTone(520, 780, 0.12, 0.15, 'triangle', 0);
    this.playTone(780, 1040, 0.16, 0.18, 'triangle', 0.14);
  }

  public playBombDefused(): void {
    this.playTone(660, 880, 0.12, 0.18, 'sine', 0);
    this.playTone(880, 1320, 0.22, 0.2, 'sine', 0.14);
  }

  public playExplosion(): void {
    this.playNoiseBurst(240, 1.1, 0.48, 'lowpass', 0.5);
    this.playTone(90, 22, 0.9, 0.42, 'sawtooth');
  }

  public playFlashbang(): void {
    this.playNoiseBurst(900, 0.28, 0.28, 'highpass', 1.2);
    this.playTone(3400, 3200, 1.4, 0.16, 'sine');
  }

  public playBuy(): void {
    this.playTone(620, 940, 0.07, 0.12, 'triangle', 0);
    this.playTone(940, 1180, 0.08, 0.12, 'triangle', 0.06);
  }

  public playGrenadeThrow(): void {
    this.playNoiseBurst(900, 0.12, 0.14, 'bandpass', 1.1);
    this.playTone(320, 180, 0.08, 0.08, 'sine');
  }

  public playGrenadeBounce(): void {
    this.playTone(1380 + Math.random() * 240, 720, 0.055, 0.11, 'triangle');
    this.playNoiseBurst(2100, 0.04, 0.06, 'highpass', 1.5);
  }

  public playSmokeDeploy(): void {
    this.playNoiseBurst(1600, 0.65, 0.18, 'bandpass', 0.7);
    this.playTone(420, 160, 0.28, 0.08, 'sine');
  }

  public playKnifeSlash(): void {
    this.playNoiseBurst(1900, 0.11, 0.2, 'bandpass', 1.4);
    this.playTone(620, 220, 0.09, 0.09, 'sawtooth');
  }

  public playFlashlightToggle(): void {
    this.playTone(1450, 920, 0.032, 0.12, 'square', 0);
    this.playTone(1950, 1300, 0.025, 0.08, 'triangle', 0.018);
  }

  public playDinoRoar(): void {
    this.playTone(165, 52, 0.65, 0.36, 'sawtooth', 0);
    this.playTone(110, 38, 0.72, 0.28, 'square', 0.04);
    this.playNoiseBurst(260, 0.62, 0.24, 'bandpass', 0.7);
  }

  public playDinoBite(): void {
    this.playNoiseBurst(900, 0.11, 0.26, 'bandpass', 1.1);
    this.playTone(140, 45, 0.14, 0.3, 'sawtooth');
  }

  public playRoundEnd(won: boolean): void {
    if (won) {
      this.playTone(440, 554, 0.14, 0.14, 'triangle', 0);
      this.playTone(554, 659, 0.14, 0.14, 'triangle', 0.14);
      this.playTone(659, 880, 0.3, 0.16, 'triangle', 0.28);
    } else {
      this.playTone(340, 280, 0.18, 0.14, 'sawtooth', 0);
      this.playTone(260, 190, 0.32, 0.14, 'sawtooth', 0.18);
    }
  }
}
