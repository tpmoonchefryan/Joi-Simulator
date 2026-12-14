import type { Archetype, BossId, CardRarity } from './battleTypes.ts';
import {
  CARD_VFX_CATALOG,
  type CardSpecificVfxSpec,
  type ImpactCrestKind,
  type WeaponSvgKind,
} from './v5CardVfxCatalog.ts';

const FALLBACK_CARD_VFX_SPEC: CardSpecificVfxSpec = {
  primaryProp: 'rainbow_voice_mic',
  secondaryProp: 'danmaku_cloud',
  weaponSvgKind: 'rapid_rail_stream',
  impactCrestKind: 'starburst_8',
  trajectory: 'high_arc',
  showMode: 'barrage_stream',
  primaryHex: '#38BDF8',
  secondaryHex: '#E0F2FE',
  calloutTag: 'LIVE',
  projectileCount: 1,
  spinDeg: 0,
  arcBendPx: 24,
  hasScreenFlare: false,
};

function resolveCardVfxSpec(cardId: string): CardSpecificVfxSpec {
  return CARD_VFX_CATALOG[cardId] ?? FALLBACK_CARD_VFX_SPEC;
}

const MUTE_STORAGE_KEY = 'joi_battle_muted_v1';

type AudioCtor = typeof AudioContext;

export type BgmSceneId =
  | 's0_library'
  | 's0_flowers'
  | 'prep_groove'
  | 'battle_shallow'
  | 'battle_mid'
  | 'battle_deep'
  | 'supply_2200'
  | 'codex_archive'
  | 'victory_afterglow'
  | 'defeat_reflect';

interface BgmStepConfig {
  stepMs: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  leadGain: number;
  bassGain: number;
  arpGain: number;
  leadLen: number;
  bassLen: number;
  arpLen: number;
  percPattern: readonly ('_' | 'K' | 'S' | 'H')[];
  leadNotes: readonly number[];
  bassNotes: readonly number[];
  arpNotes: readonly number[];
}

// MIDI note number -> frequency (Hz), with 0 meaning rest
function m(midi: number): number {
  if (midi <= 0) return 0;
  return Number((440 * Math.pow(2, (midi - 69) / 12)).toFixed(2));
}

