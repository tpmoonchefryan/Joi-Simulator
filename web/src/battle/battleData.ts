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
  const icePrefix = raw.isIcebreak ? '破冰开场：置于首槽可驱散早八冷气压。' : '';
  const rarityNote =
    raw.rarity === 'high'
      ? '珍藏 ★ 故事卡：发动满足高光时刻时，可浮现 22:00 直播间回忆闪回。'
      : '鎏金 ★+8 强化后，在战斗高光时刻可唤醒 22:00 直播间回忆闪回。';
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
    ruleText: '每战开局自带 1 层水瓶盾；水瓶盾每减少 1 层（抵挡干扰或主动爆盾），追加 +15 穿甲反震伤。',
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
  dev_07: {
    id: 'dev_07',
    name: '机械青轴小键盘',
    archetype: 'barrage',
    glyph: '⌨️',
    shortTag: '💬 弹幕首轮',
    ruleText: '第 1 轮每次发射弹幕时数量额外 +1；每场首波弹幕每发额外 +6 穿甲伤。',
  },
  dev_08: {
    id: 'dev_08',
    name: '双屏弹幕提词器',
    archetype: 'barrage',
    glyph: '🖥️',
    shortTag: '💬×⚡ 弹幕叠势',
    ruleText: '累计弹幕每跨过 6 的倍数（未致死时），心理倍率 +0.25× 并向蓄力伤害池注入 +5。',
  },
  dev_09: {
    id: 'dev_09',
    name: '深夜冰美式特调',
    archetype: 'barrage',
    glyph: '☕',
    shortTag: '💬 破冰追弹',
    ruleText: '每轮第 1 号位若为破冰卡（或开场已暖场），额外追射 2 发穿甲弹幕。',
  },
  dev_10: {
    id: 'dev_10',
    name: '双卡座复录磁带机',
    archetype: 'echo',
    glyph: '📼',
    shortTag: '🔁 首复重击',
    ruleText: '每轮首次回响复发伤害 ×1.25，并在触发后向蓄力伤害池注入 +6（受 30 上限约束）。',
  },
  dev_11: {
    id: 'dev_11',
    name: '金色星光书签夹',
    archetype: 'echo',
    glyph: '🔖',
    shortTag: '🔁 复发成长',
    ruleText: '任意槽位每被回响复发 1 次，该回忆本场基础伤永久 +6（主攻与再复发同享）。',
  },
  dev_12: {
    id: 'dev_12',
    name: '环形监听耳机',
    archetype: 'echo',
    glyph: '🎧',
    shortTag: '🔁×⚡ 蓄力桥接',
    ruleText: '每次回响复发时，顺带将当前蓄力伤害池的 35%（向上取整）附加到本次复发伤害中。',
  },
  dev_13: {
    id: 'dev_13',
    name: '暖橘小夜灯',
    archetype: 'amp',
    glyph: '💡',
    shortTag: '⚡ 稳态叠倍',
    ruleText: '第 1 轮每当回忆卡推升气氛或心理倍率时，倍率额外 +0.15×（受倍率上限约束）。',
  },
  dev_14: {
    id: 'dev_14',
    name: '花坊干花香薰瓶',
    archetype: 'amp',
    glyph: '🏺',
    shortTag: '⚡ 蓄力溢伤',
    ruleText: '每次往蓄力池注能额外 +2；蓄力池溢出 30 上限时，每溢出 1 点转为 2 点穿甲直伤（单槽至多 36 伤）。',
  },
  dev_15: {
    id: 'dev_15',
    name: '演播室场记板',
    archetype: 'amp',
    glyph: '🎬',
    shortTag: '⚡ 尾槽终拍',
    ruleText: '第 2 轮第 5 与第 6 号位主攻伤害 ×1.18；若触发高光倍率，再追加 +16 穿甲伤。',
  },
  dev_16: {
    id: 'dev_16',
    name: '大号保温吨吨桶',
    archetype: 'guard',
    glyph: '🥤',
    shortTag: '💧 溢盾穿甲',
    ruleText: '获得水瓶盾超出 5 层上限时，每溢出 1 层立即转为 +18 穿甲冲锋伤。',
  },
  dev_17: {
    id: 'dev_17',
    name: '轴芯橘子抱枕',
    archetype: 'guard',
    glyph: '🍊',
    shortTag: '💧 挡后增伤',
    ruleText: '每次消耗水瓶盾成功抵挡首领干扰后，下一槽位基础伤额外 +14。',
  },
  dev_18: {
    id: 'dev_18',
    name: '防喷罩金属滤网',
    archetype: 'guard',
    glyph: '🛡️',
    shortTag: '💧 留盾升倍',
    ruleText: '第 1 轮结束转入第 2 轮时，每保留 1 层水瓶盾，心理倍率 +0.2×（至多 +0.8×）。',
  },
  dev_19: {
    id: 'dev_19',
    name: '22:00 霓虹灯牌',
    archetype: 'hybrid',
    glyph: '🪧',
    shortTag: '跨流派 · 暖开',
    ruleText: '全队基础伤 +3；首槽自动免受早八冷气压压制，并在第 1 号位出手后额外 +0.2× 心理倍率。',
  },
  dev_20: {
    id: 'dev_20',
    name: '通勤降噪耳塞盒',
    archetype: 'hybrid',
    glyph: '🎧',
    shortTag: '跨流派 · 免控',
    ruleText: '每场首次遭遇首领干扰且无水瓶盾时，免除该次惩罚并令心理倍率 +0.2×（限 1 次）。',
  },
  dev_21: {
    id: 'dev_21',
    name: '手写感谢明信片',
    archetype: 'hybrid',
    glyph: '✉️',
    shortTag: '跨流派 · 珍藏',
    ruleText: '队伍每携带 1 张珍藏 ★ 故事卡或 ★+8 强化回忆，全队基础伤 +3（至多 +12）。',
  },
  dev_22: {
    id: 'dev_22',
    name: '像素招财小橘猫',
    archetype: 'hybrid',
    glyph: '🐈',
    shortTag: '跨流派 · 追击',
    ruleText: '单场首次打出高光一击或击破首领现实护甲线时，追加 +28 穿甲应援伤。',
  },
  dev_23: {
    id: 'dev_23',
    name: '便携补光环形灯',
    archetype: 'hybrid',
    glyph: '⭕',
    shortTag: '跨流派 · 强化',
    ruleText: '所有已强化（★+8）的回忆卡基础伤额外 +10（回响复发该槽时完整继承）。',
  },
  dev_24: {
    id: 'dev_24',
    name: '满电应援荧光棒',
    archetype: 'hybrid',
    glyph: '🪄',
    shortTag: '跨流派 · 终结',
    ruleText: '每轮第 6 号位结算结束时，若心理倍率 ≥×2.0 或累计弹幕/复发 ≥6 次，爆发 +24 穿甲伤。',
  },
};

