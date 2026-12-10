import {
  ALL_BATTLE_CARD_IDS,
  ALL_DEVICE_IDS,
  ALL_STARTER_PACK_IDS,
  ARCHETYPES,
  BASE_4_CARDS,
  BATTLE_CARD_BY_ID,
  STARTER_PACKS,
} from './battleData.ts';
import { simulateBattle } from './battleEngine.ts';
import type {
  Archetype,
  BattleCardId,
  BattleSimulationResult,
  BossId,
  DeviceId,
  Formation,
  StarterPackId,
} from './battleTypes.ts';

export type RunPhase =
  | 'start_draft'
  | 'prep_night1'
  | 'battle_night1'
  | 'night1_defeat'
  | 'night1_victory'
  | 'post_night1_draft'
  | 'prep_night2'
  | 'battle_night2'
  | 'night2_defeat'
  | 'night2_victory'
  | 'post_night2_draft'
  | 'prep_night3'
  | 'battle_night3'
  | 'night3_defeat'
  | 'run_victory';

export interface RunSnapshot {
  formation: Formation;
  upgrades: Record<string, number>;
  devices: DeviceId[];
  prngCursor: number;
}

export interface DraftOffers {
  dominantArch: Archetype;
  cardOffers: BattleCardId[];
  deviceOffers: DeviceId[];
}

export type DraftCardChoice =
  | { kind: 'swap'; cardId: BattleCardId; replaceSlotIndex: number }
  | { kind: 'upgrade'; cardId: BattleCardId };

export interface ApplyDraftChoiceInput {
  cardChoice: DraftCardChoice;
  deviceId: DeviceId;
}

export interface BattleRunState {
  seed: number;
  prngCursor: number;
  phase: RunPhase;
  night: 1 | 2 | 3;
  chosenPackId: StarterPackId | null;
  packOffers: StarterPackId[];
  formation: Formation;
  upgrades: Record<string, number>;
  devices: DeviceId[];
  draftOffers: DraftOffers | null;
  draftNextCursor: number;
  night1Snapshot: RunSnapshot | null;
  night2Snapshot: RunSnapshot | null;
  lastResult: BattleSimulationResult | null;
}

export interface SeededPrng {
  next(): number;
  int(maxExclusive: number): number;
  shuffle<T>(arr: readonly T[]): T[];
  getCursor(): number;
}

export function normalizeSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const u = Math.floor(Math.abs(seed)) >>> 0;
    if (u === 0) return 202612;
    if (u >= 100000 && u <= 999999) return u;
    return (u % 900000) + 100000;
  }
  return (Date.now() % 900000) + 100000;
}

export function createSeededPrng(seed: number, initialCursor = 0): SeededPrng {
  let a = seed >>> 0;
  let cursor = 0;

  const next = (): number => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    cursor += 1;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < initialCursor; i++) {
    next();
  }

  return {
    next,
    int(maxExclusive: number): number {
      if (maxExclusive <= 0) return 0;
      return Math.floor(next() * maxExclusive);
    },
    shuffle<T>(arr: readonly T[]): T[] {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    getCursor(): number {
      return cursor;
    },
  };
}

export function rollStarterPackOffers(prng: SeededPrng): StarterPackId[] {
  return prng.shuffle(ALL_STARTER_PACK_IDS).slice(0, 3);
}

