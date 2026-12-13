import cards186Raw from '../../../data/curated/cards_186_v5.json' with { type: 'json' };
import type {
  Archetype,
  ArchetypeMeta,
  BattleCardDef,
  BattleCardId,
  BattleDanmaku,
  BossDef,
  BossId,
  CardMechanics,
  CardRarity,
  CardRole,
  CardSkin,
  DeviceDef,
  DeviceId,
  FloorBossConfig,
  RoomMood,
  StarterPackDef,
  StarterPackId,
} from './battleTypes.ts';

interface RawCardJsonEntry {
  id: string;
  origin: string;
  archetype: Archetype;
  skin: CardSkin;
  existingArt: string | null;
  scenePropHint: string;
  shortName: string;
  fullTitle: string;
  summary: string;
  quote_id: string;
  bvid: string;
  part: string;
  episode_date: string;
  hms: string;
  clip_start_sec: number;
  verbatim_quote: string;
  quote_tier: 'verbatim';
  askbox_state: 'streamer_self_statement';
  allow_bilibili_jump: true;
  danmaku: Array<{
    text: string;
    id: string;
    ep: string;
    hms: string;
    sem: string;
  }>;
  rarity: CardRarity;
  roleLabel: string;
  baseDmg: number;
  isIcebreak: boolean;
  effectShort: string;
  mechanics: CardMechanics;
}

export const ARCHETYPES: readonly Archetype[] = ['barrage', 'echo', 'amp', 'guard'] as const;

export const ARCHETYPE_META: Record<Archetype, ArchetypeMeta> = {
  barrage: {
    id: 'barrage',
    label: '💬 弹幕流',
    shortLabel: '弹幕',
    glyph: '💬',
    accentColor: '#38bdf8',
  },
  echo: {
    id: 'echo',
    label: '🔁 回响流',
    shortLabel: '回响',
    glyph: '🔁',
    accentColor: '#c084fc',
  },
  amp: {
    id: 'amp',
    label: '⚡ 蓄力流',
    shortLabel: '蓄力',
    glyph: '⚡',
    accentColor: '#fbbf24',
  },
  guard: {
    id: 'guard',
    label: '💧 盾反流',
    shortLabel: '盾反',
    glyph: '💧',
    accentColor: '#34d399',
  },
};

function inferCardRole(raw: RawCardJsonEntry): CardRole {
  if (BASE_4_SET.has(raw.id)) return 'starter_base';
  if (raw.rarity === 'high') return 'finisher';
  if (
    raw.mechanics.barrageEffect?.barrageBonusAfter ||
    raw.mechanics.echoEffect?.selfGrowthOnEchoed ||
    raw.mechanics.stateEffect?.carryDmgDelta
  ) {
    return 'scaler';
  }
  if (raw.mechanics.echoEffect?.armNextEchoBoost || raw.mechanics.guardEffect?.shieldConvertToCarry) {
    return 'bridge';
  }
  return 'engine';
}

const BASE_4_SET = new Set<string>(['story_08', 'story_04', 'story_02', 'story_01']);

function buildNaturalEffectDetail(raw: RawCardJsonEntry): string {
  const icePrefix = raw.isIcebreak ? '❄️ 破冰开场：置于首槽可融解早八冷气压。' : '';
  const rarityNote =
    raw.rarity === 'high'
      ? '高罕 ★ 故事卡：上场发动满足高光条件（受设置与单场 0–3 次剩余额度限制，可触发 22:00 回忆闪回）。'
      : '★+8 强化后可解锁 22:00 回忆闪回资格（受设置与单场 0–3 次剩余额度限制）。';
  return `${icePrefix}${raw.effectShort} · ${rarityNote}`;
}

/**
 * Guarantees returning a contiguous substring of `verbatimQuote` for Cut-in / short UI frames.
 */
export function extractVerbatimSnippet(verbatimQuote: string, maxChars = 34): string {
  const quote = verbatimQuote;
  if (quote.length <= maxChars) return quote;
  const punct = ['。', '？', '！', '，', ',', '?', '!'];
  for (let i = Math.min(quote.length - 1, maxChars); i >= Math.floor(maxChars * 0.55); i -= 1) {
    if (punct.includes(quote[i])) {
      const candidate = quote.slice(0, i + 1);
      if (quote.includes(candidate)) return candidate;
    }
  }
  return quote.slice(0, maxChars);
}

const RAW_CARDS = (cards186Raw as { cards: RawCardJsonEntry[] }).cards;

