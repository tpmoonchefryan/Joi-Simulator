const MUTE_STORAGE_KEY = 'joi_battle_muted_v1';

type AudioCtor = typeof AudioContext;

export class BattleAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private disposed = false;
  private activeOscs = new Set<OscillatorNode>();

  constructor() {
    try {
      this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore storage failures in private browsing
    }
    if (!this.muted) {
      this.playTap();
    }
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.disposed || this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const win = window as unknown as {
          AudioContext?: AudioCtor;
          webkitAudioContext?: AudioCtor;
        };
        const Ctor = win.AudioContext || win.webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.05,
    delaySec = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const startAt = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startAt);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.activeOscs.add(osc);
      osc.onended = () => {
        this.activeOscs.delete(osc);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore cleanup errors on closed context
        }
      };
      osc.start(startAt);
      osc.stop(startAt + durationSec + 0.02);
    } catch {
      // Non-blocking Web Audio synth guard
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeOscs.clear();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      try {
        if (ctx.state !== 'closed') {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close error
      }
    }
  }

  public playTap(): void {
    this.tone(520, 610, 0.06, 'triangle', 0.04);
  }

  public playSwap(): void {
    this.tone(392, 523.25, 0.08, 'sine', 0.045, 0);
    this.tone(523.25, 659.25, 0.09, 'sine', 0.045, 0.06);
  }

  public playSlotActivate(slotIdx: number): void {
    const base = 360 + Math.max(0, slotIdx - 1) * 45;
    this.tone(base, base * 1.15, 0.09, 'triangle', 0.04);
  }

  public playHit(comboMult: number): void {
    const scale = 0.88 + Math.min(3.0, Math.max(1.0, comboMult)) * 0.2;
    this.tone(420 * scale, 540 * scale, 0.12, 'triangle', 0.055, 0);
  }

  public playChainCharge(): void {
    this.tone(493.88, 659.25, 0.12, 'sine', 0.045, 0);
    this.tone(659.25, 783.99, 0.12, 'sine', 0.04, 0.07);
  }

  public playEchoRetrigger(): void {
    this.tone(587.33, 587.33, 0.09, 'sine', 0.045, 0);
    this.tone(783.99, 880, 0.14, 'triangle', 0.05, 0.08);
  }

  public playBarrage(): void {
    this.tone(659.25, 880, 0.08, 'square', 0.03, 0);
    this.tone(783.99, 1046.5, 0.12, 'triangle', 0.045, 0.06);
  }

  public playFinisherDouble(): void {
    this.tone(523.25, 523.25, 0.1, 'triangle', 0.055, 0);
    this.tone(659.25, 659.25, 0.12, 'triangle', 0.06, 0.07);
    this.tone(783.99, 1046.5, 0.22, 'sine', 0.07, 0.14);
  }

  public playColdChill(): void {
    this.tone(240, 140, 0.18, 'sawtooth', 0.032, 0);
  }

  public playYawnWarning(): void {
    this.tone(330, 261.63, 0.22, 'sine', 0.045, 0);
  }

  public playYawnHit(): void {
    this.tone(261.63, 130.81, 0.28, 'sine', 0.05, 0);
  }

  public playShieldCounter(): void {
    this.tone(523.25, 783.99, 0.1, 'triangle', 0.055, 0);
    this.tone(783.99, 1046.5, 0.18, 'sine', 0.06, 0.08);
  }

  public playVictory(): void {
    this.tone(523.25, 523.25, 0.12, 'sine', 0.045, 0);
    this.tone(659.25, 659.25, 0.14, 'sine', 0.045, 0.1);
    this.tone(783.99, 1046.5, 0.24, 'sine', 0.055, 0.2);
  }

  public playDefeat(): void {
    this.tone(293.66, 220, 0.2, 'triangle', 0.04, 0);
    this.tone(220, 164.81, 0.24, 'sine', 0.04, 0.14);
  }
}