export function rollCardOffers(
  formation: readonly BattleCardId[],
  prng: SeededPrng
): { offers: BattleCardId[]; dominantArch: Archetype } {
  const ownedSet = new Set<BattleCardId>(formation);
  const unowned = ALL_BATTLE_CARD_IDS.filter((id) => !ownedSet.has(id));

  const counts: Record<Archetype, number> = {
    barrage: 0,
    echo: 0,
    amp: 0,
    guard: 0,
  };
  for (const id of formation) {
    counts[BATTLE_CARD_BY_ID[id].archetype] += 1;
  }

  const maxCount = Math.max(...Object.values(counts));
  const topArchetypes = ARCHETYPES.filter((a) => counts[a] === maxCount);

  // Round 4 non-blocking contract: consume 0 PRNG calls when strictly single-peaked
  const dominantArch: Archetype =
    topArchetypes.length === 1
      ? topArchetypes[0]
      : topArchetypes[prng.int(topArchetypes.length)];

  const sameArchPool = prng.shuffle(
    unowned.filter((id) => BATTLE_CARD_BY_ID[id].archetype === dominantArch)
  );
  const otherPool = prng.shuffle(
    unowned.filter((id) => BATTLE_CARD_BY_ID[id].archetype !== dominantArch)
  );

  const offers: BattleCardId[] = [];
  if (sameArchPool.length > 0) {
    offers.push(sameArchPool.shift()!);
  }
  const remainder = prng.shuffle([...sameArchPool, ...otherPool]);
  while (offers.length < 3 && remainder.length > 0) {
    offers.push(remainder.shift()!);
  }

  return { offers, dominantArch };
}

export function rollDeviceOffers(
  ownedDevices: readonly DeviceId[],
  prng: SeededPrng
): DeviceId[] {
  const ownedSet = new Set<DeviceId>(ownedDevices);
  const available = ALL_DEVICE_IDS.filter((id) => !ownedSet.has(id));
  return prng.shuffle(available).slice(0, 3);
}

export function createNewRun(rawSeed?: number): BattleRunState {
  const seed = normalizeSeed(rawSeed);
  const prng = createSeededPrng(seed, 0);
  const packOffers = rollStarterPackOffers(prng);

  return {
    seed,
    prngCursor: prng.getCursor(),
    phase: 'start_draft',
    night: 1,
    chosenPackId: null,
    packOffers,
    formation: [...BASE_4_CARDS, ...STARTER_PACKS[packOffers[0]].addCards] as Formation,
    upgrades: {},
    devices: [],
    draftOffers: null,
    draftNextCursor: prng.getCursor(),
    night1Snapshot: null,
    night2Snapshot: null,
    lastResult: null,
  };
}

export function chooseStarterPack(
  state: BattleRunState,
  packId: StarterPackId
): BattleRunState {
  if (state.phase !== 'start_draft') {
    throw new Error(`Cannot choose starter pack in phase "${state.phase}"`);
  }
  if (!state.packOffers.includes(packId)) {
    throw new Error(`Starter pack "${packId}" was not offered in this run`);
  }
  const pack = STARTER_PACKS[packId];
  const formation = [...BASE_4_CARDS, ...pack.addCards] as Formation;

  return {
    ...state,
    chosenPackId: packId,
    phase: 'prep_night1',
    night: 1,
    formation,
    upgrades: {},
    devices: [],
    lastResult: null,
  };
}

export function swapRunSlots(
  state: BattleRunState,
  idxA: number,
  idxB: number
): BattleRunState {
  if (
    state.phase !== 'prep_night1' &&
    state.phase !== 'prep_night2' &&
    state.phase !== 'prep_night3'
  ) {
    throw new Error(`Cannot swap slots in phase "${state.phase}"`);
  }
  if (
    !Number.isInteger(idxA) ||
    !Number.isInteger(idxB) ||
    idxA < 0 ||
    idxA > 5 ||
    idxB < 0 ||
    idxB > 5
  ) {
    throw new Error(`Slot index out of range: ${idxA}, ${idxB}`);
  }
  if (idxA === idxB) return state;
  const nextFormation = [...state.formation] as Formation;
  [nextFormation[idxA], nextFormation[idxB]] = [
    nextFormation[idxB],
    nextFormation[idxA],
  ];
  return {
    ...state,
    formation: nextFormation,
  };
}

