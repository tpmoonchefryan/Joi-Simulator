const MUTE_STORAGE_KEY = 'joi_battle_muted_v1';

type AudioCtor = typeof AudioContext;

/**
 * Pure Web Audio synthesizer for v5.0 Battle & 22:00 Flashback audio cues.
 * Gracefully degrades to a silent no-op when AudioContext is unavailable.
 */
export class BattleAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private disposed = false;
  private bgmVolume = 0.7;
  private sfxVolume = 0.85;
  private activeOscs = new Set<OscillatorNode>();
  private bgmTimer: number | null = null;
  private bgmStep = 0;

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
    if (next) {
      this.stopBgm();
    }
  }

  public setVolumes(bgmVol: number, sfxVol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, bgmVol > 1 ? bgmVol / 100 : bgmVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol > 1 ? sfxVol / 100 : sfxVol));
    if (this.bgmVolume <= 0.001) {
      this.stopBgm();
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

  private scheduleBgmPulse(): void {
    if (this.disposed || this.muted || this.bgmVolume <= 0.001) return;
    const notes = [261.63, 329.63, 392.0, 493.88];
    const freq = notes[this.bgmStep % notes.length];
    this.bgmStep += 1;
    this.toneRaw(freq, freq * 1.005, 0.72, 'sine', 0.012 * this.bgmVolume, 0);
  }

  public startBgm(): void {
    if (this.disposed || this.muted || this.bgmVolume <= 0.001 || typeof window === 'undefined') return;
    if (this.bgmTimer !== null) return;
    this.ensureCtx();
    this.scheduleBgmPulse();
    this.bgmTimer = window.setInterval(() => {
      this.scheduleBgmPulse();
    }, 1800);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.055,
    delaySec = 0
  ): void {
    if (this.sfxVolume <= 0.001) return;
    this.toneRaw(freqStart, freqEnd, durationSec, type, gainPeak * this.sfxVolume, delaySec);
  }

  private toneRaw(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.055,
    delaySec = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || gainPeak <= 0.0001) return;
    try {
      const startAt = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startAt);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, freqEnd),
          startAt + durationSec
        );
      }
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.01);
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
          // Ignore disconnect errors after disposal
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
    this.stopBgm();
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
    this.tone(540, 640, 0.055, 'triangle', 0.04);
  }

  public playSwap(): void {
    this.tone(392, 523.25, 0.08, 'sine', 0.045, 0);
    this.tone(523.25, 659.25, 0.09, 'sine', 0.045, 0.06);
  }

  public playSlotActivate(): void {
    this.tone(440, 493.88, 0.09, 'triangle', 0.04);
  }

  public playHit(isHighlight = false): void {
    if (isHighlight) {
      this.tone(523.25, 783.99, 0.14, 'triangle', 0.06, 0);
      this.tone(783.99, 987.77, 0.12, 'sine', 0.05, 0.06);
    } else {
      this.tone(330, 440, 0.09, 'triangle', 0.045, 0);
    }
  }

  public playBarrageVolley(): void {
    this.tone(740, 980, 0.05, 'square', 0.03, 0);
    this.tone(880, 1140, 0.05, 'square', 0.03, 0.045);
  }

  public playEchoRetrigger(): void {
    this.tone(587.33, 659.25, 0.1, 'sine', 0.045, 0);
    this.tone(659.25, 880, 0.12, 'sine', 0.035, 0.07);
  }

  public playFinisherDouble(): void {
    this.tone(523.25, 587.33, 0.11, 'triangle', 0.055, 0);
    this.tone(659.25, 783.99, 0.12, 'triangle', 0.055, 0.07);
    this.tone(783.99, 1046.5, 0.2, 'sine', 0.065, 0.14);
  }

  public playShieldGain(): void {
    this.tone(349.23, 440, 0.1, 'sine', 0.045, 0);
    this.tone(440, 523.25, 0.11, 'triangle', 0.04, 0.06);
  }

  public playGuardReflect(): void {
    this.tone(493.88, 740, 0.11, 'triangle', 0.055, 0);
    this.tone(740, 932.33, 0.14, 'sine', 0.05, 0.06);
  }

  public playArmorShatter(): void {
    this.tone(220, 110, 0.14, 'sawtooth', 0.065, 0);
    this.tone(587.33, 1174.66, 0.22, 'triangle', 0.07, 0.06);
  }

  public playFlashbackCutin(): void {
    this.tone(523.25, 659.25, 0.12, 'sine', 0.048, 0);
    this.tone(659.25, 783.99, 0.14, 'triangle', 0.048, 0.07);
    this.tone(783.99, 1046.5, 0.18, 'sine', 0.052, 0.14);
  }

  public playPhoneNotify(): void {
    this.tone(880, 987.77, 0.08, 'sine', 0.05, 0);
    this.tone(1174.66, 1318.51, 0.13, 'triangle', 0.055, 0.09);
  }

  public playBossWarning(): void {
    this.tone(293.66, 261.63, 0.14, 'sawtooth', 0.04, 0);
  }

  public playBossDisruptionHit(): void {
    this.tone(220, 130, 0.18, 'sawtooth', 0.045, 0);
  }

  public playVictory(): void {
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.05, 0);
    this.tone(659.25, 659.25, 0.16, 'triangle', 0.055, 0.1);
    this.tone(783.99, 1046.5, 0.26, 'sine', 0.06, 0.2);
  }

  public playDefeat(): void {
    this.tone(329.63, 277.18, 0.16, 'triangle', 0.04, 0);
    this.tone(277.18, 220, 0.22, 'sine', 0.04, 0.12);
  }
}
