import type { ActiveRunState, SaveEnvelopeV1 } from '../types/game';
import { PACK_VERSION } from './contentCatalog';

const STORAGE_KEY = 'joi_radio_zzz_save_v1';

export function createEmptySave(): SaveEnvelopeV1 {
  return {
    format: 'joi-sim-save-v1',
    packVersion: PACK_VERSION,
    savedAt: new Date().toISOString(),
    activeRun: null,
    unlockedQuoteIds: [],
    runHistory: [],
  };
}

export function loadLocalSave(): SaveEnvelopeV1 {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySave();
    const parsed = JSON.parse(raw) as Partial<SaveEnvelopeV1>;
    if (parsed.format !== 'joi-sim-save-v1') return createEmptySave();
    return {
      format: 'joi-sim-save-v1',
      packVersion: parsed.packVersion || PACK_VERSION,
      savedAt: parsed.savedAt || new Date().toISOString(),
      activeRun: parsed.activeRun || null,
      unlockedQuoteIds: Array.isArray(parsed.unlockedQuoteIds) ? parsed.unlockedQuoteIds : [],
      runHistory: Array.isArray(parsed.runHistory) ? parsed.runHistory : [],
    };
  } catch {
    return createEmptySave();
  }
}

export function persistLocalSave(envelope: SaveEnvelopeV1): SaveEnvelopeV1 {
  const updated: SaveEnvelopeV1 = {
    ...envelope,
    packVersion: PACK_VERSION,
    savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return updated;
}

export function encodeSaveCode(envelope: SaveEnvelopeV1): string {
  const json = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeSaveCode(code: string): SaveEnvelopeV1 {
  const trimmed = code.trim();
  if (!trimmed) {
    throw new Error('存档码不能为空');
  }
  // Support raw JSON pasted into the same box for convenience
  if (trimmed.startsWith('{')) {
    return validateSaveEnvelope(JSON.parse(trimmed));
  }
  const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  return validateSaveEnvelope(JSON.parse(json));
}

export function validateSaveEnvelope(raw: unknown): SaveEnvelopeV1 {
  if (!raw || typeof raw !== 'object') {
    throw new Error('存档格式无效');
  }
  const obj = raw as Partial<SaveEnvelopeV1>;
  if (obj.format !== 'joi-sim-save-v1') {
    throw new Error('不兼容的存档版本（需要 joi-sim-save-v1）');
  }
  if (obj.activeRun && typeof obj.activeRun === 'object') {
    const ar = obj.activeRun as Partial<ActiveRunState>;
    if (!ar.runSeed || !Array.isArray(ar.slots) || typeof ar.week !== 'number') {
      throw new Error('存档内进行中对局数据结构损坏');
    }
  }
  return {
    format: 'joi-sim-save-v1',
    packVersion: obj.packVersion || PACK_VERSION,
    savedAt: obj.savedAt || new Date().toISOString(),
    activeRun: (obj.activeRun as ActiveRunState | null) || null,
    unlockedQuoteIds: Array.isArray(obj.unlockedQuoteIds)
      ? Array.from(new Set(obj.unlockedQuoteIds.map(String)))
      : [],
    runHistory: Array.isArray(obj.runHistory) ? obj.runHistory : [],
  };
}