export function startNightBattle(state: BattleRunState): BattleRunState {
  if (
    state.phase !== 'prep_night1' &&
    state.phase !== 'prep_night2' &&
    state.phase !== 'prep_night3'
  ) {
    throw new Error(`Cannot start battle in phase "${state.phase}"`);
  }
  const bossId: BossId =
    state.night === 1 ? 'boss_1' : state.night === 2 ? 'boss_2' : 'boss_3';
  const result = simulateBattle({
    formation: state.formation,
    bossId,
    devices: state.devices,
    upgrades: state.upgrades,
  });
  const nextPhase: RunPhase =
    state.night === 1
      ? 'battle_night1'
      : state.night === 2
        ? 'battle_night2'
        : 'battle_night3';

  return {
    ...state,
    phase: nextPhase,
    lastResult: result,
  };
}

export function completeNightBattle(state: BattleRunState): BattleRunState {
  if (!state.lastResult) {
    throw new Error('Cannot complete battle without lastResult');
  }
  const win = state.lastResult.win;

  if (state.phase === 'battle_night1') {
    if (!win) {
      return { ...state, phase: 'night1_defeat' };
    }
    const snap1: RunSnapshot = {
      formation: [...state.formation] as Formation,
      upgrades: { ...state.upgrades },
      devices: [...state.devices],
      prngCursor: state.prngCursor,
    };
    return {
      ...state,
      phase: 'night1_victory',
      night1Snapshot: snap1,
    };
  }

  if (state.phase === 'battle_night2') {
    if (!win) {
      return { ...state, phase: 'night2_defeat' };
    }
    const snap2: RunSnapshot = {
      formation: [...state.formation] as Formation,
      upgrades: { ...state.upgrades },
      devices: [...state.devices],
      prngCursor: state.prngCursor,
    };
    return {
      ...state,
      phase: 'night2_victory',
      night2Snapshot: snap2,
    };
  }

  if (state.phase === 'battle_night3') {
    return {
      ...state,
      phase: win ? 'run_victory' : 'night3_defeat',
    };
  }

  return state;
}

export function retryNightPrep(state: BattleRunState): BattleRunState {
  if (state.phase === 'night1_defeat') {
    return { ...state, phase: 'prep_night1', lastResult: null };
  }
  if (state.phase === 'night2_defeat') {
    return { ...state, phase: 'prep_night2', lastResult: null };
  }
  if (state.phase === 'night3_defeat') {
    return { ...state, phase: 'prep_night3', lastResult: null };
  }
  throw new Error(`Cannot retry prep from phase "${state.phase}"`);
}

function buildDraftOffersFromSnapshot(
  seed: number,
  snapshot: RunSnapshot
): { offers: DraftOffers; nextCursor: number } {
  const prng = createSeededPrng(seed, snapshot.prngCursor);
  const { offers: cardOffers, dominantArch } = rollCardOffers(
    snapshot.formation,
    prng
  );
  const deviceOffers = rollDeviceOffers(snapshot.devices, prng);
  return {
    offers: { dominantArch, cardOffers, deviceOffers },
    nextCursor: prng.getCursor(),
  };
}

export function enterPostNightDraft(state: BattleRunState): BattleRunState {
  if (state.phase === 'night1_victory') {
    if (!state.night1Snapshot) {
      throw new Error('Missing night1Snapshot');
    }
    const { offers, nextCursor } = buildDraftOffersFromSnapshot(
      state.seed,
      state.night1Snapshot
    );
    return {
      ...state,
      phase: 'post_night1_draft',
      draftOffers: offers,
      draftNextCursor: nextCursor,
      lastResult: null,
    };
  }
  if (state.phase === 'night2_victory') {
    if (!state.night2Snapshot) {
      throw new Error('Missing night2Snapshot');
    }
    const { offers, nextCursor } = buildDraftOffersFromSnapshot(
      state.seed,
      state.night2Snapshot
    );
    return {
      ...state,
      phase: 'post_night2_draft',
      draftOffers: offers,
      draftNextCursor: nextCursor,
      lastResult: null,
    };
  }
  throw new Error(`Cannot enter post-night draft from phase "${state.phase}"`);
}

