import type { ComplianceQuoteInput } from '../lib/quoteCompliance.ts';

export type Archetype = 'barrage' | 'echo' | 'amp' | 'guard';

export type CardRole = 'starter_base' | 'engine' | 'scaler' | 'bridge' | 'finisher';

export type CardRarity = 'normal' | 'rare' | 'high';

export type CardSkin = 'library' | 'flowers';

export type BattleCardId = string;

export type StarterPackId = 'pack_barrage' | 'pack_echo' | 'pack_amp' | 'pack_guard';

export type DeviceId =
  | 'dev_01'
  | 'dev_02'
  | 'dev_03'
  | 'dev_04'
  | 'dev_05'
  | 'dev_06'
  | 'dev_07'
  | 'dev_08'
  | 'dev_09'
  | 'dev_10'
  | 'dev_11'
  | 'dev_12'
  | 'dev_13'
  | 'dev_14'
  | 'dev_15'
  | 'dev_16'
  | 'dev_17'
  | 'dev_18'
  | 'dev_19'
  | 'dev_20'
  | 'dev_21'
  | 'dev_22'
  | 'dev_23'
  | 'dev_24';

export type BossId =
  | 'boss_1'
  | 'boss_2'
  | 'boss_3'
  | 'boss_4'
  | 'boss_5'
  | 'boss_6'
  | 'boss_7'
  | 'boss_8'
  | 'boss_9'
  | 'boss_10'
  | 'boss_11'
  | 'boss_12';

export type BossTier = 'shallow' | 'mid' | 'deep';

export type RoomMood = 'quiet' | 'warm' | 'hyped';

export type EchoTargetKind = 'prev' | 'slot1' | 'slot2' | 'prevIfBackHalf' | 'highestBase';

export interface CardMechanics {
  onMain?: {
    quietBonusDmg?: number;
    slotBonusDmg?: { slots: number[]; bonus: number };
    highlightMult?: {
      minMood: RoomMood;
      minCombo: number;
      mult: number;
      pierceArmor?: boolean;
    };
  };
  stateEffect?: {
    ifQuietWarmCombo?: number;
    ifNotQuietHypedCarryDmg?: number;
    ifSlotGteHypedCombo?: { minSlotIdx: number; comboDelta: number };
    advanceMoodSteps?: number;
    carryDmgDelta?: number;
    carryComboDelta?: number;
    shieldGain?: number;
  };
  barrageEffect?: {
    shots?: number;
    backHalfBonusShots?: { minSlotIdx: number; bonus: number };
    slotBonusShots?: { slots: number[]; bonus: number };
    bonusShotsIfMood?: { minMood: RoomMood; bonus: number };
    barrageBonusAfter?: number;
    finisherShots?: { base: number; divByHits: number; capExtra: number };
  };
  echoEffect?: {
    target?: EchoTargetKind;
    echoMult?: number;
    selfGrowthOnEchoed?: number;
    armNextEchoBoost?: { mult: number; growthDelta: number };
    finisherPerEcho?: number;
  };
  guardEffect?: {
    piercePerShield?: number;
    passiveReflectOnBossBlock?: number;
    burstConsume?: { maxStacks: number; dmgPerStack: number; hypedMinStacks?: number };
    shieldConvertToCarry?: { carryDmgPerShield: number };
    shieldTriggerBarrage?: { minShields: number; bonusShots: number };
  };
}

export type Formation = [
  BattleCardId,
  BattleCardId,
  BattleCardId,
  BattleCardId,
  BattleCardId,
  BattleCardId,
];

export type DamageType =
  | 'normal_main'
  | 'amp_highlight'
  | 'barrage_hit'
  | 'echo_hit'
  | 'echo_finisher'
  | 'guard_pierce'
  | 'guard_burst'
  | 'guard_reflect';

export interface BattleDanmaku {
  text: string;
  episodeId: string;
  timestampHms: string;
  danmakuSourceId: string;
}

