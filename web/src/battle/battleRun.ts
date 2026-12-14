import {
  ALL_BATTLE_CARD_IDS,
  ALL_BOSS_IDS,
  ALL_DEVICE_IDS,
  ALL_STARTER_PACK_IDS,
  ARCHETYPES,
  BASE_4_CARDS,
  BATTLE_CARD_BY_ID,
  DEEP_BOSS_IDS,
  DEVICES,
  MID_BOSS_IDS,
  SHALLOW_BOSS_IDS,
  STARTER_PACKS,
  getFloorBossConfig,
} from './battleData.ts';
import { simulateBattle } from './battleEngine.ts';
import type {
  Archetype,
  BattleCardId,
  BattleSimulationResult,
  BossId,
  DeviceId,
  FloorBossConfig,
  Formation,
  StarterPackId,
} from './battleTypes.ts';

export type RunPhase =
  | 'start_draft'
  | 'prep'
  | 'battle'
  | 'floor_victory'
  | 'floor_defeat'
  | 'post_floor_supply';

export interface TowerPrng {
  getState(): number;
  setState(next: number): void;
  next(): number;
  int(maxExclusive: number): number;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
}

export type CardAction =
  | { type: 'swap'; slotIndex: number; newCardId: BattleCardId }
  | { type: 'upgrade'; slotIndex: number };

export type DeviceAction =
  | { type: 'keep' }
  | { type: 'equip'; newDeviceId: DeviceId; replaceSlot?: 0 | 1 };

export interface PostFloorSupplyChoice {
  cardAction: CardAction;
  deviceAction: DeviceAction;
}

export interface ImmutableSupplySnapshot {
  readonly floor: number;
  readonly clearedBossId?: BossId;
  readonly formation: Formation;
  readonly upgrades: Readonly<Record<string, number>>;
  readonly devices: readonly DeviceId[];
  readonly lockedNextBoss: FloorBossConfig;
  readonly lockedCardOffers: readonly BattleCardId[];
  readonly lockedDeviceOffers: readonly DeviceId[];
  readonly postRollRngState: number;
}

export interface BattleRunState {
  seed: number;
  prngState: number;
  phase: RunPhase;
  floor: number;
  chosenPackId: StarterPackId | null;
  packOffers: StarterPackId[];
  currentBoss: FloorBossConfig;
  formation: Formation;
  upgrades: Record<string, number>;
  devices: DeviceId[];
  draftOffers: {
    dominantArch: Archetype;
    cardOffers: BattleCardId[];
    deviceOffers: DeviceId[];
  } | null;
  rollbackSnapshot: ImmutableSupplySnapshot | null;
  recentClears: Array<{ floor: number; bossId: BossId; totalDmg: number }>;
  totalFlashbacksRun: number;
  totalDmgRun: number;
  peakComboRun: number;
  lastResult: BattleSimulationResult | null;
}

export function normalizeSeed(seed?: number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    const u = Math.floor(Math.abs(seed)) >>> 0;
    if (u === 0) return 202612;
    if (u >= 100000 && u <= 999999) return u;
    return (u % 900000) + 100000;
  }
  const randomPart = Math.floor(Math.random() * 900000) + 100000;
  return randomPart;
}

/**
 * Deterministic Mulberry32 PRNG with explicit u32 state export/restore for anti-save-scum snapshots.
 */
export function createPrng(seed: number, explicitState?: number): TowerPrng {
  let state = (explicitState !== undefined ? explicitState : seed) >>> 0 || 1;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    getState: () => state >>> 0,
    setState: (s: number) => {
      state = s >>> 0;
    },
    next,
    int(maxExclusive: number): number {
      if (maxExclusive <= 1) return 0;
      return Math.floor(next() * maxExclusive);
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle<T>(arr: readonly T[]): T[] {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

export function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      deepFreeze(val);
    }
  }
  return obj;
}

export function cloneValue<T>(val: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(val);
  }
  return JSON.parse(JSON.stringify(val)) as T;
}

export function rollStarterPackOffers(prng: TowerPrng): StarterPackId[] {
  return prng.shuffle(ALL_STARTER_PACK_IDS).slice(0, 3);
}