const BGM_SCENES: Record<BgmSceneId, BgmStepConfig> = {
  // 84 BPM warm nocturnal Fmaj7 -> Em7 -> Dm7 -> Cmaj7 studio Rhodes feel
  s0_library: {
    stepMs: 360,
    leadWave: 'triangle',
    bassWave: 'sine',
    arpWave: 'sine',
    leadGain: 0.015,
    bassGain: 0.016,
    arpGain: 0.008,
    leadLen: 0.42,
    bassLen: 0.56,
    arpLen: 0.28,
    percPattern: ['K', '_', 'H', '_', 'S', '_', 'H', '_', 'K', '_', 'H', '_', 'S', '_', 'H', '_'],
    leadNotes: [m(69), 0, m(72), m(76), 0, m(74), m(72), 0, m(67), 0, m(71), m(74), 0, m(72), m(69), 0],
    bassNotes: [m(41), 0, 0, m(41), m(40), 0, 0, m(40), m(38), 0, 0, m(38), m(36), 0, 0, m(43)],
    arpNotes: [m(65), m(69), m(72), m(76), m(64), m(67), m(71), m(74), m(62), m(65), m(69), m(72), m(60), m(64), m(67), m(71)],
  },
  // 94 BPM Flowers skin: bright G-major celesta / music box
  s0_flowers: {
    stepMs: 320,
    leadWave: 'sine',
    bassWave: 'triangle',
    arpWave: 'sine',
    leadGain: 0.016,
    bassGain: 0.013,
    arpGain: 0.01,
    leadLen: 0.36,
    bassLen: 0.34,
    arpLen: 0.24,
    percPattern: ['H', '_', 'K', 'H', '_', '_', 'H', 'S', 'H', '_', 'K', 'H', '_', 'H', '_', '_'],
    leadNotes: [m(79), 0, m(83), m(86), m(84), 0, m(81), m(79), m(78), m(81), m(83), 0, m(86), m(84), m(83), 0],
    bassNotes: [m(43), 0, m(50), 0, m(45), 0, m(52), 0, m(47), 0, m(54), 0, m(48), 0, m(50), 0],
    arpNotes: [m(74), m(79), m(83), m(79), m(72), m(76), m(81), m(76), m(71), m(74), m(79), m(74), m(72), m(76), m(79), m(81)],
  },
  // 112 BPM cassette-synthwave tactical prep groove
  prep_groove: {
    stepMs: 268,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.014,
    bassGain: 0.011,
    arpGain: 0.006,
    leadLen: 0.24,
    bassLen: 0.22,
    arpLen: 0.14,
    percPattern: ['K', 'H', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H'],
    leadNotes: [m(64), m(67), m(71), 0, m(72), m(71), m(69), 0, m(67), m(69), m(71), m(74), m(76), 0, m(74), 0],
    bassNotes: [m(40), m(40), m(52), m(40), m(38), m(38), m(50), m(38), m(36), m(36), m(48), m(36), m(35), m(47), m(38), m(50)],
    arpNotes: [m(64), m(67), m(71), m(76), m(62), m(66), m(69), m(74), m(60), m(64), m(67), m(72), m(59), m(64), m(67), m(71)],
  },
  // 138 BPM energetic 8-bit Pokemon-style Shallow reality battle
  battle_shallow: {
    stepMs: 215,
    leadWave: 'square',
    bassWave: 'triangle',
    arpWave: 'square',
    leadGain: 0.012,
    bassGain: 0.018,
    arpGain: 0.006,
    leadLen: 0.19,
    bassLen: 0.18,
    arpLen: 0.1,
    percPattern: ['K', 'H', 'S', 'H', 'K', 'K', 'S', 'H', 'K', 'H', 'S', 'H', 'K', 'S', 'S', 'H'],
    leadNotes: [m(69), m(72), m(76), m(79), m(76), 0, m(74), m(72), m(71), m(74), m(77), m(81), m(79), m(77), m(76), 0],
    bassNotes: [m(45), m(57), m(45), m(57), m(43), m(55), m(43), m(55), m(41), m(53), m(41), m(53), m(40), m(52), m(43), m(55)],
    arpNotes: [m(69), m(72), m(76), m(81), m(67), m(71), m(74), m(79), m(65), m(69), m(72), m(77), m(64), m(67), m(71), m(76)],
  },
  // 148 BPM Mid-tier C-minor overtime battle theme
  battle_mid: {
    stepMs: 202,
    leadWave: 'sawtooth',
    bassWave: 'triangle',
    arpWave: 'square',
    leadGain: 0.011,
    bassGain: 0.019,
    arpGain: 0.007,
    leadLen: 0.18,
    bassLen: 0.17,
    arpLen: 0.11,
    percPattern: ['K', 'H', 'S', 'K', 'K', 'H', 'S', 'H', 'K', 'S', 'K', 'H', 'S', 'K', 'S', 'H'],
    leadNotes: [m(72), m(75), m(79), 0, m(78), m(79), m(82), m(79), m(75), m(74), m(72), m(75), m(74), 0, m(71), m(74)],
    bassNotes: [m(36), m(48), m(36), m(48), m(41), m(53), m(41), m(53), m(39), m(51), m(39), m(51), m(43), m(55), m(41), m(43)],
    arpNotes: [m(60), m(63), m(67), m(72), m(65), m(68), m(72), m(77), m(63), m(67), m(70), m(75), m(59), m(62), m(67), m(71)],
  },
  // 158 BPM Deep-tier D-harmonic-minor boss climax
  battle_deep: {
    stepMs: 188,
    leadWave: 'sawtooth',
    bassWave: 'sawtooth',
    arpWave: 'square',
    leadGain: 0.012,
    bassGain: 0.015,
    arpGain: 0.007,
    leadLen: 0.17,
    bassLen: 0.16,
    arpLen: 0.1,
    percPattern: ['K', 'H', 'S', 'K', 'K', 'S', 'S', 'H', 'K', 'H', 'S', 'K', 'K', 'K', 'S', 'S'],
    leadNotes: [m(74), m(77), m(81), m(86), m(85), m(81), m(77), m(74), m(75), m(79), m(82), m(86), m(85), m(82), m(81), 0],
    bassNotes: [m(38), m(38), m(50), m(38), m(45), m(45), m(57), m(45), m(46), m(46), m(58), m(46), m(45), m(43), m(41), m(40)],
    arpNotes: [m(62), m(65), m(69), m(74), m(61), m(69), m(73), m(76), m(67), m(70), m(74), m(79), m(64), m(69), m(73), m(81)],
  },
  // 78 BPM 22:00 warm broadcast supply lullaby
  supply_2200: {
    stepMs: 385,
    leadWave: 'sine',
    bassWave: 'sine',
    arpWave: 'triangle',
    leadGain: 0.015,
    bassGain: 0.015,
    arpGain: 0.007,
    leadLen: 0.45,
    bassLen: 0.55,
    arpLen: 0.3,
    percPattern: ['K', '_', '_', 'H', '_', '_', 'K', '_', '_', 'H', '_', '_', 'S', '_', '_', '_'],
    leadNotes: [m(76), 0, m(74), m(72), m(69), 0, m(72), 0, m(74), 0, m(76), m(79), m(76), 0, m(74), 0],
    bassNotes: [m(48), 0, 0, m(48), m(45), 0, 0, m(45), m(41), 0, 0, m(41), m(43), 0, 0, m(43)],
    arpNotes: [m(64), m(67), m(72), m(76), m(69), m(72), m(76), m(72), m(65), m(69), m(72), m(77), m(67), m(71), m(74), m(79)],
  },
  // 76 BPM Codex archive celesta chime
  codex_archive: {
    stepMs: 395,
    leadWave: 'triangle',
    bassWave: 'sine',
    arpWave: 'sine',
    leadGain: 0.013,
    bassGain: 0.014,
    arpGain: 0.009,
    leadLen: 0.48,
    bassLen: 0.58,
    arpLen: 0.34,
    percPattern: ['_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_'],
    leadNotes: [m(74), 0, m(78), m(81), 0, m(79), m(76), 0, m(74), 0, m(76), m(79), m(78), 0, m(74), 0],
    bassNotes: [m(50), 0, 0, 0, m(45), 0, 0, 0, m(47), 0, 0, 0, m(43), 0, m(45), 0],
    arpNotes: [m(62), m(69), m(74), m(78), m(64), m(69), m(73), m(79), m(66), m(71), m(74), m(78), m(67), m(71), m(74), m(79)],
  },
  // 118 BPM Victory major triumph afterglow
  victory_afterglow: {
    stepMs: 254,
    leadWave: 'triangle',
    bassWave: 'triangle',
    arpWave: 'sine',
    leadGain: 0.016,
    bassGain: 0.016,
    arpGain: 0.009,
    leadLen: 0.28,
    bassLen: 0.25,
    arpLen: 0.18,
    percPattern: ['K', '_', 'H', 'S', 'K', 'H', 'S', '_', 'K', 'H', 'K', 'S', '_', 'H', 'S', 'H'],
    leadNotes: [m(72), m(76), m(79), 0, m(84), m(83), m(79), 0, m(77), m(81), m(84), 0, m(83), m(79), m(76), 0],
    bassNotes: [m(48), 0, m(55), 0, m(45), 0, m(52), 0, m(41), 0, m(48), 0, m(43), 0, m(55), 0],
    arpNotes: [m(60), m(64), m(67), m(72), m(69), m(72), m(76), m(81), m(65), m(69), m(72), m(77), m(67), m(71), m(74), m(79)],
  },
  // 70 BPM Defeat reflective minor-9th studio night
  defeat_reflect: {
    stepMs: 428,
    leadWave: 'sine',
    bassWave: 'sine',
    arpWave: 'sine',
    leadGain: 0.013,
    bassGain: 0.015,
    arpGain: 0.006,
    leadLen: 0.52,
    bassLen: 0.65,
    arpLen: 0.36,
    percPattern: ['_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_', '_'],
    leadNotes: [m(69), 0, m(72), 0, m(76), 0, m(74), m(72), m(71), 0, m(67), 0, m(69), 0, 0, 0],
    bassNotes: [m(45), 0, 0, 0, m(41), 0, 0, 0, m(43), 0, 0, 0, m(45), 0, 0, 0],
    arpNotes: [m(64), m(69), m(71), m(76), m(65), m(69), m(72), m(76), m(62), m(67), m(71), m(74), m(64), m(69), m(72), m(76)],
  },
};

const PENTATONIC_RATIOS = [0.891, 0.944, 1.0, 1.059, 1.122, 1.189, 1.26, 1.335] as const;

function hashCardPitchSeed(cardId: string, salt = ''): number {
  let h = 2166136261;
  const s = `${cardId}:${salt}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function resolveBossTierForAudio(bossId?: BossId): 'shallow' | 'mid' | 'deep' {
  if (!bossId) return 'shallow';
  if (bossId === 'boss_3' || bossId === 'boss_10' || bossId === 'boss_11' || bossId === 'boss_12') {
    return 'deep';
  }
  if (bossId === 'boss_6' || bossId === 'boss_7' || bossId === 'boss_8' || bossId === 'boss_9') {
    return 'mid';
  }
  return 'shallow';
}

/**
 * Pure Web Audio synthesizer for JOI SIMULATOR:
 * - 10 distinct multi-voice scene BGM tracks (S0 Library/Flowers, Prep, Shallow/Mid/Deep Battle, 22:00 Supply, Codex, Victory, Defeat)
 * - 10 WeaponSvgKind x 6 ImpactCrestKind x 186-card differentiated SFX synthesis
 * Zero external audio file fetches; gracefully no-ops when AudioContext is unavailable.
 */
export class BattleAudioSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private disposed = false;
  private bgmVolume = 0.7;
  private sfxVolume = 0.85;
  private bgmDuckFactor = 1;
  private duckTimer: number | null = null;
  private activeNodes = new Set<AudioNode>();
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmScene: BgmSceneId = 's0_library';
  private customCtxFactory: (() => AudioContext | null) | null;
  private sfxHistory: string[] = [];

  constructor(opts?: { audioContextFactory?: () => AudioContext | null }) {
    this.customCtxFactory = opts?.audioContextFactory ?? null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  private recordSfx(sig: string): void {
    this.sfxHistory.push(sig);
    if (this.sfxHistory.length > 300) {
      this.sfxHistory.shift();
    }
  }

  public getCurrentBgmScene(): BgmSceneId {
    return this.bgmScene;
  }

  public getLastSfxSignature(): string {
    return this.sfxHistory[this.sfxHistory.length - 1] ?? '';
  }

  public getSfxHistory(): readonly string[] {
    return this.sfxHistory;
  }

  public getSceneTrackInfo(scene: BgmSceneId = this.bgmScene): {
    scene: BgmSceneId;
    stepMs: number;
    leadWave: OscillatorType;
    bassWave: OscillatorType;
    signature: string;
  } {
    const cfg = BGM_SCENES[scene];
    return {
      scene,
      stepMs: cfg.stepMs,
      leadWave: cfg.leadWave,
      bassWave: cfg.bassWave,
      signature: `${scene}|${cfg.stepMs}|${cfg.leadWave}/${cfg.bassWave}|${cfg.leadNotes.slice(0, 6).join(',')}`,
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0');
      }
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

  public setBgmScene(scene: BgmSceneId): void {
    if (this.bgmScene === scene) return;
    this.bgmScene = scene;
    this.bgmStep = 0;
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      this.stopBgm();
      this.startBgm(scene);
    }
  }

  public duckBgm(durationMs = 1400): void {
    this.bgmDuckFactor = 0.35;
    if (this.duckTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.duckTimer);
    }
    if (typeof window !== 'undefined') {
      this.duckTimer = window.setTimeout(() => {
        this.bgmDuckFactor = 1;
        this.duckTimer = null;
      }, Math.max(200, durationMs));
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.disposed || this.muted) return null;
    try {
      if (!this.ctx) {
        if (this.customCtxFactory) {
          this.ctx = this.customCtxFactory();
        } else if (typeof window !== 'undefined') {
          const win = window as unknown as {
            AudioContext?: AudioCtor;
            webkitAudioContext?: AudioCtor;
          };
          const Ctor = win.AudioContext || win.webkitAudioContext;
          if (!Ctor) return null;
          this.ctx = new Ctor();
        }
      }
      if (!this.ctx) return null;
      if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getOrCreateNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer) return this.noiseBuffer;
    if (typeof ctx.createBuffer !== 'function' || typeof ctx.sampleRate !== 'number') return null;
    try {
      const len = Math.max(1024, Math.floor(ctx.sampleRate * 0.35));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    } catch {
      return null;
    }
  }

  private scheduleBgmPulse(): void {
    if (this.disposed || this.muted || this.bgmVolume <= 0.001) return;
    const cfg = BGM_SCENES[this.bgmScene];
    const step = this.bgmStep % cfg.leadNotes.length;
    this.bgmStep += 1;
    const volScale = this.bgmVolume * this.bgmDuckFactor;

    const lead = cfg.leadNotes[step];
    if (lead > 0) {
      this.toneRaw(lead, lead * 1.003, cfg.leadLen, cfg.leadWave, cfg.leadGain * volScale, 0);
    }
    const bass = cfg.bassNotes[step % cfg.bassNotes.length];
    if (bass > 0) {
      this.toneRaw(bass, bass, cfg.bassLen, cfg.bassWave, cfg.bassGain * volScale, 0);
    }
    const arp = cfg.arpNotes[step % cfg.arpNotes.length];
    if (arp > 0 && step % 2 === 1) {
      this.toneRaw(arp, arp, cfg.arpLen, cfg.arpWave, cfg.arpGain * volScale, 0.02);
    }

    const perc = cfg.percPattern[step % cfg.percPattern.length];
    if (perc === 'K') {
      this.toneRaw(115, 42, 0.085, 'sine', 0.016 * volScale, 0);
    } else if (perc === 'S') {
      this.noiseRaw(0.065, 'bandpass', 1800, 1.4, 0.011 * volScale, 0);
    } else if (perc === 'H') {
      this.noiseRaw(0.028, 'highpass', 5400, 1.1, 0.006 * volScale, 0);
    }
  }

  public startBgm(scene?: BgmSceneId): void {
    if (scene) {
      this.bgmScene = scene;
    }
    if (this.disposed || this.muted || this.bgmVolume <= 0.001 || typeof window === 'undefined') return;
    if (this.bgmTimer !== null) return;
    this.ensureCtx();
    const cfg = BGM_SCENES[this.bgmScene];
    this.scheduleBgmPulse();
    this.bgmTimer = window.setInterval(() => {
      this.scheduleBgmPulse();
    }, cfg.stepMs);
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

  private filterTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    filterType: BiquadFilterType,
    filterFreqStart: number,
    filterFreqEnd: number,
    qVal: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const effGain = gainPeak * this.sfxVolume;
    if (effGain <= 0.0001) return;
    if (typeof ctx.createBiquadFilter !== 'function') {
      this.toneRaw(freqStart, freqEnd, durationSec, type, effGain, delaySec);
      return;
    }
    try {
      const startAt = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startAt);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startAt + durationSec);
      }
      filter.type = filterType;
      filter.Q.setValueAtTime(qVal, startAt);
      filter.frequency.setValueAtTime(filterFreqStart, startAt);
      if (filterFreqEnd !== filterFreqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), startAt + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(effGain, startAt + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.activeNodes.add(osc);
      osc.onended = () => {
        this.activeNodes.delete(osc);
        try {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors after disposal
        }
      };
      osc.start(startAt);
      osc.stop(startAt + durationSec + 0.02);
    } catch {
      // Non-blocking filter synth guard
    }
  }

  private fmTone(
    carrierFreq: number,
    modRatio: number,
    modDepthHz: number,
    durationSec: number,
    carrierType: OscillatorType = 'sine',
    gainPeak = 0.045,
    delaySec = 0
  ): void {
    if (this.sfxVolume <= 0.001) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const effGain = gainPeak * this.sfxVolume;
    if (effGain <= 0.0001) return;
    try {
      const startAt = ctx.currentTime + delaySec;
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const outGain = ctx.createGain();

      carrier.type = carrierType;
      carrier.frequency.setValueAtTime(carrierFreq, startAt);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(carrierFreq * modRatio, startAt);

      modGain.gain.setValueAtTime(modDepthHz, startAt);
      modGain.gain.exponentialRampToValueAtTime(1, startAt + durationSec);

      outGain.gain.setValueAtTime(0.0001, startAt);
      outGain.gain.linearRampToValueAtTime(effGain, startAt + 0.008);
      outGain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(outGain);
      outGain.connect(ctx.destination);

      this.activeNodes.add(carrier);
      this.activeNodes.add(mod);
      carrier.onended = () => {
        this.activeNodes.delete(carrier);
        this.activeNodes.delete(mod);
        try {
          mod.disconnect();
          modGain.disconnect();
          carrier.disconnect();
          outGain.disconnect();
        } catch {
          // Ignore cleanup errors
        }
      };
      mod.start(startAt);
      carrier.start(startAt);
      mod.stop(startAt + durationSec + 0.02);
      carrier.stop(startAt + durationSec + 0.02);
    } catch {
      this.tone(carrierFreq, carrierFreq, durationSec, carrierType, gainPeak, delaySec);
    }
  }

  private noiseRaw(
    durationSec: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    qVal: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || gainPeak <= 0.0001) return;
    const buf = this.getOrCreateNoiseBuffer(ctx);
    if (!buf || typeof ctx.createBufferSource !== 'function' || typeof ctx.createBiquadFilter !== 'function') {
      return;
    }
    try {
      const startAt = ctx.currentTime + delaySec;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      src.buffer = buf;
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, startAt);
      filter.Q.setValueAtTime(qVal, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.activeNodes.add(src);
      src.onended = () => {
        this.activeNodes.delete(src);
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };
      src.start(startAt);
      src.stop(startAt + durationSec + 0.02);
    } catch {
      // Non-blocking noise synth guard
    }
  }

  private noiseSfx(
    durationSec: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    qVal: number,
    gainPeak: number,
    delaySec = 0
  ): void {
    if (this.sfxVolume <= 0.001) return;
    this.noiseRaw(durationSec, filterType, filterFreq, qVal, gainPeak * this.sfxVolume, delaySec);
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
      gain.gain.linearRampToValueAtTime(gainPeak, startAt + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.activeNodes.add(osc);
      osc.onended = () => {
        this.activeNodes.delete(osc);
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
    if (this.duckTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes.clear();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      try {
        if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore AudioContext close errors
      }
    }
  }

  // ==================== Differentiated UI & Deck Cues ====================
  public playTap(): void {
    this.recordSfx('ui:tap');
    this.tone(540, 640, 0.055, 'triangle', 0.036);
  }

  public playCassetteSelect(): void {
    this.recordSfx('ui:cassette');
    this.noiseSfx(0.035, 'bandpass', 2400, 1.8, 0.032, 0);
    this.tone(240, 320, 0.07, 'square', 0.025, 0.02);
    this.tone(480, 640, 0.08, 'triangle', 0.038, 0.05);
  }

  public playTabSwitch(): void {
    this.recordSfx('ui:tab');
    this.tone(660, 880, 0.055, 'sine', 0.035, 0);
    this.tone(880, 1046.5, 0.06, 'triangle', 0.03, 0.035);
  }

  public playCarouselStep(): void {
    this.recordSfx('ui:carousel');
    this.noiseSfx(0.025, 'highpass', 3200, 1.0, 0.025, 0);
    this.tone(587.33, 783.99, 0.05, 'sine', 0.032, 0.01);
  }

  public playModalOpen(): void {
    this.recordSfx('ui:modal-open');
    this.tone(392.0, 523.25, 0.07, 'sine', 0.035, 0);
    this.tone(523.25, 783.99, 0.09, 'triangle', 0.035, 0.045);
  }

  public playModalClose(): void {
    this.recordSfx('ui:modal-close');
    this.tone(659.25, 440.0, 0.075, 'sine', 0.032, 0);
  }

  public playUpgradeChime(): void {
    this.recordSfx('ui:upgrade');
    this.fmTone(659.25, 2.0, 180, 0.14, 'triangle', 0.042, 0);
    this.fmTone(987.77, 2.5, 240, 0.2, 'sine', 0.048, 0.07);
  }

  public playDeviceSelect(): void {
    this.recordSfx('ui:device-select');
    this.tone(349.23, 523.25, 0.065, 'square', 0.028, 0);
    this.tone(698.46, 1046.5, 0.11, 'triangle', 0.04, 0.05);
  }

  public playSwap(): void {
    this.recordSfx('ui:swap');
    this.tone(392, 523.25, 0.08, 'sine', 0.045, 0);
    this.tone(523.25, 659.25, 0.09, 'sine', 0.045, 0.06);
  }

  public playSlotActivate(): void {
    this.recordSfx('combat:slot-default');
    this.tone(440, 493.88, 0.09, 'triangle', 0.04);
  }

  // ==================== 186-Card & 10-Weapon Combat Synthesis ====================
  public playCardCast(
    card: { id: string; archetype: Archetype; rarity: CardRarity },
    slotIdx = 0
  ): void {
    const spec = resolveCardVfxSpec(card.id);
    const ladder = [1.0, 1.122, 1.26, 1.335, 1.498, 1.682] as const;
    const p = ladder[Math.max(0, Math.min(5, slotIdx))];
    this.recordSfx(`cast:${card.archetype}:${card.rarity}:s${slotIdx}:${spec.primaryProp}`);

    switch (card.archetype) {
      case 'barrage':
        this.tone(520 * p, 690 * p, 0.055, 'square', 0.024, 0);
        this.tone(690 * p, 920 * p, 0.065, 'triangle', 0.032, 0.04);
        break;
      case 'echo':
        this.tone(440 * p, 587 * p, 0.085, 'sine', 0.035, 0);
        this.tone(587 * p, 494 * p, 0.08, 'sine', 0.026, 0.05);
        break;
      case 'amp':
        this.filterTone(320 * p, 640 * p, 0.11, 'sawtooth', 'lowpass', 700, 2400, 2.2, 0.034, 0);
        break;
      case 'guard':
        this.fmTone(480 * p, 2.0, 120, 0.1, 'sine', 0.034, 0);
        break;
    }
    if (card.rarity === 'high') {
      this.tone(987.77 * p, 1318.51 * p, 0.11, 'sine', 0.028, 0.055);
    }
  }

  private playWeaponSignature(
    weapon: WeaponSvgKind,
    p: number,
    high: boolean,
    suppressed: boolean
  ): void {
    const cutoffScale = suppressed ? 0.55 : 1.0;
    const gainScale = suppressed ? 0.72 : high ? 1.18 : 1.0;

    switch (weapon) {
      case 'rapid_rail_stream':
        this.filterTone(780 * p, 420 * p, 0.06, 'square', 'bandpass', 2200 * cutoffScale, 1200 * cutoffScale, 3.0, 0.036 * gainScale, 0);
        this.tone(920 * p, 610 * p, 0.055, 'square', 0.032 * gainScale, 0.042);
        this.tone(1140 * p, 780 * p, 0.075, 'triangle', 0.04 * gainScale, 0.084);
        break;
      case 'fan_card_barrage':
        this.noiseSfx(0.04, 'highpass', 3600 * cutoffScale, 1.4, 0.04 * gainScale, 0);
        this.tone(587.33 * p, 740 * p, 0.065, 'triangle', 0.038 * gainScale, 0.015);
        this.tone(740 * p, 987.77 * p, 0.08, 'sine', 0.038 * gainScale, 0.055);
        break;
      case 'helix_echo_ribbons':
        this.tone(493.88 * p, 659.25 * p, 0.12, 'sine', 0.044 * gainScale, 0);
        this.tone(498.5 * p, 665.0 * p, 0.13, 'triangle', 0.032 * gainScale, 0.015);
        this.tone(740 * p, 987.77 * p, 0.14, 'sine', 0.028 * gainScale, 0.085);
        break;
      case 'resonance_mandala_arc':
        this.fmTone(392 * p, 2.5, 320 * cutoffScale, 0.16, 'triangle', 0.048 * gainScale, 0);
        this.tone(196 * p, 147 * p, 0.14, 'sine', 0.046 * gainScale, 0.02);
        break;
      case 'prism_hyper_lance':
        this.filterTone(660 * p, 1320 * p, 0.13, 'sawtooth', 'bandpass', 2600 * cutoffScale, 900 * cutoffScale, 4.5, 0.046 * gainScale, 0);
        this.tone(1318.5 * p, 1760 * p, 0.12, 'sine', 0.036 * gainScale, 0.05);
        break;
      case 'orbital_comet_drop':
        this.tone(1180 * p, 240 * p, 0.11, 'sine', 0.042 * gainScale, 0);
        this.tone(124 * p, 48, 0.18, 'triangle', 0.068 * gainScale, 0.09);
        this.noiseSfx(0.14, 'lowpass', 780 * cutoffScale, 1.2, 0.05 * gainScale, 0.09);
        break;
      case 'zig_volt_lightning':
        this.noiseSfx(0.055, 'highpass', 4200 * cutoffScale, 2.0, 0.044 * gainScale, 0);
        this.tone(880 * p, 1244 * p, 0.045, 'sawtooth', 0.032 * gainScale, 0.01);
        this.tone(622 * p, 1480 * p, 0.055, 'square', 0.032 * gainScale, 0.05);
        this.tone(1046 * p, 784 * p, 0.08, 'triangle', 0.036 * gainScale, 0.095);
        break;
      case 'scissor_x_cleave':
        this.noiseSfx(0.06, 'bandpass', 2800 * cutoffScale, 2.4, 0.046 * gainScale, 0);
        this.tone(740 * p, 415 * p, 0.075, 'sawtooth', 0.036 * gainScale, 0);
        this.noiseSfx(0.065, 'bandpass', 3200 * cutoffScale, 2.4, 0.048 * gainScale, 0.058);
        this.tone(880 * p, 523 * p, 0.085, 'triangle', 0.042 * gainScale, 0.058);
        break;
      case 'glacial_spear_counter':
        this.noiseSfx(0.05, 'highpass', 4800 * cutoffScale, 1.6, 0.038 * gainScale, 0);
        this.fmTone(784 * p, 3.0, 260, 0.14, 'sine', 0.044 * gainScale, 0.015);
        this.tone(1174.66 * p, 1567.98 * p, 0.15, 'sine', 0.038 * gainScale, 0.065);
        break;
      case 'supernova_crystal_burst':
        this.tone(146.83 * p, 58, 0.2, 'sawtooth', 0.05 * gainScale, 0);
        this.fmTone(523.25 * p, 2.0, 380 * cutoffScale, 0.18, 'triangle', 0.048 * gainScale, 0.02);
        this.tone(783.99 * p, 1046.5 * p, 0.19, 'sine', 0.044 * gainScale, 0.08);
        this.tone(1046.5 * p, 1567.98 * p, 0.22, 'sine', 0.04 * gainScale, 0.13);
        break;
    }
  }

  private playImpactCrestTail(crest: ImpactCrestKind, p: number, dmg: number, suppressed: boolean): void {
    const heavyGain = Math.min(0.062, 0.028 + Math.min(180, dmg) * 0.00018) * (suppressed ? 0.6 : 1);
    switch (crest) {
      case 'starburst_8':
        this.tone(880 * p, 1174.66 * p, 0.09, 'sine', heavyGain * 0.72, 0.11);
        break;
      case 'hex_shatter':
        this.noiseSfx(0.07, 'bandpass', 2400, 2.2, heavyGain * 0.75, 0.1);
        break;
      case 'sonic_ripples':
        this.tone(659.25 * p, 523.25 * p, 0.12, 'sine', heavyGain * 0.68, 0.11);
        break;
      case 'cross_slash_x':
        this.tone(330 * p, 165 * p, 0.1, 'triangle', heavyGain * 0.78, 0.09);
        break;
      case 'danmaku_firework':
        this.tone(987.77 * p, 1318.51 * p, 0.075, 'square', heavyGain * 0.45, 0.1);
        break;
      case 'crown_nova':
        this.fmTone(1046.5 * p, 1.5, 160, 0.16, 'sine', heavyGain * 0.72, 0.11);
        break;
    }
  }

  public playCardAttack(
    card: { id: string; archetype: Archetype; rarity: CardRarity },
    opts: { dmg?: number; highlight?: boolean; suppressed?: boolean } = {}
  ): void {
    const spec = resolveCardVfxSpec(card.id);
    const dmg = opts.dmg ?? 16;
    const highlight = Boolean(opts.highlight || card.rarity === 'high');
    const suppressed = Boolean(opts.suppressed);
    const h = hashCardPitchSeed(card.id, spec.primaryProp);
    const p = PENTATONIC_RATIOS[h % PENTATONIC_RATIOS.length];

    this.recordSfx(`atk:${spec.weaponSvgKind}:${spec.impactCrestKind}:r${h % PENTATONIC_RATIOS.length}:${highlight ? 'hi' : 'nm'}${suppressed ? ':sup' : ''}`);
    this.playWeaponSignature(spec.weaponSvgKind, p, highlight, suppressed);
    this.playImpactCrestTail(spec.impactCrestKind, p, dmg, suppressed);

    if (highlight && !suppressed) {
      this.tone(987.77 * p, 1318.51 * p, 0.13, 'sine', 0.036, 0.095);
    }
  }

  public playHit(isHighlight = false): void {
    this.recordSfx(`atk:fallback:${isHighlight ? 'hi' : 'nm'}`);
    if (isHighlight) {
      this.tone(523.25, 783.99, 0.14, 'triangle', 0.06, 0);
      this.tone(783.99, 987.77, 0.12, 'sine', 0.05, 0.06);
    } else {
      this.tone(330, 440, 0.09, 'triangle', 0.045, 0);
    }
  }

  public playBarrageVolley(opts: { hitsCount?: number; barrageTotal?: number; fromDevice02?: boolean; cardId?: string } = {}): void {
    const hits = Math.max(2, Math.min(4, opts.hitsCount ?? 2));
    const total = opts.barrageTotal ?? 1;
    const echo = Boolean(opts.fromDevice02);
    const baseRatio = 1 + (total % 5) * 0.06;
    this.recordSfx(`barrage:h${hits}:t${total % 5}:${echo ? 'echo' : 'std'}`);
    for (let i = 0; i < hits; i += 1) {
      const f0 = (680 + i * 130) * baseRatio;
      const f1 = f0 * 1.24;
      this.tone(f0, f1, 0.048, echo ? 'triangle' : 'square', echo ? 0.038 : 0.028, i * 0.042);
      if (echo && i === hits - 1) {
        this.tone(f1 * 1.25, f1 * 1.5, 0.09, 'sine', 0.034, (i + 1) * 0.044);
      }
    }
  }

  public playEchoRetrigger(): void {
    this.recordSfx('echo:retrigger');
    this.tone(587.33, 659.25, 0.1, 'sine', 0.045, 0);
    this.tone(659.25, 880, 0.12, 'sine', 0.035, 0.065);
    this.fmTone(880, 1.5, 140, 0.14, 'triangle', 0.03, 0.11);
  }

  public playFinisherDouble(): void {
    this.recordSfx('echo:finisher');
    this.tone(523.25, 587.33, 0.11, 'triangle', 0.055, 0);
    this.tone(659.25, 783.99, 0.12, 'triangle', 0.055, 0.07);
    this.tone(783.99, 1046.5, 0.2, 'sine', 0.065, 0.14);
  }

  public playShieldGain(): void {
    this.recordSfx('guard:shield-gain');
    this.fmTone(440, 2.0, 120, 0.1, 'sine', 0.042, 0);
    this.tone(523.25, 659.25, 0.11, 'triangle', 0.04, 0.055);
  }

  public playGuardPierce(dmg = 14): void {
    const p = dmg >= 28 ? 1.15 : 1.0;
    this.recordSfx(`guard:pierce:${dmg >= 28 ? 'hi' : 'nm'}`);
    this.noiseSfx(0.045, 'highpass', 4200, 1.8, 0.035, 0);
    this.tone(740 * p, 1174.66 * p, 0.1, 'triangle', 0.048, 0.015);
  }

  public playGuardBurst(stacks = 1): void {
    this.recordSfx(`guard:burst:s${stacks}`);
    this.noiseSfx(0.11, 'bandpass', 2200, 1.6, 0.05, 0);
    this.fmTone(523.25, 2.5, 340, 0.16, 'triangle', 0.052, 0.02);
    this.tone(783.99, 1318.51, 0.22, 'sine', 0.06, 0.1);
  }

  public playGuardReflect(): void {
    this.recordSfx('guard:reflect');
    this.tone(493.88, 740, 0.11, 'triangle', 0.055, 0);
    this.fmTone(740, 2.0, 220, 0.15, 'sine', 0.048, 0.055);
  }

  public playArmorShatter(): void {
    this.recordSfx('combat:armor-shatter');
    this.noiseSfx(0.14, 'bandpass', 1800, 1.2, 0.06, 0);
    this.tone(220, 110, 0.14, 'sawtooth', 0.06, 0);
    this.fmTone(587.33, 2.5, 360, 0.22, 'triangle', 0.065, 0.06);
  }

  public playFlashbackCutin(): void {
    this.recordSfx('combat:flashback-cutin');
    this.duckBgm(1600);
    this.fmTone(523.25, 2.0, 200, 0.14, 'sine', 0.048, 0);
    this.tone(659.25, 783.99, 0.14, 'triangle', 0.048, 0.07);
    this.tone(783.99, 1046.5, 0.2, 'sine', 0.055, 0.14);
  }

  public playPhoneNotify(): void {
    this.recordSfx('ui:phone-notify');
    this.tone(880, 987.77, 0.08, 'sine', 0.05, 0);
    this.tone(1174.66, 1318.51, 0.13, 'triangle', 0.055, 0.09);
  }

  public playBossSuppress(): void {
    this.recordSfx('boss:suppress:boss_1');
    this.filterTone(440, 196, 0.2, 'triangle', 'lowpass', 1600, 420, 2.0, 0.048, 0);
    this.noiseSfx(0.12, 'bandpass', 2400, 2.0, 0.032, 0.02);
  }

  public playBossWarning(bossId?: BossId): void {
    const tier = resolveBossTierForAudio(bossId);
    this.recordSfx(`boss:warn:${tier}`);
    if (tier === 'deep') {
      this.tone(196, 164.81, 0.16, 'sawtooth', 0.048, 0);
      this.tone(293.66, 233.08, 0.14, 'square', 0.032, 0.07);
    } else if (tier === 'mid') {
      this.tone(440, 392, 0.08, 'square', 0.034, 0);
      this.tone(440, 392, 0.08, 'square', 0.034, 0.095);
    } else {
      this.tone(293.66, 261.63, 0.14, 'sawtooth', 0.04, 0);
    }
  }

  public playBossDisruptionHit(bossId?: BossId): void {
    const tier = resolveBossTierForAudio(bossId);
    this.recordSfx(`boss:hit:${tier}`);
    if (tier === 'deep') {
      this.noiseSfx(0.14, 'lowpass', 640, 1.5, 0.055, 0);
      this.tone(164.81, 78, 0.24, 'sawtooth', 0.055, 0);
    } else if (tier === 'mid') {
      this.noiseSfx(0.09, 'bandpass', 1400, 2.0, 0.042, 0);
      this.tone(261.63, 146.83, 0.18, 'square', 0.042, 0);
    } else {
      this.tone(220, 130, 0.18, 'sawtooth', 0.045, 0);
    }
  }

  public playVictory(): void {
    this.recordSfx('end:victory');
    this.duckBgm(1500);
    this.tone(523.25, 523.25, 0.14, 'triangle', 0.05, 0);
    this.tone(659.25, 659.25, 0.16, 'triangle', 0.055, 0.1);
    this.tone(783.99, 1046.5, 0.26, 'sine', 0.06, 0.2);
  }

  public playDefeat(): void {
    this.recordSfx('end:defeat');
    this.duckBgm(1500);
    this.tone(329.63, 277.18, 0.16, 'triangle', 0.04, 0);
    this.tone(277.18, 220, 0.22, 'sine', 0.04, 0.12);
  }
}