export function applyDraftReward(
  state: BattleRunState,
  input: ApplyDraftChoiceInput
): BattleRunState {
  if (
    state.phase !== 'post_night1_draft' &&
    state.phase !== 'post_night2_draft'
  ) {
    throw new Error(`Cannot apply draft reward in phase "${state.phase}"`);
  }
  const snap =
    state.phase === 'post_night1_draft'
      ? state.night1Snapshot
      : state.night2Snapshot;
  const offers = state.draftOffers;
  if (!snap || !offers) {
    throw new Error('Missing snapshot or draftOffers for reward application');
  }

  const nextFormation = [...snap.formation] as Formation;
  const nextUpgrades: Record<string, number> = { ...snap.upgrades };
  const nextDevices = [...snap.devices];

  if (input.cardChoice.kind === 'swap') {
    const { cardId, replaceSlotIndex } = input.cardChoice;
    if (!offers.cardOffers.includes(cardId)) {
      throw new Error(`Card "${cardId}" was not in draft cardOffers`);
    }
    if (
      !Number.isInteger(replaceSlotIndex) ||
      replaceSlotIndex < 0 ||
      replaceSlotIndex > 5
    ) {
      throw new Error(`Invalid replaceSlotIndex: ${replaceSlotIndex}`);
    }
    const removedCardId = nextFormation[replaceSlotIndex];
    // P1-2: clear upgrade count of swapped-out card returning to unowned pool
    delete nextUpgrades[removedCardId];
    nextFormation[replaceSlotIndex] = cardId;
  } else {
    const { cardId } = input.cardChoice;
    if (!snap.formation.includes(cardId)) {
      throw new Error(`Upgrade target "${cardId}" is not in snapshot formation`);
    }
    nextUpgrades[cardId] = (nextUpgrades[cardId] || 0) + 1;
  }

  if (!offers.deviceOffers.includes(input.deviceId)) {
    throw new Error(`Device "${input.deviceId}" was not in draft deviceOffers`);
  }
  if (nextDevices.includes(input.deviceId) || nextDevices.length >= 2) {
    throw new Error(`Cannot equip device "${input.deviceId}"`);
  }
  nextDevices.push(input.deviceId);

  const isNight1Draft = state.phase === 'post_night1_draft';
  return {
    ...state,
    phase: isNight1Draft ? 'prep_night2' : 'prep_night3',
    night: isNight1Draft ? 2 : 3,
    prngCursor: state.draftNextCursor,
    formation: nextFormation,
    upgrades: nextUpgrades,
    devices: nextDevices,
    draftOffers: null,
    lastResult: null,
  };
}

export function rollbackToPreviousDraft(state: BattleRunState): BattleRunState {
  if (state.phase === 'night2_defeat') {
    const snap = state.night1Snapshot;
    if (!snap) {
      throw new Error('Missing night1Snapshot for atomic rollback');
    }
    const { offers, nextCursor } = buildDraftOffersFromSnapshot(state.seed, snap);
    return {
      ...state,
      phase: 'post_night1_draft',
      night: 1,
      prngCursor: snap.prngCursor,
      formation: [...snap.formation] as Formation,
      upgrades: { ...snap.upgrades },
      devices: [...snap.devices],
      draftOffers: offers,
      draftNextCursor: nextCursor,
      night2Snapshot: null,
      lastResult: null,
    };
  }
  if (state.phase === 'night3_defeat') {
    const snap = state.night2Snapshot;
    if (!snap) {
      throw new Error('Missing night2Snapshot for atomic rollback');
    }
    const { offers, nextCursor } = buildDraftOffersFromSnapshot(state.seed, snap);
    return {
      ...state,
      phase: 'post_night2_draft',
      night: 2,
      prngCursor: snap.prngCursor,
      formation: [...snap.formation] as Formation,
      upgrades: { ...snap.upgrades },
      devices: [...snap.devices],
      draftOffers: offers,
      draftNextCursor: nextCursor,
      lastResult: null,
    };
  }
  throw new Error(`Cannot rollback draft from phase "${state.phase}"`);
}

export function restartSameSeed(state: BattleRunState): BattleRunState {
  return createNewRun(state.seed);
}

export function restartNewSeed(newSeed?: number): BattleRunState {
  return createNewRun(newSeed);
}