export const BATTLE_CARDS: readonly BattleCardDef[] = RAW_CARDS.map((raw) => {
  const danmakuTuple: [BattleDanmaku, BattleDanmaku, BattleDanmaku] = [
    {
      text: raw.danmaku[0].text,
      episodeId: raw.danmaku[0].ep,
      timestampHms: raw.danmaku[0].hms,
      danmakuSourceId: raw.danmaku[0].id,
    },
    {
      text: raw.danmaku[1].text,
      episodeId: raw.danmaku[1].ep,
      timestampHms: raw.danmaku[1].hms,
      danmakuSourceId: raw.danmaku[1].id,
    },
    {
      text: raw.danmaku[2].text,
      episodeId: raw.danmaku[2].ep,
      timestampHms: raw.danmaku[2].hms,
      danmakuSourceId: raw.danmaku[2].id,
    },
  ];
  return {
    id: raw.id,
    origin: raw.origin,
    archetype: raw.archetype,
    rarity: raw.rarity,
    skin: raw.skin,
    existingArt: raw.existingArt,
    scenePropHint: raw.scenePropHint,
    role: inferCardRole(raw),
    roleLabel: raw.roleLabel,
    baseDmg: raw.baseDmg,
    isIcebreak: raw.isIcebreak,
    isNewInV42: raw.origin === 'v4.2_frozen',
    shortName: raw.shortName,
    fullTitle: raw.fullTitle,
    summary: raw.summary,
    effectTitle: raw.roleLabel,
    effectShort: raw.effectShort,
    effectDetail: buildNaturalEffectDetail(raw),
    compactHint: raw.effectShort,
    mechanics: raw.mechanics,
    quote_id: raw.quote_id,
    verbatim_quote: raw.verbatim_quote,
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: raw.episode_date,
    bvid: raw.bvid,
    part: raw.part,
    clip_start_sec: raw.clip_start_sec,
    hms: raw.hms,
    danmaku: danmakuTuple,
  };
});

export const BATTLE_CARD_BY_ID: Record<BattleCardId, BattleCardDef> = Object.fromEntries(
  BATTLE_CARDS.map((c) => [c.id, c])
);

export const ALL_BATTLE_CARD_IDS: readonly BattleCardId[] = BATTLE_CARDS.map((c) => c.id);

export const HIGH_RARITY_CARD_IDS: readonly BattleCardId[] = BATTLE_CARDS.filter(
  (c) => c.rarity === 'high'
).map((c) => c.id);

export const BASE_4_CARDS: readonly [BattleCardId, BattleCardId, BattleCardId, BattleCardId] = [
  'story_08',
  'story_04',
  'story_02',
  'story_01',
] as const;

export const STARTER_PACKS: Record<StarterPackId, StarterPackDef> = {
  pack_barrage: {
    id: 'pack_barrage',
    archetype: 'barrage',
    name: '弹幕连射启程包',
    addCards: ['story_09', 'story_10'],
    mechanicHint: '主堆弹幕发射次数与全弹幕加伤，越到后程齐射越密、无视护甲。',
  },
  pack_echo: {
    id: 'pack_echo',
    archetype: 'echo',
    name: '复读回响启程包',
    addCards: ['story_12', 'story_13'],
    mechanicHint: '反复复发大核「老说不重复太难」，每次被复发都会在本场永久 +8 成长。',
  },
  pack_amp: {
    id: 'pack_amp',
    archetype: 'amp',
    name: '倍率蓄力启程包',
    addCards: ['story_05', 'story_06'],
    mechanicHint: '不断蓄积持久伤害与倍率池，喂给「高光功能没了」打出翻倍破甲暴击。',
  },
  pack_guard: {
    id: 'pack_guard',
    archetype: 'guard',
    name: '稳场盾反启程包',
    addCards: ['story_03', 'story_18'],
    mechanicHint: '高速叠加水瓶盾（至多 5 层），兼顾穿甲盾刺、挡干扰反震与耗盾爆裂。',
  },
};

export const ALL_STARTER_PACK_IDS: readonly StarterPackId[] = [
  'pack_barrage',
  'pack_echo',
  'pack_amp',
  'pack_guard',
] as const;

export const DEVICES: Record<DeviceId, DeviceDef> = {
  dev_01: {
    id: 'dev_01',
    name: '直连麦（无降噪）',
    archetype: 'barrage',
    glyph: '🎤',
    shortTag: '💬 弹幕专精',
    ruleText: '每发弹幕追击额外 +5 伤；累计弹幕次数每跨过 4 的倍数（未致死时），立即升 1 档直播间气氛。',
  },
  dev_02: {
    id: 'dev_02',
    name: '回声混响器',
    archetype: 'echo',
    glyph: '🎛️',
    shortTag: '🔁×💬 混响桥',
    ruleText: '每次回响复发伤害 ×1.25；复发命中且未致死时追加 1 条穿甲弹幕（计入弹幕总数并联动直连麦升档）。',
  },
  dev_03: {
    id: 'dev_03',
    name: '提词器备忘录',
    archetype: 'amp',
    glyph: '📝',
    shortTag: '⚡ 蓄力专精',
    ruleText: '倍率上限从 ×3.0 扩至 ×3.5；进入第 2 轮时，额外往蓄力伤害池注入 +6（受 30 上限约束）。',
  },
  dev_04: {
    id: 'dev_04',
    name: '罐头笑声按钮',
    archetype: 'guard',
    glyph: '🔘',
    shortTag: '💧 盾反专精',
    ruleText: '每战开局自带 1 层水瓶盾；护盾每次减少 k 层（挡干扰或主动爆盾），每层追加 +15 穿甲反震伤。',
  },
  dev_05: {
    id: 'dev_05',
    name: '备用电池',
    archetype: 'hybrid',
    glyph: '🔋',
    shortTag: '跨流派 · 首尾',
    ruleText: '第 1 号位与第 6 号位基础伤 +6；回响复发 1 号位时，也会完整继承这 +6 基础加成。',
  },
  dev_06: {
    id: 'dev_06',
    name: '静音弹幕池',
    archetype: 'hybrid',
    glyph: '🔇',
    shortTag: '跨流派 · 纯度',
    ruleText: '恰好 2 流派且各 ≥2 张时全队基础伤 +4；同流派 ≥4 张时 6 号位全伤害 ×1.25（4+2 可依次叠加）。',
  },
};

