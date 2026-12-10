import type { ComplianceQuoteInput } from '../lib/quoteCompliance.ts';

export type Archetype = 'barrage' | 'echo' | 'amp' | 'guard';

export type CardRole = 'starter_base' | 'engine' | 'scaler' | 'bridge' | 'finisher';

export type BattleCardId =
  | 'story_01'
  | 'story_02'
  | 'story_03'
  | 'story_04'
  | 'story_05'
  | 'story_06'
  | 'story_07'
  | 'story_08'
  | 'story_09'
  | 'story_10'
  | 'story_11'
  | 'story_12'
  | 'story_13'
  | 'story_14'
  | 'story_15'
  | 'story_16'
  | 'story_17'
  | 'story_18'
  | 'story_19'
  | 'story_20';

export type StarterPackId = 'pack_barrage' | 'pack_echo' | 'pack_amp' | 'pack_guard';

export type DeviceId = 'dev_01' | 'dev_02' | 'dev_03' | 'dev_04' | 'dev_05' | 'dev_06';

export type BossId = 'boss_1' | 'boss_2' | 'boss_3';

export type RoomMood = 'quiet' | 'warm' | 'hyped';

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
  archetype: Archetype;
  role: CardRole;
  baseDmg: number;
  isIcebreak: boolean;
  isNewInV42: boolean;
  shortName: string;
  fullTitle: string;
  summary: string;
  effectTitle: string;
  effectDetail: string;
  compactHint: string;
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
  night: 1 | 2 | 3;
  name: string;
  maxHp: number;
  armorThreshold: number | null;
  rounds: 2;
  passiveTitle: string;
  passiveRule: string;
  prepHint: string;
  disruptionSlot: 3 | 4 | null;
  disruptionName: string | null;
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
      targetSlot: 1 | 2 | 3 | 4 | 5;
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
      slot: 3 | 4;
      bossId: 'boss_2' | 'boss_3';
      text: string;
    }
  | {
      type: 'boss_shield_block';
      round: 1 | 2;
      slot: 3 | 4;
      bossId: 'boss_2' | 'boss_3';
      reflectDmg: number;
      comboAfter: number;
      shieldsAfter: number;
      bossHpAfter: number;
    }
  | {
      type: 'boss_disruption_hit';
      round: 1 | 2;
      slot: 3 | 4;
      bossId: 'boss_2' | 'boss_3';
      moodAfter: RoomMood;
      comboAfter: number;
      carryComboAfter: number;
      text: string;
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
  trace: SlotTrace[];
  events: BattleEvent[];
}
