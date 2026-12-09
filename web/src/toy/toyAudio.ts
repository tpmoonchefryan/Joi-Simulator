const MUTE_STORAGE_KEY = 'joi_toy_muted_v1';

type AudioCtor = typeof AudioContext;

export class ToyAudioSynth {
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

  public setMuted(next: boolean): void {
    this.muted = next;
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage errors in private browsing
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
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
    gainPeak = 0.06,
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
          // Ignore disconnect errors on disposed context
        }
      };
      osc.start(startAt);
      osc.stop(startAt + durationSec + 0.02);
    } catch {
      // Non-blocking audio synth guard
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already-stopped oscillators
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
        // Ignore AudioContext close errors
      }
    }
  }

  public playTap(): void {
    this.tone(520, 620, 0.06, 'triangle', 0.045);
  }

  public playSwap(): void {
    this.tone(392, 523.25, 0.09, 'sine', 0.05, 0);
    this.tone(523.25, 659.25, 0.1, 'sine', 0.05, 0.07);
  }

  public playBeatEnter(): void {
    this.tone(440, 493.88, 0.11, 'triangle', 0.045);
  }

  public playChainCrescendo(comboMult: number): void {
    const scale = 0.85 + Math.min(3.0, Math.max(1.0, comboMult)) * 0.22;
    this.tone(440 * scale, 554.37 * scale, 0.14, 'triangle', 0.055, 0);
    this.tone(554.37 * scale, 659.25 * scale, 0.16, 'sine', 0.05, 0.08);
  }

  public playFinisherBurst(): void {
    this.tone(523.25, 523.25, 0.12, 'triangle', 0.06, 0);
    this.tone(659.25, 659.25, 0.14, 'triangle', 0.06, 0.08);
    this.tone(783.99, 1046.5, 0.24, 'sine', 0.07, 0.16);
  }

  public playColdWhiff(): void {
    this.tone(240, 120, 0.22, 'sawtooth', 0.04, 0);
  }

  public playGoodnight(): void {
    this.tone(523.25, 523.25, 0.18, 'sine', 0.045, 0);
    this.tone(659.25, 659.25, 0.2, 'sine', 0.045, 0.12);
    this.tone(783.99, 783.99, 0.28, 'sine', 0.05, 0.24);
  }
}