export const ALL_DEVICE_IDS: readonly DeviceId[] = [
  'dev_01',
  'dev_02',
  'dev_03',
  'dev_04',
  'dev_05',
  'dev_06',
] as const;

export const BOSSES: Record<BossId, BossDef> = {
  boss_1: {
    id: 'boss_1',
    night: 1,
    name: '周一早八冷气压',
    maxHp: 500,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '早八冷气压',
    passiveRule:
      '首槽入槽若处于「安静」且不是❄️破冰卡，本槽主伤 ×0.7 且不触发自身升温与蓄力增量；第 4 层起 2 号位后追加【寒流回压】。',
    prepHint: '第 1 号位放❄️破冰卡暖开早八空气；第 4 层起注意在 2 号位后备盾防寒流回压。',
    disruptionSlot: null,
    disruptionName: null,
  },
  boss_2: {
    id: 'boss_2',
    night: 2,
    name: '凌晨三点睡神',
    maxHp: 660,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '哈欠波（3号位后）',
    passiveRule:
      '每轮第 3 号位后袭来：有💧盾消 1 盾保气氛并 +0.5×（带护盾反震卡或按钮可反震）；无盾则归安静 ×1.0 且蓄力倍率折半；第 4 层起具备 65% 现实护甲。',
    prepHint: '每轮第 3 号位后遭遇【哈欠波】，留盾挡反或错开蓄力爆发节奏都很关键。',
    disruptionSlot: 3,
    disruptionName: '哈欠波',
  },
  boss_3: {
    id: 'boss_3',
    night: 3,
    name: '论文预答辩魔像',
    maxHp: 800,
    armorThreshold: 520,
    rounds: 2,
    passiveTitle: '现实护甲＋催稿追问（4号位后）',
    passiveRule:
      '护甲线以上仅常规主攻减伤 30%，弹幕/复发/高光×2/盾系全穿甲；每轮第 4 号位后【催稿追问】无盾将令第 5 号位基础伤 -25%。',
    prepHint: '先用穿甲特效击碎护甲线，并注意第 4 号位后的【催稿追问】保护 5 号位！',
    disruptionSlot: 4,
    disruptionName: '催稿追问',
  },
};

function round10(x: number): number {
  return Math.round(x / 10) * 10;
}

export function getFloorBossConfig(floor: number, bossId: BossId): FloorBossConfig {
  if (floor === 1) return { floor: 1, bossId: 'boss_1', maxHp: 500, armorThreshold: null, slot2ColdGust: false };
  if (floor === 2) return { floor: 2, bossId: 'boss_2', maxHp: 660, armorThreshold: null, slot2ColdGust: false };
  if (floor === 3) return { floor: 3, bossId: 'boss_3', maxHp: 800, armorThreshold: 520, slot2ColdGust: false };

  const d = floor - 4;
  const floorBaseHp = round10(1060 + 130 * d + 14 * d * d);
  const mechFactor = bossId === 'boss_1' ? 1.04 : bossId === 'boss_2' ? 1.02 : 0.92;
  const maxHp = round10(floorBaseHp * mechFactor);
  const armorThreshold = Math.round(maxHp * 0.65);
  return {
    floor,
    bossId,
    maxHp,
    armorThreshold,
    slot2ColdGust: bossId === 'boss_1',
  };
}

export const BATTLE_PACK_VERSION = 'v5.0-formal-186';
export const BATTLE_DISCLAIMER_NOTE = '*筛选由AI完成，可能存在不准确的情况';
export const BATTLE_GOODNIGHT_DANMAKU = ['晚安喜欢你', '晚安轴宝', '下班儿下班儿下班儿'] as const;

export const UPGRADE_DELTA = 8;
export const SHIELD_CAP = 5;
export const CARRY_DMG_CAP = 30;
export const CARRY_COMBO_CAP = 1.0;

export const MOOD_ORDER: readonly RoomMood[] = ['quiet', 'warm', 'hyped'] as const;
export const MOOD_LABEL: Record<RoomMood, string> = {
  quiet: '安静',
  warm: '暖场',
  hyped: '刷屏',
};
