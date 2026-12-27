import { GameSettings, Rarity } from '../types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private readonly noiseBuffers = new Map<number, AudioBuffer>();
  private lastExplosion = -Infinity;
  private lastThunder = -Infinity;
  private lastHit = -Infinity;
  private masterGain: GainNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;

  public muted = false;
  public masterVolume = 0.8;
  public sfxVolume = 0.85;
  public lootVolume = 1.0;
  public ambientEnabled = true;

  private ensureCtx(): AudioContext | null {
    if (this.muted || this.masterVolume <= 0.001) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncAmbient();
    return this.ctx;
  }

  public applySettings(s: GameSettings): void {
    this.muted = s.muted;
    this.masterVolume = s.masterVolume / 100;
    this.sfxVolume = s.sfxVolume / 100;
    this.lootVolume = s.lootVolume / 100;
    this.ambientEnabled = s.ambientEnabled;

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.04
      );
    }
    this.syncAmbient();
  }

  private syncAmbient(): void {
    if (!this.ctx || !this.masterGain) return;
    const shouldPlay = !this.muted && this.ambientEnabled && this.masterVolume > 0.01;
    if (shouldPlay && !this.ambientOsc1) {
      // Subtle Diablo dungeon dark drone (low D1 + fifth A1 through lowpass filter)
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc1.frequency.value = 36.71; // D1
      osc2.type = 'triangle';
      osc2.frequency.value = 55.0; // A1

      filter.type = 'lowpass';
      filter.frequency.value = 135;

      gain.gain.value = 0.045;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc1.start();
      osc2.start();
      this.ambientOsc1 = osc1;
      this.ambientOsc2 = osc2;
      this.ambientGain = gain;
    } else if (!shouldPlay && this.ambientOsc1) {
      try {
        this.ambientOsc1.stop();
        this.ambientOsc2?.stop();
      } catch {
        // ignore
      }
      this.ambientOsc1.disconnect();
      this.ambientOsc2?.disconnect();
      this.ambientGain?.disconnect();
      this.ambientOsc1 = null;
      this.ambientOsc2 = null;
      this.ambientGain = null;
    }
  }

  public unlock(): void {
    this.ensureCtx();
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0,
    channel: 'sfx' | 'loot' = 'sfx'
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    const chVol = channel === 'loot' ? this.lootVolume : this.sfxVolume;
    const scaledPeak = gainPeak * chVol;
    if (scaledPeak <= 0.0005) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(duration: number, gainPeak = 0.12, highpass = 300): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;
    const scaledPeak = gainPeak * this.sfxVolume;
    if (scaledPeak <= 0.0005) return;

    const now = ctx.currentTime;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    let buf = this.noiseBuffers.get(sampleCount);
    if (!buf) {
      buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.5);
      }
      this.noiseBuffers.set(sampleCount, buf);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = highpass;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(scaledPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playSlash(): void {
    this.noise(0.11, 0.11, 900);
    this.tone(210, 68, 0.12, 'sawtooth', 0.1);
  }

  public playWhirlwind(): void {
    this.noise(0.09, 0.08, 1300);
    this.tone(320, 140, 0.09, 'triangle', 0.07);
  }

  public playBow(): void {
    this.noise(0.06, 0.07, 2200);
    this.tone(560, 220, 0.08, 'triangle', 0.08);
  }

  public playArcane(): void {
    this.tone(680, 340, 0.11, 'sine', 0.09);
    this.tone(920, 510, 0.08, 'triangle', 0.05);
  }

  public playExplosion(): void {
    const now = performance.now();
    if (now - this.lastExplosion < 74) return;
    this.lastExplosion = now;
    this.noise(0.24, 0.18, 320);
    this.tone(140, 32, 0.26, 'sawtooth', 0.16);
  }

  public playFrost(): void {
    this.noise(0.18, 0.12, 2600);
    this.tone(1100, 480, 0.22, 'sine', 0.12);
    this.tone(1650, 880, 0.18, 'triangle', 0.08, 0.04);
  }

  public playThunder(): void {
    const now = performance.now();
    if (now - this.lastThunder < 78) return;
    this.lastThunder = now;
    this.noise(0.14, 0.14, 1800);
    this.tone(420, 95, 0.15, 'square', 0.08);
  }

  public playDash(): void {
    this.noise(0.12, 0.09, 1200);
    this.tone(260, 520, 0.12, 'sine', 0.08);
  }

  public playHit(isCrit: boolean): void {
    const now = performance.now();
    if (now - this.lastHit < 42) return;
    this.lastHit = now;
    if (isCrit) {
      this.tone(420, 120, 0.09, 'square', 0.09);
      this.noise(0.07, 0.1, 1500);
    } else {
      this.tone(180, 75, 0.06, 'triangle', 0.07);
    }
  }

  public playCoin(): void {
    this.tone(1320, 1760, 0.07, 'sine', 0.08, 0, 'loot');
  }

  public playPotion(): void {
    this.tone(360, 740, 0.18, 'sine', 0.12, 0, 'loot');
    this.tone(540, 980, 0.16, 'triangle', 0.08, 0.05, 'loot');
  }

  public playLootBeam(rarity: Rarity): void {
    if (rarity === 'set') {
      // Sacred Emerald Set Harmonic Chord!
      this.tone(196, 98, 0.95, 'triangle', 0.17, 0, 'loot');
      this.tone(523.25, 523.25, 0.85, 'sine', 0.17, 0.02, 'loot');
      this.tone(659.25, 659.25, 0.9, 'sine', 0.15, 0.07, 'loot');
      this.tone(783.99, 783.99, 0.95, 'triangle', 0.14, 0.12, 'loot');
      this.tone(1046.5, 1046.5, 1.05, 'sine', 0.13, 0.18, 'loot');
    } else if (rarity === 'mythic') {
      this.tone(110, 55, 1.1, 'sawtooth', 0.2, 0, 'loot');
      this.tone(587.3, 587.3, 0.85, 'sine', 0.18, 0.02, 'loot');
      this.tone(880, 880, 0.9, 'triangle', 0.15, 0.08, 'loot');
      this.tone(1174.6, 1174.6, 1.0, 'sine', 0.14, 0.14, 'loot');
    } else if (rarity === 'legendary') {
      this.tone(146.8, 73.4, 0.8, 'triangle', 0.17, 0, 'loot');
      this.tone(587.3, 584, 0.72, 'sine', 0.17, 0.02, 'loot');
      this.tone(880, 876, 0.78, 'sine', 0.13, 0.06, 'loot');
    } else if (rarity === 'rare') {
      this.tone(523.2, 783.9, 0.22, 'sine', 0.1, 0, 'loot');
    }
  }

  public playLevelUp(): void {
    const notes = [261.6, 329.6, 392.0, 523.2];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, 0.36, 'triangle', 0.14, idx * 0.07, 'loot');
    });
  }

  public playBossHorn(): void {
    this.tone(98, 65, 0.95, 'sawtooth', 0.2);
    this.tone(147, 98, 0.95, 'sawtooth', 0.14, 0.04);
  }
}