function rollRarity(floor: number, prng: TowerPrng): 'normal' | 'rare' | 'high' {
  const r = prng.next();
  if (floor <= 2) return r < 0.65 ? 'normal' : r < 0.95 ? 'rare' : 'high';
  if (floor <= 5) return r < 0.45 ? 'normal' : r < 0.83 ? 'rare' : 'high';
  return r < 0.3 ? 'normal' : r < 0.72 ? 'rare' : 'high';
}

export function getDominantArchetype(formation: readonly BattleCardId[], prng: TowerPrng): Archetype {
  const counts: Record<Archetype, number> = {
    barrage: 0,
    echo: 0,
    amp: 0,
    guard: 0,
  };
  for (const cid of formation) {
    counts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  }
  const maxVal = Math.max(...Object.values(counts));
  const tops = ARCHETYPES.filter((a) => counts[a] === maxVal);
  // Single peak consumes 0 PRNG calls; tie consumes 1 PRNG call
  return tops.length === 1 ? tops[0] : prng.pick(tops);
}

/**
 * 186-card Smart Draft (strictly aligned with sim_v5_186_tower_audit.mjs):
 * - Excludes currently owned 6 cards
 * - Slot 1: dominant archetype (rarity-weighted)
 * - Slot 2: cross archetype (rarity-weighted)
 * - Slot 3: open across remaining unowned 186 pool (rarity-weighted)
 */
export function rollSmartDraft186(
  formation: readonly BattleCardId[],
  floor: number,
  prng: TowerPrng
): { dominantArch: Archetype; offers: BattleCardId[] } {
  const owned = new Set(formation);
  const dominantArch = getDominantArchetype(formation, prng);
  const available = ALL_BATTLE_CARD_IDS.filter((id) => !owned.has(id)).map(
    (id) => BATTLE_CARD_BY_ID[id]
  );
  const offers: BattleCardId[] = [];

  const pickFrom = (predicate: (c: (typeof available)[number]) => boolean) => {
    const rTarget = rollRarity(floor, prng);
    let pool = available.filter(
      (c) => !offers.includes(c.id) && predicate(c) && c.rarity === rTarget
    );
    if (pool.length === 0) {
      pool = available.filter((c) => !offers.includes(c.id) && predicate(c));
    }
    if (pool.length === 0) {
      pool = available.filter((c) => !offers.includes(c.id));
    }
    const chosen = prng.pick(pool);
    offers.push(chosen.id);
  };

  pickFrom((c) => c.archetype === dominantArch);
  pickFrom((c) => c.archetype !== dominantArch);
  pickFrom(() => true);
  return { dominantArch, offers };
}

/**
 * Picks 3 unowned devices out of 24 with archetype + hybrid smart weighting (consumes 1 PRNG call per slot).
 */
export function rollDeviceOffers(
  ownedDevices: readonly DeviceId[],
  prng: TowerPrng,
  dominantArch?: Archetype
): DeviceId[] {
  const owned = new Set(ownedDevices);
  const rem = ALL_DEVICE_IDS.filter((d) => !owned.has(d));
  const out: DeviceId[] = [];
  const pickOne = (filterFn: (d: DeviceId) => boolean) => {
    const candidates = rem.filter(filterFn);
    const pool = candidates.length > 0 ? candidates : rem;
    if (pool.length === 0) return;
    const chosen = prng.pick(pool);
    out.push(chosen);
    const rmIdx = rem.indexOf(chosen);
    if (rmIdx >= 0) rem.splice(rmIdx, 1);
  };
  if (dominantArch) {
    pickOne((d) => DEVICES[d].archetype === dominantArch);
    pickOne((d) => DEVICES[d].archetype === 'hybrid');
  }
  while (out.length < 3 && rem.length > 0) {
    pickOne(() => true);
  }
  return out;
}

/**
 * Tiered reality boss progression:
 * - F1–F2: Shallow daily bosses (non-repeating)
 * - F3: Deep pinnacle guardian boss (non-repeating)
 * - F4–F6: Mid-tier high-pressure bosses (non-repeating)
 * - F7+: Full 12-boss non-repeating pool
 */