export const ALL_DEVICE_IDS: readonly DeviceId[] = [
  'dev_01',
  'dev_02',
  'dev_03',
  'dev_04',
  'dev_05',
  'dev_06',
  'dev_07',
  'dev_08',
  'dev_09',
  'dev_10',
  'dev_11',
  'dev_12',
  'dev_13',
  'dev_14',
  'dev_15',
  'dev_16',
  'dev_17',
  'dev_18',
  'dev_19',
  'dev_20',
  'dev_21',
  'dev_22',
  'dev_23',
  'dev_24',
] as const;

export const SHALLOW_BOSS_IDS: readonly BossId[] = ['boss_1', 'boss_2', 'boss_4', 'boss_5'] as const;
export const MID_BOSS_IDS: readonly BossId[] = ['boss_6', 'boss_7', 'boss_8', 'boss_9'] as const;
export const DEEP_BOSS_IDS: readonly BossId[] = ['boss_3', 'boss_10', 'boss_11', 'boss_12'] as const;
export const ALL_BOSS_IDS: readonly BossId[] = [
  ...SHALLOW_BOSS_IDS,
  ...MID_BOSS_IDS,
  ...DEEP_BOSS_IDS,
] as const;

export const BOSSES: Record<BossId, BossDef> = {
  boss_1: {
    id: 'boss_1',
    tier: 'shallow',
    night: 1,
    name: '周一早八冷气压',
    maxHp: 500,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '早八冷气压',
    passiveRule:
      '首槽入槽若处于「安静」且不是破冰卡，本槽主伤 ×0.7 且不触发自身升温与蓄力增量；第 4 层起 2 号位后追加【寒流回压】。',
    prepHint: '第 1 号位放破冰卡暖开早八空气；第 4 层起注意在 2 号位后备盾防寒流回压。',
    disruptionSlot: null,
    disruptionName: null,
  },
  boss_2: {
    id: 'boss_2',
    tier: 'shallow',
    night: 2,
    name: '凌晨三点睡神',
    maxHp: 660,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '哈欠波（3号位后）',
    passiveRule:
      '每轮第 3 号位后袭来：有盾消 1 盾保气氛并 +0.5×（带护盾反震卡或按钮可反震）；无盾则归安静 ×1.0 且蓄力倍率折半；第 4 层起具备 65% 现实护甲。',
    prepHint: '每轮第 3 号位后遭遇【哈欠波】，留盾挡反或错开蓄力爆发节奏都很关键。',
    disruptionSlot: 3,
    disruptionName: '哈欠波',
  },
  boss_3: {
    id: 'boss_3',
    tier: 'deep',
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
  boss_4: {
    id: 'boss_4',
    tier: 'shallow',
    night: 1,
    name: '早高峰挤铁沙丁怪',
    maxHp: 480,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '车厢挤压＋前段连射增效',
    passiveRule:
      '本轮累计弹幕未达 3 发前，第 4–6 号位常规主攻受拥挤减损 ×0.85；前 3 号位发射的弹幕每发额外 +3 伤；第 4 层起 2 号位后追加【急刹推挤】。',
    prepHint: '把弹幕或连携发起牌尽量摆在前 3 槽，早早打出 3 发弹幕即可解除车厢拥挤减伤。',
    disruptionSlot: 2,
    disruptionName: '急刹推挤',
  },
  boss_5: {
    id: 'boss_5',
    tier: 'shallow',
    night: 1,
    name: '暴雨没带伞水洼兽',
    maxHp: 620,
    armorThreshold: null,
    rounds: 2,
    passiveTitle: '骤雨倾盆（4号位后）',
    passiveRule:
      '每轮第 4 号位后遭遇【骤雨倾盆】：有水瓶盾消 1 盾反震、+0.5× 并向蓄力池注入 +8；无盾则气氛回退 1 档且心理倍率 -0.25×。',
    prepHint: '第 1–4 槽备好 1 层水瓶盾不仅能防淋湿降档，还能趁机白拿 +8 蓄力顺风爆发。',
    disruptionSlot: 4,
    disruptionName: '骤雨倾盆',
  },
  boss_6: {
    id: 'boss_6',
    tier: 'mid',
    night: 2,
    name: '连环消息红点怪',
    maxHp: 1060,
    armorThreshold: 689,
    rounds: 2,
    passiveTitle: '65% 现实护甲＋99+连环催促（3号位后）',
    passiveRule:
      '具备 65% 现实护甲；每轮前 3 槽若已打出弹幕追击或回响复发则清空红点并 +0.2×；否则第 3 号位后【99+连环催促】无盾将使下槽基础伤 -25% 并降气氛。',
    prepHint: '前 3 号位放入任一弹幕追击或回响复发记忆即可直接消掉 99+ 红点，顺便赚 +0.2×。',
    disruptionSlot: 3,
    disruptionName: '99+连环催促',
  },
  boss_7: {
    id: 'boss_7',
    tier: 'mid',
    night: 2,
    name: '周五临下班改稿魔',
    maxHp: 1040,
    armorThreshold: 676,
    rounds: 2,
    passiveTitle: '65% 现实护甲＋返工长卷（2号位后）',
    passiveRule:
      '具备 65% 现实护甲；每轮第 2 号位后甩出【返工长卷】：若前 2 槽已触发回响复发则免受波及；否则无盾将令本轮 #3/#4 号位基础伤 -20%。',
    prepHint: '第 2 号位摆「复发前槽」可一回合定稿防返工，或准备水瓶盾硬挡长卷。',
    disruptionSlot: 2,
    disruptionName: '返工长卷',
  },
  boss_8: {
    id: 'boss_8',
    tier: 'mid',
    night: 3,
    name: '月底账单巨鳄',
    maxHp: 1000,
    armorThreshold: 650,
    rounds: 2,
    passiveTitle: '重甲收银颚（减伤35%）＋账单扣款（4号位后）',
    passiveRule:
      '65% 护甲线以上常规主攻减伤 35%（首次击破护甲线令心理倍率 +0.3×）；每轮第 4 号位后【账单扣款】无盾会扣减当前蓄力伤害池 50%。',
    prepHint: '优先用穿甲弹幕、回响或高光×2咬碎护甲线，保住后段蓄力伤害池不被扣半。',
    disruptionSlot: 4,
    disruptionName: '账单扣款',
  },
  boss_9: {
    id: 'boss_9',
    tier: 'mid',
    night: 2,
    name: '断网转圈加载幽灵',
    maxHp: 1060,
    armorThreshold: 689,
    rounds: 2,
    passiveTitle: '65% 现实护甲＋缓冲转圈（3号位后）',
    passiveRule:
      '具备 65% 现实护甲；每轮第 3 号位后【缓冲转圈】无盾时若处于「刷屏」将跌回暖场且蓄力倍率池折半；第 1 轮转第 2 轮时额外吞噬 4 点残留蓄力。',
    prepHint: '在 3 号位后留盾防断网跌档，第 2 轮开局靠破冰或回响快速拉回刷屏节奏。',
    disruptionSlot: 3,
    disruptionName: '缓冲转圈',
  },
  boss_10: {
    id: 'boss_10',
    tier: 'deep',
    night: 3,
    name: '社恐聚餐圆桌魅影',
    maxHp: 790,
    armorThreshold: 514,
    rounds: 2,
    passiveTitle: '目光轮转＋敬酒点名（3号位后）',
    passiveRule:
      '具备 65% 现实护甲；同轮若相邻槽位属于同一流派，后槽常规主攻效率 ×0.82（交替流派无损）；每轮第 3 号位后【敬酒点名】无盾令下槽基础伤 -25%。',
    prepHint: '将不同流派回忆交错排开可完全规避目光递减，第 3 槽后备盾防敬酒点名。',
    disruptionSlot: 3,
    disruptionName: '敬酒点名',
  },
  boss_11: {
    id: 'boss_11',
    tier: 'deep',
    night: 3,
    name: '周日夜晚焦虑漩涡',
    maxHp: 790,
    armorThreshold: 514,
    rounds: 2,
    passiveTitle: '65% 现实护甲＋周一倒计时（4号位后）',
    passiveRule:
      '具备 65% 现实护甲；每轮第 4 号位后【周一倒计时】无盾时：若心理倍率不足 ×1.8 则倍率 -0.35× 并降 1 档气氛，达到 ×1.8 以上仅清空蓄力倍率池。',
    prepHint: '前 4 槽积极升温叠加至 ×1.8 以上或持水瓶盾护体，稳住第 5、6 槽终结爆发。',
    disruptionSlot: 4,
    disruptionName: '周一倒计时',
  },
  boss_12: {
    id: 'boss_12',
    tier: 'deep',
    night: 3,
    name: '年终考核KPI巨塔',
    maxHp: 800,
    armorThreshold: 520,
    rounds: 2,
    passiveTitle: '强化现实壁垒（减伤35%）＋末槽终审（5号位后）',
    passiveRule:
      '65% 护甲线以上常规主攻减伤 35%；每轮第 5 号位后发起【末槽终审】：有盾消盾反震并额外 +0.3×；无盾且护甲未破时第 6 号位基础伤 -25%。',
    prepHint: '务必在第 5 号位前击破现实护甲或留好水瓶盾迎战末槽终审，让 #6 槽全力收尾！',
    disruptionSlot: 5,
    disruptionName: '末槽终审',
  },
};

function round10(x: number): number {
  return Math.round(x / 10) * 10;
}

const BOSS_MECH_FACTOR: Record<BossId, number> = {
  boss_1: 1.04,
  boss_2: 1.02,
  boss_3: 0.92,
  boss_4: 1.01,
  boss_5: 1.02,
  boss_6: 1.0,
  boss_7: 0.98,
  boss_8: 0.94,
  boss_9: 1.0,
  boss_10: 0.95,
  boss_11: 0.96,
  boss_12: 0.93,
};

export function getFloorBossConfig(floor: number, bossId: BossId): FloorBossConfig {
  if (floor === 1) {
    const fixedHp: Partial<Record<BossId, number>> = {
      boss_1: 500,
      boss_2: 560,
      boss_4: 480,
      boss_5: 620,
    };
    const maxHp = fixedHp[bossId] ?? round10(500 * BOSS_MECH_FACTOR[bossId]);
    return { floor: 1, bossId, maxHp, armorThreshold: null, slot2ColdGust: false };
  }
  if (floor === 2) {
    const fixedHp: Partial<Record<BossId, number>> = {
      boss_2: 660,
      boss_1: 680,
      boss_4: 660,
      boss_5: 680,
    };
    const maxHp = fixedHp[bossId] ?? round10(660 * BOSS_MECH_FACTOR[bossId]);
    return { floor: 2, bossId, maxHp, armorThreshold: null, slot2ColdGust: false };
  }
  if (floor === 3) {
    const fixedHp: Partial<Record<BossId, number>> = {
      boss_3: 800,
      boss_10: 790,
      boss_11: 790,
      boss_12: 800,
    };
    const maxHp = fixedHp[bossId] ?? round10(800 * BOSS_MECH_FACTOR[bossId]);
    const armorThreshold = Math.round(maxHp * 0.65);
    return { floor: 3, bossId, maxHp, armorThreshold, slot2ColdGust: false };
  }

  const d = floor - 4;
  const floorBaseHp = round10(1060 + 130 * d + 14 * d * d);
  const maxHp = round10(floorBaseHp * BOSS_MECH_FACTOR[bossId]);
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