export interface BattleCardDef extends ComplianceQuoteInput {
  id: BattleCardId;
  origin: string;
  archetype: Archetype;
  rarity: CardRarity;
  skin: CardSkin;
  existingArt: string | null;
  scenePropHint: string;
  role: CardRole;
  roleLabel: string;
  baseDmg: number;
  isIcebreak: boolean;
  isNewInV42: boolean;
  shortName: string;
  fullTitle: string;
  summary: string;
  effectTitle: string;
  effectShort: string;
  effectDetail: string;
  compactHint: string;
  mechanics: CardMechanics;
  quote_id: string;
  verbatim_quote: string;
  quote_tier: 'verbatim';
  askbox_state: 'streamer_self_statement';
  allow_bilibili_jump: true;
  episode_date: string;
  bvid: string;
  part: string;
  clip_start_sec: number;
  hms: string;
  danmaku: [BattleDanmaku, BattleDanmaku, BattleDanmaku];
}

export interface ArchetypeMeta {
  id: Archetype;
  label: string;
  shortLabel: string;
  glyph: string;
  accentColor: string;
}

export interface StarterPackDef {
  id: StarterPackId;
  archetype: Archetype;
  name: string;
  addCards: [BattleCardId, BattleCardId];
  mechanicHint: string;
}

export interface DeviceDef {
  id: DeviceId;
  name: string;
  archetype: Archetype | 'hybrid';
  glyph: string;
  shortTag: string;
  ruleText: string;
}

export interface BossDef {
  id: BossId;
  tier: BossTier;
  night: 1 | 2 | 3;
  name: string;
  maxHp: number;
  armorThreshold: number | null;
  rounds: 2;
  passiveTitle: string;
  passiveRule: string;
  prepHint: string;
  disruptionSlot: 2 | 3 | 4 | 5 | null;
  disruptionName: string | null;
}

export interface FloorBossConfig {
  floor: number;
  bossId: BossId;
  maxHp: number;
  armorThreshold: number | null;
  slot2ColdGust: boolean;
}

export type FlashbackTriggerKind =
  | 'upgraded_card'
  | 'high_rarity_card'
  | 'slot_dmg_gte_80'
  | 'lethal_blow'
  | 'guard_reflect_block'
  | 'armor_break';

export interface FlashbackEvent {
  round: 1 | 2;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  cardId: BattleCardId;
  triggers: FlashbackTriggerKind[];
  verbatimSnippet: string;
  danmaku3: [string, string, string];
}

export interface SlotTrace {
  round: 1 | 2;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  cardId: BattleCardId;
  cardName: string;
  moodBefore: RoomMood;
  effCombo: number;
  carryDmgBefore: number;
  mainDealt: number;
  extraDmg: number;
  cardDamage: number;
  bossEventDamage: number;
  slotTotalDamage: number;
  bossHpAfter: number;
  moodAfter: RoomMood;
  comboAfter: number;
  shieldsAfter: number;
  barrageHits: number;
  echoCount: number;
  notes: string;
  bossEvent: string;
}