export function rollNextBoss(
  nextFloor: number,
  prevBossId: BossId,
  prng: TowerPrng
): FloorBossConfig {
  const tierPool =
    nextFloor <= 2
      ? SHALLOW_BOSS_IDS
      : nextFloor === 3
        ? DEEP_BOSS_IDS
        : nextFloor <= 6
          ? MID_BOSS_IDS
          : ALL_BOSS_IDS;
  const nonRepeat = tierPool.filter((b) => b !== prevBossId);
  const chosen = prng.pick(nonRepeat.length > 0 ? nonRepeat : tierPool);
  return getFloorBossConfig(nextFloor, chosen);
}

/**
 * Pre-rolls next boss, 3 card offers & 3 device offers on victory and freezes immutable snapshot
 * so double defeats / save reloads cannot save-scum offers or boss rolls.
 */
export function createPostVictorySnapshot(
  runState: Pick<BattleRunState, 'floor' | 'currentBoss' | 'formation' | 'upgrades' | 'devices'>,
  prng: TowerPrng
): ImmutableSupplySnapshot {
  const nextFloor = runState.floor + 1;
  const lockedNextBoss = rollNextBoss(nextFloor, runState.currentBoss.bossId, prng);
  const { dominantArch, offers: lockedCardOffers } = rollSmartDraft186(
    runState.formation,
    runState.floor,
    prng
  );
  const lockedDeviceOffers = rollDeviceOffers(runState.devices, prng, dominantArch);
  const postRollRngState = prng.getState();

  return deepFreeze(
    cloneValue({
      floor: runState.floor,
      clearedBossId: runState.currentBoss.bossId,
      formation: [...runState.formation] as Formation,
      upgrades: { ...runState.upgrades },
      devices: [...runState.devices],
      lockedNextBoss,
      lockedCardOffers,
      lockedDeviceOffers,
      postRollRngState,
    })
  );
}

export function applyPostFloorSupply(
  snapshot: ImmutableSupplySnapshot,
  choice: PostFloorSupplyChoice
): {
  floor: number;
  formation: Formation;
  upgrades: Record<string, number>;
  devices: DeviceId[];
  currentBoss: FloorBossConfig;
  rollbackSnapshot: ImmutableSupplySnapshot;
} {
  const formation = [...snapshot.formation] as Formation;
  const upgrades: Record<string, number> = { ...snapshot.upgrades };
  const devices: DeviceId[] = [...snapshot.devices];

  if (choice.cardAction.type === 'swap') {
    const { slotIndex, newCardId } = choice.cardAction;
    if (!snapshot.lockedCardOffers.includes(newCardId)) {
      throw new Error(`Card "${newCardId}" not in locked card offers`);
    }
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 5) {
      throw new Error(`Invalid swap slotIndex: ${slotIndex}`);
    }
    const oldCardId = formation[slotIndex];
    delete upgrades[oldCardId];
    formation[slotIndex] = newCardId;
  } else {
    const { slotIndex } = choice.cardAction;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 5) {
      throw new Error(`Invalid upgrade slotIndex: ${slotIndex}`);
    }
    const cid = formation[slotIndex];
    upgrades[cid] = (upgrades[cid] || 0) + 1;
  }

  if (choice.deviceAction.type === 'equip') {
    const { newDeviceId, replaceSlot } = choice.deviceAction;
    if (!snapshot.lockedDeviceOffers.includes(newDeviceId)) {
      throw new Error(`Device "${newDeviceId}" not in locked device offers`);
    }
    if (devices.includes(newDeviceId)) {
      throw new Error(`Duplicate device "${newDeviceId}"`);
    }
    if (devices.length < 2) {
      devices.push(newDeviceId);
    } else {
      if (replaceSlot !== 0 && replaceSlot !== 1) {
        throw new Error(`replaceSlot (0 | 1) required when 2/2 devices equipped`);
      }
      devices[replaceSlot] = newDeviceId;
    }
  }

  if (new Set(devices).size !== devices.length || devices.length > 2) {
    throw new Error(`Device invariant violated: ${JSON.stringify(devices)}`);
  }

  return {
    floor: snapshot.floor + 1,
    formation,
    upgrades,
    devices,
    // Clone independently so mutations never alias frozen snapshot
    currentBoss: cloneValue(snapshot.lockedNextBoss),
    rollbackSnapshot: deepFreeze(cloneValue(snapshot)),
  };
}

