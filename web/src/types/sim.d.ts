declare module '*sim/rng.mjs' {
  export interface StreamRng {
    next: () => number;
    int: (min: number, maxInclusive: number) => number;
    pick: <T>(arr: T[]) => T;
    weightedPick: <T>(items: T[], weightFn: (item: T) => number) => T;
  }

  export function fnv1a32(str: string): number;
  export function mix32(x: number): number;
  export function mulberry32(seedInt: number): () => number;
  export function createStreamRng(runSeed: string | number, streamName: string, subKey?: string): StreamRng;
  export function seedToInt(runSeed: string | number): number;
  export function battleRollUnit(
    seedInt: number,
    week: number,
    day: number,
    slotIdx: number,
    triggerIdx: number,
    eventType: string | number
  ): number;
  export function battleRoll100(
    seedInt: number,
    week: number,
    day: number,
    slotIdx: number,
    triggerIdx: number,
    eventType: string | number
  ): number;
  export const EVENT_TYPE_CODE: Record<string, number>;
}

declare module '*sim/content_slice_v0.3.mjs' {
  export interface SimEffect {
    type: string;
    delta_prob?: number;
    amount?: number;
    count?: number;
    damage_each?: number;
    per_slot?: number;
    table?: number[];
    relief?: number;
    heal_hp?: number;
    barrage_count?: number;
    barrage_dmg?: number;
    per_cold?: number;
    piercing?: boolean;
    chance?: number;
    nth?: number;
    damage?: number;
    tier1_max?: number;
    tier1_val?: number;
    tier2_max?: number;
    tier2_val?: number;
    cap?: number;
  }

  export interface SimCardDef {
    id: string;
    name: string;
    route: 'starter' | 'overflow' | 'cold' | 'repeat' | string;
    rarity: 'common' | 'rare' | 'epic';
    is_endgame?: boolean;
    hosting_move: string;
    semantic_role: string;
    upgrade_mode: 'standard' | 'cold_safe';
    base_prob: number;
    base_relief: number;
    effects: SimEffect[];
  }

  export interface SimDeviceDef {
    id: string;
    name: string;
    bias: string;
    price: number;
    refund: number;
  }

  export interface SimSpecialEditionDef {
    id: string;
    name: string;
    date: string;
    days?: number;
    overtime_pressure_mult?: number;
    all_trigger_cap?: number;
    early_days_prob_delta?: number;
    draft_choices?: number;
    cold_weight_mult?: number;
    skip_quiz?: boolean;
    device_discount?: number;
  }

  export interface SimBossDef {
    id: string;
    name: string;
    type: string;
    slice: boolean;
  }

  export interface SimBossTagDef {
    id: string;
    name: string;
    desc: string;
  }

  export const STARTER_CARDS: SimCardDef[];
  export const SLICE_CARDS: SimCardDef[];
  export const ALL_CARDS_BY_ID: Record<string, SimCardDef>;
  export const DEVICES: SimDeviceDef[];
  export const SPECIAL_EDITIONS: SimSpecialEditionDef[];
  export const BOSSES: SimBossDef[];
  export const SLICE_BOSS_IDS: string[];
  export const BOSS_TAGS: SimBossTagDef[];
  export const BOSS_TAG_BLACKLIST: Record<string, Set<string>>;
  export function getCompatibleTags(bossId: string): SimBossTagDef[];
}

declare module '*sim/engine.mjs' {
  import type { StreamRng } from '*sim/rng.mjs';
  import type {
    SimEffect,
    SimCardDef,
    SimDeviceDef,
    SimSpecialEditionDef,
  } from '*sim/content_slice_v0.3.mjs';

  export interface CardInstance {
    id: string;
    route: 'starter' | 'overflow' | 'cold' | 'repeat' | string;
    rarity: 'common' | 'rare' | 'epic';
    is_endgame: boolean;
    upgrade_mode: 'standard' | 'cold_safe';
    upgrade_level: number;
    base_prob: number;
    base_relief: number;
    effects: SimEffect[];
  }

  export interface RouteCommitmentState {
    committedRoute: string | null;
    rebindCount: number;
    pityUsed: boolean;
  }

  export interface DayEventRecord {
    step: string;
    day: number;
    slotIdx?: number;
    cardId?: string;
    eventId?: number;
    triggerKind?: string;
    isOverflowExtraHit?: boolean;
    isSealed?: boolean;
    dev02Mult?: number;
    consumeBatteryNow?: boolean;
    dev04ActiveNow?: boolean;
    derivedMeta?: Record<string, unknown> | null;
    pEff?: number;
    pBreakdown?: Record<string, number> | null;
    roll?: number | null;
    rollType?: string | null;
    mainCount?: number;
    preCapMainCount?: number;
    outcome?: string;
    relief?: Record<string, unknown> | number;
    crit?: Record<string, unknown>;
    thorns?: Record<string, unknown>;
    dev06Mirror?: Record<string, unknown> | null;
    effects?: Array<Record<string, unknown>>;
    barrages?: Array<Record<string, unknown>>;
    healedAmount?: number;
    roundTriggerEvents?: number;
    roundTriggerScore?: number;
    roundColdSlots?: number;
    consecutiveSuccessSlots?: number;
    roundEchoes?: number;
    nth?: number;
    sourceEventId?: number;
    dev01RightBuff?: number;
    dev05Event?: Record<string, unknown> | null;
    comboId?: string;
    nextDayColdMult?: number;
    triggered?: boolean;
    targetBefore?: number;
    targetAfter?: number;
    progress?: number;
    target?: number;
    hp?: number;
    clearedToday?: boolean;
    abortedByThorns?: boolean;
    dayRelief?: number;
    progressAfter?: number;
    hpAfter?: number;
    prevCharged?: boolean;
    batteryConsumedToday?: boolean;
    nextCharged?: boolean;
    roundTriggerEventsAfter?: number;
    threshold?: number;
  }

