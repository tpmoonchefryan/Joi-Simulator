import {
  TOY_CARD_BY_ID,
  TOY_DISCLAIMER_NOTE,
  TOY_GOODNIGHT_DANMAKU,
  type ToyStoryCard,
} from '../toy/toyData.ts';
import type {
  BattleCardDef,
  BattleCardId,
  BattleTag,
  BossDef,
  BossId,
  Formation,
  RoomMood,
} from './battleTypes.ts';

interface BattleCardSpec {
  order: number;
  shortName: string;
  tag: BattleTag;
  tagLabel: string;
  baseDmg: number;
  effectTitle: string;
  effectDetail: string;
  chainHint: string;
}

const BATTLE_CARD_SPECS: Record<BattleCardId, BattleCardSpec> = {
  story_01: {
    order: 1,
    shortName: '脱口秀替人尴尬',
    tag: 'icebreak',
    tagLabel: '🧊 破冰',
    baseDmg: 20,
    effectTitle: '破冰暖场',
    effectDetail: '开场前气氛为「安静」时：额外 +14 伤害，升温至「暖场」且倍率 +0.5×（可跨 Boss 1 首槽冷场）。',
    chainHint: '安静开场 +14 并升暖场 +0.5×',
  },
  story_03: {
    order: 2,
    shortName: '拧瓶盖当逗号',
    tag: 'icebreak',
    tagLabel: '🧊 破冰',
    baseDmg: 18,
    effectTitle: '水瓶盾反',
    effectDetail: '「安静」时升温至「暖场」并 +0.5×；固定获得 1 层可跨轮保留的「💧水瓶盾」，抵挡哈欠波并反升 +0.5×。',
    chainHint: '恒挂💧水瓶盾挡哈欠波',
  },
  story_02: {
    order: 3,
    shortName: '聊八卦走神了',
    tag: 'setup',
    tagLabel: '🔥 铺垫',
    baseDmg: 18,
    effectTitle: '顺滑递话',
    effectDetail: '未受冷场压制时气氛升 1 档；无论是否遇冷，固定传递 +12 伤害给下一槽（可跨轮传递）。',
    chainHint: '升 1 档并注下槽 +12 伤',
  },
  story_05: {
    order: 4,
    shortName: '3D排练硬假笑',
    tag: 'setup',
    tagLabel: '🔥 铺垫',
    baseDmg: 20,
    effectTitle: '倍率蓄力',
    effectDetail: '未受冷场压制时气氛升 1 档，并传递 +1.0× 倍率给下一槽（可跨轮传递）。',
    chainHint: '升 1 档并注下槽 +1.0×',
  },
  story_04: {
    order: 5,
    shortName: '没听见再说一遍',
    tag: 'echo',
    tagLabel: '🔁 回响',
    baseDmg: 14,
    effectTitle: '回响复发',
    effectDetail: '第 2/3/4 号位出招且 Boss 仍存活时，按同轮前 1 槽卡的基础+永久强化值再打出 1 次复发伤害（不吃+12、不重发特效）。',
    chainHint: '2~4号位复发同轮前槽基础伤',
  },
  story_06: {
    order: 6,
    shortName: '高光功能没了',
    tag: 'finisher',
    tagLabel: '⚡ 爆点',
    baseDmg: 22,
    effectTitle: '高光翻倍',
    effectDetail: '出招前气氛处于「刷屏」且倍率 ≥ ×1.5 时，本槽主攻击伤害直接 ×2！',
    chainHint: '刷屏且 ≥×1.5 时主伤 ×2',
  },
  story_07: {
    order: 7,
    shortName: '讲完卡组捡弹幕',
    tag: 'finisher',
    tagLabel: '⚡ 爆点',
    baseDmg: 20,
    effectTitle: '捡弹幕追击',
    effectDetail: '置于第 3/4 号位时，主攻后再追击 round(12 × 当前倍率) 点弹幕伤害，并将气氛直推「刷屏」、倍率 +1.0×。',
    chainHint: '3/4号位追击并推满刷屏 +1.0×',
  },
};