export function rollbackRunToSupply(
  runState: { rollbackSnapshot: ImmutableSupplySnapshot | null },
  prng?: TowerPrng
): ImmutableSupplySnapshot {
  if (!runState.rollbackSnapshot) {
    throw new Error('Cannot rollback without rollbackSnapshot');
  }
  const snap = deepFreeze(cloneValue(runState.rollbackSnapshot));
  if (prng) {
    prng.setState(snap.postRollRngState);
  }
  return snap;
}

export function createNewRun(rawSeed?: number): BattleRunState {
  const seed = normalizeSeed(rawSeed);
  const prng = createPrng(seed);
  const packOffers = rollStarterPackOffers(prng);
  const firstBoss = rollNextBoss(1, 'boss_3', prng);

  return {
    seed,
    prngState: prng.getState(),
    phase: 'start_draft',
    floor: 1,
    chosenPackId: null,
    packOffers,
    currentBoss: firstBoss,
    formation: [
      BASE_4_CARDS[0],
      BASE_4_CARDS[1],
      BASE_4_CARDS[2],
      BASE_4_CARDS[3],
      'story_09',
      'story_10',
    ],
    upgrades: {},
    devices: [],
    draftOffers: null,
    rollbackSnapshot: null,
    recentClears: [],
    totalFlashbacksRun: 0,
    totalDmgRun: 0,
    peakComboRun: 1.0,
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
    throw new Error(`Starter pack "${packId}" is not in current offers`);
  }
  const pack = STARTER_PACKS[packId];
  const formation: Formation = [
    BASE_4_CARDS[0],
    BASE_4_CARDS[1],
    BASE_4_CARDS[2],
    BASE_4_CARDS[3],
    pack.addCards[0],
    pack.addCards[1],
  ];
  return {
    ...state,
    chosenPackId: packId,
    phase: 'prep',
    floor: 1,
    currentBoss: cloneValue(state.currentBoss),
    formation,
    upgrades: {},
    devices: [],
    draftOffers: null,
    rollbackSnapshot: null,
    lastResult: null,
  };
}