  export interface DayLog {
    day: number;
    roundTriggerEvents: number;
    roundTriggerScore: number;
    roundColdSlots: number;
    consecutiveSuccessSlots: number;
    dayRelief: number;
    progress: number;
    hp: number;
    events?: DayEventRecord[];
  }

  export interface SimWeekResult {
    cleared: boolean;
    clearDay: number;
    totalDays: number;
    abortedByThorns: boolean;
    runDefeated: boolean;
    progress: number;
    target: number;
    originalTarget: number;
    hp: number;
    hpLost: number;
    heatGain: number;
    stats: {
      daysRun: number;
      totalSlotsScanned: number;
      totalRelief: number;
      overflowPeffSlots: number;
      overflowExtraMainTriggers: number;
      dev02CompressedSlots: number;
      consecutiveStreakDist: number[];
      overflowExtraRelief: number;
      scaleByConsecutiveRelief: number;
      ov09BonusRelief: number;
      ov09TotalRelief: number;
      totalColdSlots: number;
      daysWithColdRelief: number;
      coldProcRelief: number;
      scaleByColdRelief: number;
      cd09BonusRelief: number;
      cd09TotalRelief: number;
      totalTriggerEvents: number;
      totalTriggerScore: number;
      selfRepeatCount: number;
      leftRerollCount: number;
      dev06MirrorCount: number;
      dev06MirrorBarrageRelief: number;
      totalBarrageEvents: number;
      totalBarrageScore: number;
      totalEchoes: number;
      echoRelief: number;
      rp09BonusRelief: number;
      rp09TotalRelief: number;
      daysReach7Triggers: number;
      daysReach8Triggers: number;
      maxDayTriggerEvents: number;
      thornsHits: number;
      thornsHpLost: number;
      combosFired: { overflow: number; cold: number; repeat: number };
      comboRelief: { overflow: number; cold: number; repeat: number };
      comboPreconditions: Record<string, number>;
      boss02Triggered: boolean;
      dayLogs: DayLog[];
    };
  }

  export const RARITY_BY_WEEK: Record<number, Record<string, number>>;
  export const OVERTIME_RARITY: Record<number, Record<string, number>>;
  export const DEFAULT_ENGINE_OPTS: Record<string, unknown>;
  export function getRouteEndgameId(route: string): string | null;
  export function makeCardInstance(cardId: string, upgradeLevel?: number): CardInstance;
  export function getUpgradedStats(card: CardInstance): { prob: number; relief: number };
  export function applySlotSwap(
    slots: CardInstance[],
    slotIdx: number,
    incomingCard: CardInstance,
    opts?: { slotInheritLv1?: boolean }
  ): { nextSlots: CardInstance[]; installedCard: CardInstance; replacedCard: CardInstance };
  export function resolveRouteCommitment(
    slots: CardInstance[],
    prevState?: Partial<RouteCommitmentState>,
    opts?: { maxRebinds?: number }
  ): RouteCommitmentState;
  export function drawDraftOptions(params: {
    draftRng: StreamRng;
    week: number;
    count: number;
    ownedCards: CardInstance[];
    deviceId?: string | null;
    specialEditionId?: string | null;
    isOvertime?: boolean;
    overtimeCardLevel?: number;
    forceEndgameCardId?: string | null;
    pool?: SimCardDef[];
    bridgePool?: SimCardDef[];
    extraBridgeCards?: number;
  }): CardInstance[];
  export function drawShopDevices(params: {
    draftRng: StreamRng;
    currentDeviceId?: string | null;
    bannedDeviceId?: string | null;
    count?: number;
    devices?: SimDeviceDef[];
  }): SimDeviceDef[];
  export function computeEffectiveProb(params: {
    baseProb: number;
    upgradeProb?: number;
    rightBuffFamily?: number;
    allProbBuff?: number;
    deviceProb?: number;
    editionProb?: number;
    bossProb?: number;
    tagProb?: number;
  }): number;
  export function simulateWeek(params: {
    runSeed: string | number;
    week: number;
    slots: CardInstance[];
    deviceId?: string | null;
    specialEditionId?: string | null;
    bossId?: string | null;
    bossTagId?: string | null;
    weekTarget: number;
    hp?: number;
    isFinalWeek?: boolean;
    options?: Record<string, unknown>;
  }): SimWeekResult;
  export function selectBossAndTag(
    runSeed: string | number,
    bossPool?: string[],
    enableTag?: boolean
  ): { bossId: string; bossTagId: string | null };
  export function analyticalOrderScore(
    slots: CardInstance[],
    deviceId: string | null,
    bossId: string | null,
    editionId: string | null,
    options?: Record<string, unknown> | null,
    bossTagId?: string | null
  ): number;
  export function previewGreedyOrder(
    slots: CardInstance[],
    deviceId: string | null,
    bossId: string | null,
    editionId: string | null,
    options?: Record<string, unknown> | null,
    bossTagId?: string | null
  ): CardInstance[];
  export const STARTER_CARDS: SimCardDef[];
  export const SLICE_CARDS: SimCardDef[];
  export const DEVICES: SimDeviceDef[];
  export const SPECIAL_EDITIONS: SimSpecialEditionDef[];
  export const SLICE_BOSS_IDS: string[];
}