function buildBattleCard(id: BattleCardId): BattleCardDef {
  const source: ToyStoryCard | undefined = TOY_CARD_BY_ID[id];
  if (!source) {
    throw new Error(`Missing audited card "${id}" in TOY_CARD_BY_ID`);
  }
  const spec = BATTLE_CARD_SPECS[id];
  return {
    id,
    order: spec.order,
    shortName: spec.shortName,
    fullTitle: source.title,
    tag: spec.tag,
    tagLabel: spec.tagLabel,
    baseDmg: spec.baseDmg,
    summary: source.summary,
    effectTitle: spec.effectTitle,
    effectDetail: spec.effectDetail,
    chainHint: spec.chainHint,
    quote_id: source.quote_id,
    verbatim_quote: source.verbatim_quote,
    quote_tier: source.quote_tier,
    askbox_state: source.askbox_state,
    allow_bilibili_jump: source.allow_bilibili_jump,
    episode_date: source.episode_date,
    bvid: source.bvid,
    part: source.part,
    clip_start_sec: source.clip_start_sec,
    clip_end_sec: source.clip_end_sec,
    hms: source.hms,
    danmaku: [
      { ...source.danmaku[0] },
      { ...source.danmaku[1] },
      { ...source.danmaku[2] },
    ],
  };
}

export const ALL_BATTLE_CARD_IDS: readonly BattleCardId[] = [
  'story_01',
  'story_02',
  'story_03',
  'story_04',
  'story_05',
  'story_06',
  'story_07',
] as const;

export const BATTLE_CARDS: readonly BattleCardDef[] = ALL_BATTLE_CARD_IDS.map((id) =>
  buildBattleCard(id)
);

export const BATTLE_CARD_BY_ID: Record<BattleCardId, BattleCardDef> = Object.fromEntries(
  BATTLE_CARDS.map((c) => [c.id, c])
) as Record<BattleCardId, BattleCardDef>;

export const BATTLE_PACK_VERSION = 'v4.1-battle-toy';
export const BATTLE_DISCLAIMER_NOTE = TOY_DISCLAIMER_NOTE;
export const BATTLE_GOODNIGHT_DANMAKU = TOY_GOODNIGHT_DANMAKU;

export const DEFAULT_FORMATION_NIGHT1: Formation = [
  'story_02',
  'story_06',
  'story_04',
  'story_01',
];

export const INITIAL_POOL_IDS: readonly BattleCardId[] = [
  'story_03',
  'story_05',
  'story_07',
] as const;

export const UPGRADE_BONUS = 6;
export const COMBO_MIN = 1.0;
export const COMBO_MAX = 3.0;

export const MOOD_ORDER: readonly RoomMood[] = ['quiet', 'warm', 'hyped'] as const;

export const MOOD_LABEL: Record<RoomMood, string> = {
  quiet: '安静',
  warm: '暖场',
  hyped: '刷屏',
};

export const BOSSES: Record<BossId, BossDef> = {
  boss_cold: {
    id: 'boss_cold',
    night: 1,
    name: '冷场空气怪',
    maxHp: 300,
    rounds: 2,
    passiveTitle: '开场冷气压',
    passiveRule:
      '每轮第 1 槽若不是「🧊 破冰」卡，本槽主伤减半，且不升温、不加倍率（聊八卦走神了传给下槽的 +12 伤害仍生效）。',
    prepHint: '第 1 槽需要先暖开冷气压，再把升温与铺垫连成一线。',
  },
  boss_sleep: {
    id: 'boss_sleep',
    night: 2,
    name: '凌晨三点睡神',
    maxHp: 360,
    rounds: 2,
    passiveTitle: '哈欠波',
    passiveRule:
      '每轮第 2 槽结束后袭来：有「💧 水瓶盾」会消耗盾并反升 +0.5× 且保留气氛；无盾则气氛跌回安静、倍率归 ×1.0（已传给下槽的增益不清空）。',
    prepHint: '第 2 槽后会遭遇【哈欠波】，试试补进水瓶盾反制或重组后半段爆发。',
  },
};
