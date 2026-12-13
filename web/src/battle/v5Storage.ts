import type { BossId, CardSkin } from './battleTypes.ts';

const PROFILE_STORAGE_KEY = 'joi_simulator_v5_profile_v1';

export type FlashbackPreference = 'highlight' | 'compact' | 'off';

export interface V5Settings {
  skin: CardSkin;
  highRefresh: boolean;
  reducedMotion: boolean;
  flashbackMode: FlashbackPreference;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export interface V5TowerClearEntry {
  floor: number;
  bossId: BossId;
  totalDmg: number;
}

export interface V5ProfileState {
  settings: V5Settings;
  highestFloor: number;
  encounteredCardIds: string[];
  recentClears: V5TowerClearEntry[];
  savedRun: unknown | null;
}

const DEFAULT_ENCOUNTERED = [
  'story_08',
  'story_04',
  'story_02',
  'story_01',
] as const;

export function createDefaultV5Profile(): V5ProfileState {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    settings: {
      skin: 'library',
      highRefresh: true,
      reducedMotion: prefersReduced,
      flashbackMode: 'highlight',
      bgmVolume: 70,
      sfxVolume: 85,
      muted: false,
    },
    highestFloor: 0,
    encounteredCardIds: [...DEFAULT_ENCOUNTERED],
    recentClears: [],
    savedRun: null,
  };
}

export function loadV5Profile(): V5ProfileState {
  const def = createDefaultV5Profile();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<V5ProfileState>;
    const s = parsed.settings;
    return {
      settings: {
        skin: s?.skin === 'flowers' ? 'flowers' : 'library',
        highRefresh: typeof s?.highRefresh === 'boolean' ? s.highRefresh : def.settings.highRefresh,
        reducedMotion:
          typeof s?.reducedMotion === 'boolean' ? s.reducedMotion : def.settings.reducedMotion,
        flashbackMode:
          s?.flashbackMode === 'compact' || s?.flashbackMode === 'off'
            ? s.flashbackMode
            : 'highlight',
        bgmVolume:
          typeof s?.bgmVolume === 'number' ? Math.max(0, Math.min(100, Math.round(s.bgmVolume))) : 70,
        sfxVolume:
          typeof s?.sfxVolume === 'number' ? Math.max(0, Math.min(100, Math.round(s.sfxVolume))) : 85,
        muted: Boolean(s?.muted),
      },
      highestFloor:
        typeof parsed.highestFloor === 'number' && Number.isFinite(parsed.highestFloor)
          ? Math.max(0, Math.floor(parsed.highestFloor))
          : 0,
      encounteredCardIds: Array.isArray(parsed.encounteredCardIds)
        ? Array.from(new Set(parsed.encounteredCardIds.filter((x) => typeof x === 'string')))
        : [...DEFAULT_ENCOUNTERED],
      recentClears: Array.isArray(parsed.recentClears)
        ? parsed.recentClears.slice(-6)
        : [],
      savedRun: parsed.savedRun ?? null,
    };
  } catch {
    return def;
  }
}

export function saveV5Profile(profile: V5ProfileState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota / private browsing storage restrictions
  }
}

export function resetV5Profile(): V5ProfileState {
  const fresh = createDefaultV5Profile();
  saveV5Profile(fresh);
  return fresh;
}
