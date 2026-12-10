import type { ComplianceQuoteInput } from '../lib/quoteCompliance.ts';
import type { ToyDanmaku } from '../toy/toyData.ts';

export type BattleCardId =
  | 'story_01'
  | 'story_02'
  | 'story_03'
  | 'story_04'
  | 'story_05'
  | 'story_06'
  | 'story_07';

export type BattleTag = 'icebreak' | 'setup' | 'echo' | 'finisher';

export type RoomMood = 'quiet' | 'warm' | 'hyped';

export type BossId = 'boss_cold' | 'boss_sleep';

export type Formation = [BattleCardId, BattleCardId, BattleCardId, BattleCardId];

export type BattlePhase =
  | 'prep_night1'
  | 'battle_night1'
  | 'night1_defeat'
  | 'night1_victory'
  | 'post_night1_reward'
  | 'prep_night2'
  | 'battle_night2'
  | 'night2_defeat'
  | 'final_victory';

export interface BattleCardDef extends ComplianceQuoteInput {
  id: BattleCardId;
  order: number;
  shortName: string;
  fullTitle: string;
  tag: BattleTag;
  tagLabel: string;
  baseDmg: number;
  summary: string;
  effectTitle: string;
  effectDetail: string;
  chainHint: string;
  quote_id: string;
  verbatim_quote: string;
  quote_tier: 'verbatim';
  askbox_state: 'streamer_self_statement';
  allow_bilibili_jump: true;
  episode_date: string;
  bvid: string;
  part: 'p1';
  clip_start_sec: number;
  clip_end_sec: number;
  hms: string;
  danmaku: [ToyDanmaku, ToyDanmaku, ToyDanmaku];
}

export interface BossDef {
  id: BossId;
  night: 1 | 2;
  name: string;
  maxHp: number;
  rounds: 2;
  passiveTitle: string;
  passiveRule: string;
  prepHint: string;
}

export interface SlotTrace {
  round: 1 | 2;
  slot: 1 | 2 | 3 | 4;
  cardId: BattleCardId;
  cardName: string;
  moodBefore: RoomMood;
  comboBefore: number;
  consumedDmg: number;
  consumedCombo: number;
  boss1ChillPenalty: boolean;
  finisherDouble: boolean;
  mainDmg: number;
  barrageDmg: number;
  echoDmg: number;
  echoTargetId: BattleCardId | null;
  slotTotalDmg: number;
  bossHpAfter: number;
  moodAfter: RoomMood;
  comboAfter: number;
  shieldAfter: boolean;
  queuedNextDmg: number;
  queuedNextCombo: number;
  bossAction: 'yawn_blocked' | 'yawn_hit' | null;
}

export type BattleEvent =
  | {
      type: 'round_start';
      round: 1 | 2;
      bossHp: number;
      mood: RoomMood;
      combo: number;
      shield: boolean;
    }
  | {
      type: 'slot_start';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      moodBefore: RoomMood;
      comboBefore: number;
    }
  | {
      type: 'buff_consumed';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      consumedDmg: number;
      consumedCombo: number;
      comboAfterConsume: number;
    }
  | {
      type: 'boss1_chill';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      suppressedSetup: boolean;
    }
  | {
      type: 'main_attack';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      dmg: number;
      finisherDouble: boolean;
      chillPenalty: boolean;
      bossHpAfter: number;
    }
  | {
      type: 'danmaku_burst';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      danmaku: [ToyDanmaku, ToyDanmaku];
    }
  | {
      type: 'barrage_attack';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      dmg: number;
      bossHpAfter: number;
    }
  | {
      type: 'state_updated';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      cardId: BattleCardId;
      moodAfter: RoomMood;
      comboAfter: number;
      shieldAfter: boolean;
      queuedNextDmg: number;
      queuedNextCombo: number;
    }
  | {
      type: 'echo_retrigger';
      round: 1 | 2;
      slot: 1 | 2 | 3 | 4;
      sourceCardId: 'story_04';
      targetSlot: 1 | 2 | 3;
      targetCardId: BattleCardId;
      dmg: number;
      bossHpAfter: number;
      danmaku: [];
    }
  | {
      type: 'yawn_warning';
      round: 1 | 2;
      slot: 2;
      text: string;
    }
  | {
      type: 'yawn_blocked';
      round: 1 | 2;
      slot: 2;
      comboAfter: number;
      moodAfter: RoomMood;
    }
  | {
      type: 'yawn_hit';
      round: 1 | 2;
      slot: 2;
      moodAfter: RoomMood;
      comboAfter: number;
    }
  | {
      type: 'battle_end';
      win: boolean;
      bossId: BossId;
      remainingHp: number;
      totalDamage: number;
      endRound: 1 | 2;
      endSlot: 1 | 2 | 3 | 4;
    };

export interface BattleSimulationResult {
  win: boolean;
  bossId: BossId;
  formation: Formation;
  upgradedCardId: BattleCardId | null;
  round1Damage: number;
  totalDamage: number;
  remainingHp: number;
  endRound: 1 | 2;
  endSlot: 1 | 2 | 3 | 4;
  trace: SlotTrace[];
  events: BattleEvent[];
}

export interface Night1Snapshot {
  formation: Formation;
  pool: BattleCardId[];
  upgradedCardId: null;
}

export interface BattleRunState {
  phase: BattlePhase;
  night: 1 | 2;
  formation: Formation;
  pool: BattleCardId[];
  upgradedCardId: BattleCardId | null;
  night1PostVictorySnapshot: Night1Snapshot | null;
  rewardKind: 'swap' | 'upgrade' | null;
  lastResult: BattleSimulationResult | null;
}

export interface AdjacentChainPreview {
  type: 'setup_dmg' | 'setup_combo' | 'echo_back';
  fromSlot: 0 | 1 | 2 | 3;
  toSlot: 0 | 1 | 2 | 3;
  crossRound: boolean;
  label: string;
  tone: 'orange' | 'purple';
}