export type BattleEvent =
  | {
      type: 'round_start';
      round: 1 | 2;
      bossHp: number;
      mood: RoomMood;
      combo: number;
      shields: number;
      carryDmg: number;
    }
  | {
      type: 'slot_start';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      cardId: BattleCardId;
      moodBefore: RoomMood;
      effCombo: number;
      carryDmgBefore: number;
      penaltyApplied: boolean;
    }
  | {
      type: 'boss1_suppress';
      round: 1 | 2;
      slot: 1;
      cardId: BattleCardId;
    }
  | {
      type: 'main_attack';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      cardId: BattleCardId;
      dmg: number;
      damageType: 'normal_main' | 'amp_highlight';
      highlight: boolean;
      suppressed: boolean;
      bossHpAfter: number;
    }
  | {
      type: 'armor_shatter';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      bossHpAfter: number;
    }
  | {
      type: 'danmaku_burst';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      cardId: BattleCardId;
      danmaku: [BattleDanmaku, BattleDanmaku];
    }
  | {
      type: 'barrage_hit';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      cardId: BattleCardId;
      hitsCount: number;
      totalDmg: number;
      barrageHitsTotal: number;
      bossHpAfter: number;
      moodAfter: RoomMood;
      fromDevice02?: boolean;
    }
  | {
      type: 'mood_shift';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      mood: RoomMood;
      combo: number;
      carryDmg: number;
      carryCombo: number;
    }
  | {
      type: 'shield_change';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      shieldsAfter: number;
    }
  | {
      type: 'guard_pierce';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      dmg: number;
      bossHpAfter: number;
    }
  | {
      type: 'guard_burst';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      consumedStacks: number;
      burstDmg: number;
      deviceDmg: number;
      bossHpAfter: number;
      moodAfter: RoomMood;
      shieldsAfter: number;
    }
  | {
      type: 'echo_retrigger';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      sourceCardId: BattleCardId;
      targetSlot: 1 | 2 | 3 | 4 | 5 | 6;
      targetCardId: BattleCardId;
      dmg: number;
      echoCountTotal: number;
      bossHpAfter: number;
      danmaku: [];
    }
  | {
      type: 'echo_growth';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      targetCardId: BattleCardId;
      delta: number;
      totalCardGrowth: number;
    }
  | {
      type: 'echo_finisher';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      echoCount: number;
      dmg: number;
      bossHpAfter: number;
    }
  | {
      type: 'echo_boost_armed';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
    }
  | {
      type: 'boss_warning';
      round: 1 | 2;
      slot: 2 | 3 | 4 | 5;
      bossId: BossId;
      text: string;
    }
  | {
      type: 'boss_shield_block';
      round: 1 | 2;
      slot: 2 | 3 | 4 | 5;
      bossId: BossId;
      reflectDmg: number;
      comboAfter: number;
      shieldsAfter: number;
      bossHpAfter: number;
    }
  | {
      type: 'boss_disruption_hit';
      round: 1 | 2;
      slot: 2 | 3 | 4 | 5;
      bossId: BossId;
      moodAfter: RoomMood;
      comboAfter: number;
      carryComboAfter: number;
      text: string;
    }
  | {
      type: 'flashback_cutin';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4 | 5 | 6;
      cardId: BattleCardId;
      triggers: FlashbackTriggerKind[];
      verbatimSnippet: string;
      danmaku3: [string, string, string];
    }
  | {
      type: 'round_carry';
      carryDmg: number;
      carryCombo: number;
    }
  | {
      type: 'battle_end';
      win: boolean;
      bossId: BossId;
      remainingHp: number;
      totalDmg: number;
      killRound: 1 | 2 | null;
      killSlot: 1 | 2 | 3 | 4 | 5 | 6 | null;
    };

export interface BattleFinalState {
  mood: RoomMood;
  combo: number;
  shieldStacks: number;
  barrageHits: number;
  barrageBonus: number;
  echoCount: number;
  story12Growth: number;
  battleGrowth: Record<string, number>;
  carryDmg: number;
  carryCombo: number;
}

export interface BattleSimulationResult {
  win: boolean;
  bossId: BossId;
  floor: number;
  maxHp: number;
  armorThreshold: number | null;
  formation: Formation;
  devices: DeviceId[];
  upgrades: Record<string, number>;
  remainingHp: number;
  totalDmg: number;
  round1Dmg: number;
  round2Dmg: number;
  round1Kill: boolean;
  killRound: 1 | 2 | null;
  killSlot: 1 | 2 | 3 | 4 | 5 | 6 | null;
  killStep: number;
  maxSingleHit: number;
  maxEchoDepthObserved: number;
  armorMitigatedTotal: number;
  dmgByType: Record<DamageType, number>;
  finalState: BattleFinalState;
  flashbackEvents: FlashbackEvent[];
  trace: SlotTrace[];
  events: BattleEvent[];
}