export function swapRunSlots(
  state: BattleRunState,
  idxA: number,
  idxB: number
): BattleRunState {
  if (state.phase !== 'prep') {
    throw new Error(`Cannot swap slots outside prep phase (got "${state.phase}")`);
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

/**
 * Moves a card from fromIdx to toIdx, shifting intermediate slots in order.
 */
export function moveRunSlot(
  state: BattleRunState,
  fromIdx: number,
  toIdx: number
): BattleRunState {
  if (state.phase !== 'prep') {
    throw new Error(`Cannot move slot outside prep phase (got "${state.phase}")`);
  }
  if (
    !Number.isInteger(fromIdx) ||
    !Number.isInteger(toIdx) ||
    fromIdx < 0 ||
    fromIdx > 5 ||
    toIdx < 0 ||
    toIdx > 5
  ) {
    throw new Error(`Slot index out of range: ${fromIdx}, ${toIdx}`);
  }
  if (fromIdx === toIdx) return state;
  const list = [...state.formation];
  const [picked] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, picked);
  return {
    ...state,
    formation: list as Formation,
  };
}

export function startNightBattle(state: BattleRunState): BattleRunState {
  if (state.phase !== 'prep') {
    throw new Error(`Cannot start battle in phase "${state.phase}"`);
  }
  const result = simulateBattle({
    formation: state.formation,
    bossId: state.currentBoss.bossId,
    devices: state.devices,
    upgrades: state.upgrades,
    overrideBossHp: state.currentBoss.maxHp,
    floor: state.floor,
    overrideArmorThreshold: state.currentBoss.armorThreshold,
  } as Parameters<typeof simulateBattle>[0]);

  return {
    ...state,
    phase: 'battle',
    lastResult: result,
  };
}

export function completeNightBattle(state: BattleRunState): BattleRunState {
  if (!state.lastResult || state.phase !== 'battle') {
    return state;
  }
  const res = state.lastResult;
  if (!res.win) {
    return {
      ...state,
      phase: 'floor_defeat',
    };
  }

  const prng = createPrng(state.seed, state.prngState);
  const snap = createPostVictorySnapshot(state, prng);
  const recentClears = [
    ...state.recentClears.slice(-5),
    { floor: state.floor, bossId: state.currentBoss.bossId, totalDmg: res.totalDmg },
  ];
  const peakInFight = res.trace.reduce((mx, row) => Math.max(mx, row.comboAfter), 1.0);

  return {
    ...state,
    phase: 'floor_victory',
    prngState: prng.getState(),
    rollbackSnapshot: snap,
    recentClears,
    totalFlashbacksRun: state.totalFlashbacksRun + (res.flashbackEvents?.length || 0),
    totalDmgRun: state.totalDmgRun + res.totalDmg,
    peakComboRun: Math.max(state.peakComboRun, peakInFight),
  };
}

export function retryNightPrep(state: BattleRunState): BattleRunState {
  if (state.phase !== 'floor_defeat') {
    throw new Error(`Cannot retry prep from phase "${state.phase}"`);
  }
  return {
    ...state,
    phase: 'prep',
    lastResult: null,
  };
}

export function enterPostNightDraft(state: BattleRunState): BattleRunState {
  if (state.phase !== 'floor_victory' || !state.rollbackSnapshot) {
    throw new Error(`Cannot enter post-floor supply from phase "${state.phase}"`);
  }
  const snap = state.rollbackSnapshot;
  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of snap.formation) counts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  const dominantArch = ARCHETYPES.slice().sort((a, b) => counts[b] - counts[a])[0];

  return {
    ...state,
    phase: 'post_floor_supply',
    draftOffers: {
      dominantArch,
      cardOffers: [...snap.lockedCardOffers],
      deviceOffers: [...snap.lockedDeviceOffers],
    },
    lastResult: null,
  };
}

export function applyDraftReward(
  state: BattleRunState,
  input: PostFloorSupplyChoice
): BattleRunState {
  if (state.phase !== 'post_floor_supply' || !state.rollbackSnapshot) {
    throw new Error(`Cannot apply supply reward in phase "${state.phase}"`);
  }
  const applied = applyPostFloorSupply(state.rollbackSnapshot, input);
  return {
    ...state,
    phase: 'prep',
    floor: applied.floor,
    formation: applied.formation,
    upgrades: applied.upgrades,
    devices: applied.devices,
    currentBoss: applied.currentBoss,
    rollbackSnapshot: applied.rollbackSnapshot,
    draftOffers: null,
    lastResult: null,
  };
}

export function rollbackToPreviousDraft(state: BattleRunState): BattleRunState {
  if (state.phase !== 'floor_defeat') {
    throw new Error(`Cannot rollback supply from phase "${state.phase}"`);
  }
  const prng = createPrng(state.seed, state.prngState);
  const snap = rollbackRunToSupply(state, prng);
  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of snap.formation) counts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  const dominantArch = ARCHETYPES.slice().sort((a, b) => counts[b] - counts[a])[0];

  return {
    ...state,
    phase: 'post_floor_supply',
    floor: snap.floor,
    prngState: snap.postRollRngState,
    formation: [...snap.formation] as Formation,
    upgrades: { ...snap.upgrades },
    devices: [...snap.devices],
    currentBoss: getFloorBossConfig(
      snap.floor,
      snap.clearedBossId ??
        state.recentClears.find((c) => c.floor === snap.floor)?.bossId ??
        (snap.floor === 1 ? 'boss_1' : snap.floor === 2 ? 'boss_2' : 'boss_3')
    ),
    rollbackSnapshot: snap,
    draftOffers: {
      dominantArch,
      cardOffers: [...snap.lockedCardOffers],
      deviceOffers: [...snap.lockedDeviceOffers],
    },
    lastResult: null,
  };
}

export function restartSameSeed(state: BattleRunState): BattleRunState {
  return createNewRun(state.seed);
}

export function restartNewSeed(newSeed?: number): BattleRunState {
  return createNewRun(newSeed);
}
