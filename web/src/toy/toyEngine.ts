import {
  INITIAL_HAND_IDS,
  INITIAL_POOL_IDS,
  TOY_CARD_BY_ID,
  TOY_GOODNIGHT_DANMAKU,
  type HostAction,
  type NightVerdict,
  type RoomMood,
  type ToyDanmaku,
  type ToyMode,
  type ToyStoryCard,
} from './toyData.ts';

export type ToyPhase = 'planning' | 'between_segments' | 'settled';
export type PairCategory = 'signature' | 'positive' | 'neutral' | 'cooldown';

export interface PerformanceBeat {
  index: 1 | 2 | 3 | 4 | 5;
  kind: 'story_enter' | 'action_or_chain' | 'danmaku_burst' | 'mood_and_combo' | 'score_pop';
  title: string;
  detail: string;
  danmaku?: ToyDanmaku[];
  moodAfter?: RoomMood;
  comboAfter?: number;
  segVibe?: number;
  finisherDouble?: boolean;
  isColdWhiff?: boolean;
  shieldSaved?: boolean;
  coldPenalty?: number;
}

export interface SegmentResolution {
  segNum: 1 | 2 | 3;
  mode: ToyMode;
  playedCardIds: string[];
  action?: HostAction;
  moodBefore: RoomMood;
  comboBefore: number;
  smoothBefore: number;
  shieldBefore: boolean;
  moodAfter: RoomMood;
  comboAfter: number;
  baseRaw: number;
  cardCondBonus: number;
  synergyBonus: number;
  segVibe: number;
  coldPenalty: number;
  netVibeDelta: number;
  vibeAfter: number;
  finisherDouble: boolean;
  isColdWhiff: boolean;
  shieldSaved: boolean;
  isCooldown: boolean;
  headline: string;
  reasonText: string;
  beats: PerformanceBeat[];
}

export interface ToyNightState {
  mode: ToyMode;
  segmentsLeft: number;
  currentVibe: number;
  roomMood: RoomMood;
  comboMult: number;
  smoothThreadBonus: number;
  lastBaseVibe: number | null;
  bottleShield: boolean;
  handIds: string[];
  poolIds: string[];
  usedCounts: Record<string, number>;
  lastPair: [string, string] | null;
  phase: ToyPhase;
  isFinished: boolean;
  goalReached: boolean;
  verdict: NightVerdict | null;
  history: SegmentResolution[];
  lastResolution: SegmentResolution | null;
}

export interface ToyBPairClassification {
  category: PairCategory;
  label: string;
  description: string;
  bonus: number;
  comboDelta: number;
  moodNext: RoomMood;
  quietWhiff: boolean;
  isCooldown: boolean;
  signatureName?: string;
}

export interface ToyAActionPreview {
  title: string;
  detail: string;
  isColdWhiff: boolean;
  isCooldown: boolean;
  moodAfter: RoomMood;
  comboAfter: number;
}

const MOOD_ORDER: Record<RoomMood, number> = {
  quiet: 0,
  warm: 1,
  hyped: 2,
};

export const ROOM_MOOD_LABEL: Record<RoomMood, string> = {
  quiet: '安静',
  warm: '暖场',
  hyped: '刷屏中',
};

export const VERDICT_META: Record<NightVerdict, { label: string; badge: string; note: string }> = {
  god_stream: {
    label: '深夜神回',
    badge: '🌟 深夜神回',
    note: '全网切片预订！今晚状态与接梗浑然天成。',
  },
  smooth: {
    label: '顺利下播',
    badge: '✅ 顺利下播',
    note: '气氛稳稳过百，把今晚最好的留给了观众。',
  },
  cold_end: {
    label: '冷场收尾',
    badge: '❄️ 冷场收尾',
    note: '差了一口气没稳住 100 气氛，换个顺序再来一局！',
  },
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clampCombo(value: number): number {
  return Math.min(3.0, Math.max(1.0, round1(value)));
}

function maxMood(a: RoomMood, b: RoomMood): RoomMood {
  return MOOD_ORDER[a] >= MOOD_ORDER[b] ? a : b;
}

export function evaluateNightVerdict(vibe: number): NightVerdict {
  if (vibe >= 150) return 'god_stream';
  if (vibe >= 100) return 'smooth';
  return 'cold_end';
}

export function createToyState(mode: ToyMode): ToyNightState {
  const usedCounts: Record<string, number> = {};
  for (const id of [...INITIAL_HAND_IDS, ...INITIAL_POOL_IDS]) {
    usedCounts[id] = 0;
  }
  return {
    mode,
    segmentsLeft: 3,
    currentVibe: 0,
    roomMood: 'quiet',
    comboMult: 1.0,
    smoothThreadBonus: 0,
    lastBaseVibe: null,
    bottleShield: false,
    handIds: [...INITIAL_HAND_IDS],
    poolIds: [...INITIAL_POOL_IDS],
    usedCounts,
    lastPair: null,
    phase: 'planning',
    isFinished: false,
    goalReached: false,
    verdict: null,
    history: [],
    lastResolution: null,
  };
}

export function canOpenSupply(state: ToyNightState): boolean {
  return state.segmentsLeft === 3 && !state.isFinished && state.phase === 'planning';
}

export function getCardMaxUses(mode: ToyMode): number {
  return mode === 'toy_a' ? 1 : 2;
}

export function canUseCard(state: ToyNightState, cardId: string): boolean {
  const maxUses = getCardMaxUses(state.mode);
  return state.handIds.includes(cardId) && (state.usedCounts[cardId] ?? 0) < maxUses;
}

export function swapHandWithPool(
  state: ToyNightState,
  poolCardId: string,
  handCardId: string
): ToyNightState {
  if (!canOpenSupply(state)) {
    throw new Error('第 1 段开播后补给站已锁定，本夜不可再换卡。');
  }
  const poolIdx = state.poolIds.indexOf(poolCardId);
  const handIdx = state.handIds.indexOf(handCardId);
  if (poolIdx === -1) {
    throw new Error(`候选池中不存在故事卡: ${poolCardId}`);
  }
  if (handIdx === -1) {
    throw new Error(`现役手卡中不存在故事卡: ${handCardId}`);
  }

  const nextHand = [...state.handIds];
  const nextPool = [...state.poolIds];
  nextHand[handIdx] = poolCardId;
  nextPool[poolIdx] = handCardId;

  return {
    ...state,
    handIds: nextHand,
    poolIds: nextPool,
  };
}

export function canPlayToyBPair(
  state: ToyNightState,
  card1Id: string,
  card2Id: string
): { ok: boolean; reason?: string } {
  if (state.isFinished || state.segmentsLeft <= 0 || state.phase !== 'planning') {
    return { ok: false, reason: '当前不在选卡排段环节。' };
  }
  if (card1Id === card2Id) {
    return { ok: false, reason: '同一段必须选两张不同的故事卡。' };
  }
  if (!state.handIds.includes(card1Id) || !state.handIds.includes(card2Id)) {
    return { ok: false, reason: '所选卡片不在现役手卡内。' };
  }
  if ((state.usedCounts[card1Id] ?? 0) >= 2 || (state.usedCounts[card2Id] ?? 0) >= 2) {
    return { ok: false, reason: '每张卡每夜最多出场 2 次。' };
  }
  if (state.lastPair && state.lastPair[0] === card1Id && state.lastPair[1] === card2Id) {
    return { ok: false, reason: '不能连续两段完全沿用同一组先后顺序（可点击 ⇄ 换序）。' };
  }
  return { ok: true };
}

export function classifyToyBPair(
  c1: ToyStoryCard,
  c2: ToyStoryCard,
  moodBefore: RoomMood
): ToyBPairClassification {
  if (c1.id === c2.id) {
    throw new Error(`不可对同一张卡执行配对分类: ${c1.id}`);
  }

  const quietWhiff = c1.tag === 'punchline' || c1.tag === 'echo';

  // Signature combos (3)
  if (c1.id === 'story_01' && c2.id === 'story_05') {
    return {
      category: 'signature',
      signatureName: '【被迫营业笑！】',
      label: '【被迫营业笑！】+14 · +0.5×',
      description: '脱口秀尬笑接上 3D 硬挤假笑，直接冲上「刷屏中」！',
      bonus: 14,
      comboDelta: 0.5,
      moodNext: 'hyped',
      quietWhiff: false,
      isCooldown: false,
    };
  }
  if (c1.id === 'story_02' && c2.id === 'story_04') {
    return {
      category: 'signature',
      signatureName: '【假装没溜号！】',
      label: '【假装没溜号！】+6 · 回响连击',
      description: '走神硬接再配若无其事重说一遍，额外 +6 并冲上「刷屏中」！',
      bonus: 6,
      comboDelta: 0.5,
      moodNext: 'hyped',
      quietWhiff: false,
      isCooldown: false,
    };
  }
  if (c1.id === 'story_03' && c2.id === 'story_06') {
    return {
      category: 'signature',
      signatureName: '【逗号接高光！】',
      label: '【逗号接高光！】+14 · +0.5×',
      description: '拧瓶盖故意停顿吊足胃口，紧接着抛出高光切片梗引爆弹幕！',
      bonus: 14,
      comboDelta: 0.5,
      moodNext: 'hyped',
      quietWhiff: false,
      isCooldown: false,
    };
  }

  const key = `${c1.tag}->${c2.tag}`;
  switch (key) {
    case 'icebreak->setup':
      return {
        category: 'positive',
        label: '破冰接铺垫 +8 · +0.5×',
        description: '顺畅破冰带起话题热度，推上「刷屏中」。',
        bonus: 8,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'icebreak->punchline':
      return {
        category: 'positive',
        label: '破冰接爆点 +8 · +0.5×',
        description: '先稳住场子再直接抛爆点，推上「刷屏中」。',
        bonus: 8,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'icebreak->echo':
      return {
        category: 'positive',
        label: '破冰接回响 +0.5×',
        description: '借破冰开场回响复用基础分，连击 +0.5× 并升至「暖场」。',
        bonus: 0,
        comboDelta: 0.5,
        moodNext: maxMood(moodBefore, 'warm'),
        quietWhiff,
        isCooldown: false,
      };
    case 'icebreak->icebreak': {
      const isCool = moodBefore === 'hyped';
      return {
        category: 'cooldown',
        label: isCool ? '高潮双破冰泼冷水（遇冷）' : moodBefore === 'quiet' ? '稳态双破冰 +4' : '稳态暖场',
        description: isCool
          ? '正热闹时连打两张破冰会泼冷水遇冷（第 2/3 段扣 -20，连击归 ×1.0；有水瓶缓冲可免扣并稳回暖场）。'
          : '双破冰温和过渡，稳进「暖场」。',
        bonus: moodBefore === 'quiet' ? 4 : 0,
        comboDelta: isCool ? -0.5 : 0,
        moodNext: 'warm',
        quietWhiff,
        isCooldown: isCool,
      };
    }
    case 'setup->icebreak':
      return {
        category: 'neutral',
        label: '常规串联',
        description: '两张故事各自结算并保持当前气氛。',
        bonus: 0,
        comboDelta: 0,
        moodNext: moodBefore,
        quietWhiff,
        isCooldown: false,
      };
    case 'setup->setup':
      return {
        category: 'positive',
        label: '双铺垫蓄力 +4',
        description: '稳步蓄力垫场，额外 +4 并进入「暖场」。',
        bonus: 4,
        comboDelta: 0,
        moodNext: maxMood(moodBefore, 'warm'),
        quietWhiff,
        isCooldown: false,
      };
    case 'setup->echo':
      return {
        category: 'positive',
        label: '铺垫接回响 +0.5×',
        description: '回响复刻前卡基础分，连击 +0.5× 推上「刷屏中」。',
        bonus: 0,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'setup->punchline':
      return {
        category: 'positive',
        label: '铺垫引爆点 +10 · +0.5×',
        description: '先铺情绪再甩高能爆点，+10 且连击 +0.5×！',
        bonus: 10,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'echo->icebreak':
    case 'echo->setup':
      return {
        category: 'neutral',
        label: quietWhiff && moodBefore === 'quiet' ? '安静开场易冷场' : '常规串联',
        description: '暖场或刷屏时稳步串联，保留当前节奏。',
        bonus: 0,
        comboDelta: 0,
        moodNext: moodBefore,
        quietWhiff,
        isCooldown: false,
      };
    case 'echo->punchline':
      return {
        category: 'positive',
        label: '回响接爆点 +6 · +0.5×',
        description: '铺垫回响后再接爆点，+6 且连击 +0.5× 冲上「刷屏中」。',
        bonus: 6,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'punchline->icebreak': {
      const isCool = moodBefore === 'hyped';
      return {
        category: 'cooldown',
        label: isCool ? '先爆后破冰泼冷水（遇冷）' : '先爆后破冰',
        description: isCool
          ? '高潮时急踩刹车泼冷水触发遇冷（第 2/3 段扣 -20，连击归 ×1.0；有水瓶缓冲可救场稳回暖场）。'
          : '先抛梗再拉回温和节奏。',
        bonus: 0,
        comboDelta: 0,
        moodNext: 'warm',
        quietWhiff,
        isCooldown: isCool,
      };
    }
    case 'punchline->setup':
      return {
        category: 'neutral',
        label: quietWhiff && moodBefore === 'quiet' ? '安静开场易冷场' : '常规串联',
        description: '暖场或刷屏下稳住串联，无额外连线变化。',
        bonus: 0,
        comboDelta: 0,
        moodNext: moodBefore,
        quietWhiff,
        isCooldown: false,
      };
    case 'punchline->echo':
      return {
        category: 'positive',
        label: '爆点接回响 +0.5×',
        description: '用回响再翻一遍前面爆点基础分，连击 +0.5×！',
        bonus: 0,
        comboDelta: 0.5,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    case 'punchline->punchline': {
      const hypedNow = moodBefore === 'hyped';
      return {
        category: 'positive',
        label: hypedNow ? '高潮双爆点 +8 · +0.5×' : '暖场双爆点推高潮',
        description: hypedNow
          ? '已在「刷屏中」连炸双爆点，再加 +8 与 +0.5×！'
          : '「暖场」下双爆点推上「刷屏中」（想连击需先入刷屏）。',
        bonus: hypedNow ? 8 : 0,
        comboDelta: hypedNow ? 0.5 : 0,
        moodNext: 'hyped',
        quietWhiff,
        isCooldown: false,
      };
    }
    default:
      throw new Error(`未覆盖的双卡标签组合: ${key}`);
  }
}

export function previewToyAAction(
  state: ToyNightState,
  cardId: string,
  action: HostAction
): ToyAActionPreview {
  const card = TOY_CARD_BY_ID[cardId];
  if (!card) {
    throw new Error(`未知故事卡: ${cardId}`);
  }
  const moodBefore = state.roomMood;
  const comboBefore = state.comboMult;

  if (moodBefore === 'quiet') {
    if (action === 'ride_meme') {
      if (state.bottleShield) {
        const savedCombo = Math.max(1.0, round1(comboBefore - 0.5));
        return {
          title: '水瓶缓冲救场！',
          detail: '安静硬抛梗触发遇冷，水瓶缓冲帮你免扣分并拉回「暖场」。',
          isColdWhiff: true,
          isCooldown: false,
          moodAfter: 'warm',
          comboAfter: savedCombo,
        };
      }
      return {
        title: '⚠️ 安静硬抛梗会遇冷',
        detail: '空气还冷时直接抛梗只会得一半基础分，连击清零。建议先用淡定自嘲破冰！',
        isColdWhiff: true,
        isCooldown: false,
        moodAfter: 'quiet',
        comboAfter: 1.0,
      };
    }
    const nextMood: RoomMood = card.tag === 'icebreak' ? 'hyped' : 'warm';
    const nextCombo = clampCombo(comboBefore + 0.5);
    return {
      title: nextMood === 'hyped' ? '🧊 破冰直冲「刷屏中」' : '🧊 淡定自嘲破冰',
      detail: `升至「${ROOM_MOOD_LABEL[nextMood]}」，连击 ×${nextCombo.toFixed(1)}。`,
      isColdWhiff: false,
      isCooldown: false,
      moodAfter: nextMood,
      comboAfter: nextCombo,
    };
  }

  if (moodBefore === 'warm') {
    if (action === 'ride_meme') {
      const bonusCombo = card.id === 'story_05' ? 0.5 : 0;
      const nextCombo = clampCombo(comboBefore + 0.5 + bonusCombo);
      return {
        title: '🔥 顺势升温！+6 · 冲上「刷屏中」',
        detail: `暖场顺势抛梗额外 +6，升至「刷屏中」且连击 ×${nextCombo.toFixed(1)}。`,
        isColdWhiff: false,
        isCooldown: false,
        moodAfter: 'hyped',
        comboAfter: nextCombo,
      };
    }
    const bonusCombo = card.id === 'story_05' ? 0.5 : 0;
    const nextCombo = clampCombo(comboBefore + bonusCombo);
    const nextMood: RoomMood = card.id === 'story_07' ? 'hyped' : 'warm';
    return {
      title: nextMood === 'hyped' ? '🧊 稳态托举上「刷屏中」' : '🧊 稳态过渡维持「暖场」',
      detail: `稳稳维持节奏，连击 ×${nextCombo.toFixed(1)}。`,
      isColdWhiff: false,
      isCooldown: false,
      moodAfter: nextMood,
      comboAfter: nextCombo,
    };
  }

  // hyped
  if (action === 'ride_meme') {
    const bonusCombo = card.id === 'story_05' ? 0.5 : 0;
    const nextCombo = clampCombo(comboBefore + 0.5 + bonusCombo);
    return {
      title: '🔥 高能连击！+10 · 稳坐「刷屏中」',
      detail: `刷屏正热顺势抛梗 +10，连击冲到 ×${nextCombo.toFixed(1)}！`,
      isColdWhiff: false,
      isCooldown: false,
      moodAfter: 'hyped',
      comboAfter: nextCombo,
    };
  }
  if (card.tag === 'echo') {
    return {
      title: '🔁 回响保住「刷屏中」',
      detail: '再说一遍接住当前热度，高潮不降温，连击维持不动。',
      isColdWhiff: false,
      isCooldown: false,
      moodAfter: 'hyped',
      comboAfter: comboBefore,
    };
  }
  const segNum = 4 - state.segmentsLeft;
  if (state.bottleShield) {
    const savedCombo = Math.max(1.0, round1(comboBefore - 0.5));
    return {
      title: '💧 水瓶缓冲救场！',
      detail: `高潮自嘲泼冷水触发遇冷，水瓶替你免 -20 扣分，稳回「暖场」且连击 ×${savedCombo.toFixed(1)}。`,
      isColdWhiff: true,
      isCooldown: true,
      moodAfter: 'warm',
      comboAfter: savedCombo,
    };
  }
  return {
    title: segNum >= 2 ? '⚠️ 高潮自嘲泼冷水会遇冷（-20）' : '⚠️ 高潮自嘲泼冷水会遇冷',
    detail:
      segNum >= 2
        ? '弹幕刷屏正热时突然自嘲会浇冷气氛：基础减半、连击归 ×1.0 且倒扣 -20 气氛！'
        : '弹幕刷屏正热时突然自嘲会浇冷气氛：基础减半、连击归 ×1.0 并跌回「安静」。',
    isColdWhiff: true,
    isCooldown: true,
    moodAfter: 'quiet',
    comboAfter: 1.0,
  };
}

export function previewToyBPair(
  state: ToyNightState,
  card1Id: string,
  card2Id: string
): {
  valid: boolean;
  reason?: string;
  classification?: ToyBPairClassification;
  isColdWhiff: boolean;
  shieldWillSave: boolean;
  finisherLikely: boolean;
} {
  const check = canPlayToyBPair(state, card1Id, card2Id);
  if (!check.ok) {
    return {
      valid: false,
      reason: check.reason,
      isColdWhiff: false,
      shieldWillSave: false,
      finisherLikely: false,
    };
  }
  const c1 = TOY_CARD_BY_ID[card1Id];
  const c2 = TOY_CARD_BY_ID[card2Id];
  const cls = classifyToyBPair(c1, c2, state.roomMood);
  const isColdWhiff =
    (state.roomMood === 'quiet' && cls.quietWhiff) ||
    (state.roomMood === 'hyped' && cls.isCooldown);
  const shieldWillSave = isColdWhiff && state.bottleShield;
  const segNum = 4 - state.segmentsLeft;

  let cardCombo = 0;
  if (!isColdWhiff && (state.roomMood === 'warm' || state.roomMood === 'hyped')) {
    if (c1.id === 'story_05' || c2.id === 'story_05') cardCombo += 0.5;
  }
  let projectedMood = cls.moodNext;
  if (!cls.isCooldown) {
    if (state.roomMood === 'quiet' && (c1.id === 'story_01' || c2.id === 'story_01' || c1.id === 'story_03' || c2.id === 'story_03')) {
      projectedMood = maxMood(projectedMood, 'warm');
    }
    if (state.roomMood === 'warm' && (c1.id === 'story_07' || c2.id === 'story_07')) {
      projectedMood = 'hyped';
    }
  }
  const projectedCombo = clampCombo(state.comboMult + cls.comboDelta + cardCombo);
  const finisherLikely =
    !isColdWhiff &&
    segNum >= 2 &&
    (c1.id === 'story_06' || c2.id === 'story_06') &&
    projectedMood === 'hyped' &&
    projectedCombo >= 1.5;

  return {
    valid: true,
    classification: cls,
    isColdWhiff,
    shieldWillSave,
    finisherLikely,
  };
}

function buildPerformanceBeats(params: {
  playedCards: ToyStoryCard[];
  action?: HostAction;
  chainLabel: string;
  moodBefore: RoomMood;
  moodAfter: RoomMood;
  comboBefore: number;
  comboAfter: number;
  segVibe: number;
  coldPenalty: number;
  finisherDouble: boolean;
  isColdWhiff: boolean;
  shieldSaved: boolean;
}): PerformanceBeat[] {
  const {
    playedCards,
    action,
    chainLabel,
    moodBefore,
    moodAfter,
    comboBefore,
    comboAfter,
    segVibe,
    coldPenalty,
    finisherDouble,
    isColdWhiff,
    shieldSaved,
  } = params;

  const primary = playedCards[0];
  const titlesJoined = playedCards.map((c) => c.title).join(' ＋ ');

  // Strictly pick 3 near-window real danmaku from played cards
  const burstDanmaku: ToyDanmaku[] =
    playedCards.length === 1
      ? [...playedCards[0].danmaku]
      : [playedCards[0].danmaku[0], playedCards[0].danmaku[1], playedCards[1].danmaku[0]];

  const actionText = action
    ? action === 'ride_meme'
      ? '🔥 顺势抛梗'
      : '🧊 淡定自嘲'
    : chainLabel;

  const popTitle = isColdWhiff && !shieldSaved
    ? coldPenalty > 0
      ? `❄️ 节奏遇冷 +${segVibe} / 扣 -${coldPenalty}`
      : `❄️ 安静遇冷仅得 +${segVibe}`
    : shieldSaved
      ? `💧 水瓶缓冲救场 +${segVibe}`
      : finisherDouble
        ? `⚡ 高光终结 ×2 爆破 +${segVibe}！`
        : `✨ 本段拿下 +${segVibe} 气氛`;

  return [
    {
      index: 1,
      kind: 'story_enter',
      title: `开讲 ${titlesJoined}`,
      detail: `“${primary.verbatim_quote}”`,
    },
    {
      index: 2,
      kind: 'action_or_chain',
      title: actionText,
      detail: chainLabel,
    },
    {
      index: 3,
      kind: 'danmaku_burst',
      title: '直播间近窗真实弹幕涌入',
      detail: burstDanmaku.map((d) => d.text).join(' · '),
      danmaku: burstDanmaku,
    },
    {
      index: 4,
      kind: 'mood_and_combo',
      title: `${ROOM_MOOD_LABEL[moodBefore]} → ${ROOM_MOOD_LABEL[moodAfter]} · ×${comboBefore.toFixed(1)} → ×${comboAfter.toFixed(1)}`,
      detail: shieldSaved
        ? '水瓶缓冲抵消了节奏失误。'
        : isColdWhiff
          ? '氛围断连，连击回到 ×1.0。'
          : '直播间气氛与连击同步结算！',
      moodAfter,
      comboAfter,
      isColdWhiff,
      shieldSaved,
    },
    {
      index: 5,
      kind: 'score_pop',
      title: popTitle,
      detail: finisherDouble
        ? '满足刷屏中 + 连击 ≥×1.5 + 后半夜条件，高光终结触发整段翻倍！'
        : coldPenalty > 0
          ? '后半夜节奏遇冷扣除了 20 气氛。'
          : '完成本段直播。',
      segVibe,
      finisherDouble,
      isColdWhiff,
      shieldSaved,
      coldPenalty,
    },
  ];
}

function finalizePipeline(params: {
  state: ToyNightState;
  playedCards: ToyStoryCard[];
  action?: HostAction;
  baseRaw: number;
  cardCondBonus: number;
  cardComboBonus: number;
  cardMoodFloor: RoomMood | null;
  willSetSmoothThread: boolean;
  willSetBottleShield: boolean;
  synergyBonus: number;
  synergyComboDelta: number;
  synergyMoodNext: RoomMood;
  isColdWhiff: boolean;
  isCooldown: boolean;
  chainLabel: string;
  nextLastPair: [string, string] | null;
  nextLastBaseCandidate: number | null;
}): ToyNightState {
  const {
    state,
    playedCards,
    action,
    baseRaw,
    cardCondBonus,
    cardComboBonus,
    cardMoodFloor,
    willSetSmoothThread,
    willSetBottleShield,
    synergyBonus,
    synergyComboDelta,
    synergyMoodNext,
    isColdWhiff,
    isCooldown,
    chainLabel,
    nextLastPair,
    nextLastBaseCandidate,
  } = params;

  const segNum = (4 - state.segmentsLeft) as 1 | 2 | 3;
  const moodBefore = state.roomMood;
  const comboBefore = state.comboMult;
  const smoothBefore = state.smoothThreadBonus;
  const shieldBefore = state.bottleShield;

  // Step 5: Cold Whiff / Cooldown & Bottle Shield
  let shieldAfter = shieldBefore;
  let shieldSaved = false;
  let comboAfter = comboBefore;
  let moodAfter: RoomMood = synergyMoodNext;
  let segVibe = 0;
  let coldPenalty = 0;
  let finisherDouble = false;

  if (isColdWhiff) {
    if (shieldBefore) {
      shieldAfter = false;
      shieldSaved = true;
      comboAfter = Math.max(1.0, round1(comboBefore - 0.5));
      moodAfter = 'warm';
      // Exempts half-base and -20 penalty; computes baseRaw + smoothBefore without synergy bonuses
      segVibe = Math.round((baseRaw + smoothBefore) * comboAfter);
    } else {
      comboAfter = 1.0;
      moodAfter = 'quiet';
      segVibe = Math.floor(baseRaw * 0.5);
      coldPenalty = segNum >= 2 ? 20 : 0;
    }
  } else {
    comboAfter = clampCombo(comboBefore + synergyComboDelta + cardComboBonus);
    moodAfter = !cardMoodFloor ? synergyMoodNext : maxMood(synergyMoodNext, cardMoodFloor);

    // Step 6: #6 Finisher double strictly after Steps 5-6
    const hasStory06 = playedCards.some((c) => c.id === 'story_06');
    if (hasStory06 && moodAfter === 'hyped' && comboAfter >= 1.5 && segNum >= 2) {
      finisherDouble = true;
    }

    const totalRaw = baseRaw + smoothBefore + cardCondBonus + synergyBonus;
    segVibe = Math.round(totalRaw * comboAfter) * (finisherDouble ? 2 : 1);
  }

  const nextVibe = Math.max(0, state.currentVibe + segVibe - coldPenalty);
  const netVibeDelta = nextVibe - state.currentVibe;

  // Step 7: Update room mood, combo, next-segment buffers, lastBaseVibe, usedCounts
  if (!isColdWhiff && willSetBottleShield) {
    shieldAfter = true;
  }
  const nextSmoothThreadBonus =
    !isColdWhiff && willSetSmoothThread ? (state.mode === 'toy_a' ? 12 : 7) : 0;
  const nextLastBaseVibe =
    nextLastBaseCandidate !== null ? nextLastBaseCandidate : state.lastBaseVibe;

  const nextUsedCounts = { ...state.usedCounts };
  for (const c of playedCards) {
    nextUsedCounts[c.id] = (nextUsedCounts[c.id] ?? 0) + 1;
  }

  // Step 8: 5-beat PerformanceBeat[]
  const beats = buildPerformanceBeats({
    playedCards,
    action,
    chainLabel,
    moodBefore,
    moodAfter,
    comboBefore,
    comboAfter,
    segVibe,
    coldPenalty,
    finisherDouble,
    isColdWhiff,
    shieldSaved,
  });

  const headline = beats[4].title;
  const reasonText = beats[3].detail;

  const resolution: SegmentResolution = {
    segNum,
    mode: state.mode,
    playedCardIds: playedCards.map((c) => c.id),
    action,
    moodBefore,
    comboBefore,
    smoothBefore,
    shieldBefore,
    moodAfter,
    comboAfter,
    baseRaw,
    cardCondBonus: isColdWhiff ? 0 : cardCondBonus,
    synergyBonus: isColdWhiff ? 0 : synergyBonus,
    segVibe,
    coldPenalty,
    netVibeDelta,
    vibeAfter: nextVibe,
    finisherDouble,
    isColdWhiff,
    shieldSaved,
    isCooldown,
    headline,
    reasonText,
    beats,
  };

  // Step 9: Decrement segments & judge only if segmentsLeft reaches 0
  const nextSegmentsLeft = state.segmentsLeft - 1;
  const reachedZero = nextSegmentsLeft <= 0;

  return {
    ...state,
    segmentsLeft: nextSegmentsLeft,
    currentVibe: nextVibe,
    roomMood: moodAfter,
    comboMult: comboAfter,
    smoothThreadBonus: nextSmoothThreadBonus,
    lastBaseVibe: nextLastBaseVibe,
    bottleShield: shieldAfter,
    usedCounts: nextUsedCounts,
    lastPair: nextLastPair,
    phase: reachedZero ? 'settled' : 'between_segments',
    isFinished: reachedZero,
    goalReached: nextVibe >= 100,
    verdict: reachedZero ? evaluateNightVerdict(nextVibe) : null,
    history: [...state.history, resolution],
    lastResolution: resolution,
  };
}

export function playToyASegment(
  state: ToyNightState,
  cardId: string,
  action: HostAction
): ToyNightState {
  if (state.mode !== 'toy_a') {
    throw new Error('当前不是 Toy A 模式，无法调用 playToyASegment。');
  }
  if (state.isFinished || state.segmentsLeft <= 0 || state.phase !== 'planning') {
    throw new Error('当前不在可选卡开播状态。');
  }
  if (!canUseCard(state, cardId)) {
    throw new Error(`故事卡 ${cardId} 不可使用（未在手卡或已聊过）。`);
  }

  const card = TOY_CARD_BY_ID[cardId];
  const segNum = 4 - state.segmentsLeft;
  const moodBefore = state.roomMood;
  const lastBaseBefore = state.lastBaseVibe;

  // Step 3: Base & card effect (strict pre-segment reads, #4 never self-copies)
  const baseRaw = card.baseA;
  let cardCondBonus = 0;
  let cardComboBonus = 0;
  let cardMoodFloor: RoomMood | null = null;
  let willSetSmoothThread = false;
  let willSetBottleShield = false;

  if (card.id === 'story_01' && moodBefore === 'quiet') {
    cardCondBonus += 14;
    cardMoodFloor = 'warm';
  }
  if (card.id === 'story_02') {
    willSetSmoothThread = true;
  }
  if (card.id === 'story_03') {
    willSetBottleShield = true;
    if (moodBefore === 'quiet') {
      cardMoodFloor = 'warm';
    }
  }
  if (card.id === 'story_04') {
    if (segNum >= 2 && lastBaseBefore !== null) {
      cardCondBonus += Math.min(22, lastBaseBefore);
    }
  }
  if (card.id === 'story_05' && (moodBefore === 'warm' || moodBefore === 'hyped')) {
    cardComboBonus += 0.5;
  }
  if (card.id === 'story_07') {
    if (moodBefore === 'warm') {
      cardCondBonus += 10;
      cardMoodFloor = 'hyped';
    } else if (moodBefore === 'hyped') {
      cardCondBonus += 12;
    }
  }

  // Step 4: Toy A 2x3 Action x moodBefore Matrix
  let synergyBonus = 0;
  let synergyComboDelta = 0;
  let synergyMoodNext: RoomMood = moodBefore;
  let isColdWhiff = false;
  let isCooldown = false;
  let chainLabel = '';

  if (moodBefore === 'quiet') {
    if (action === 'ride_meme') {
      isColdWhiff = true;
      chainLabel = '安静强抛梗（遇冷失误）';
    } else {
      synergyComboDelta = 0.5;
      synergyMoodNext = card.tag === 'icebreak' ? 'hyped' : 'warm';
      chainLabel = synergyMoodNext === 'hyped' ? '🧊 破冰直冲刷屏中' : '🧊 淡定自嘲破冰';
    }
  } else if (moodBefore === 'warm') {
    if (action === 'ride_meme') {
      synergyBonus = 6;
      synergyComboDelta = 0.5;
      synergyMoodNext = 'hyped';
      chainLabel = '🔥 顺势抛梗升温 +6';
    } else {
      synergyMoodNext = 'warm';
      chainLabel = '🧊 淡定稳态过渡';
    }
  } else {
    // hyped
    if (action === 'ride_meme') {
      synergyBonus = 10;
      synergyComboDelta = 0.5;
      synergyMoodNext = 'hyped';
      chainLabel = '🔥 刷屏高能连击 +10';
    } else if (card.tag === 'echo') {
      synergyMoodNext = 'hyped';
      chainLabel = '🔁 回响保住刷屏中';
    } else {
      isCooldown = true;
      isColdWhiff = true;
      synergyComboDelta = -0.5;
      synergyMoodNext = 'quiet';
      chainLabel = '❄️ 高潮自嘲泼冷水（遇冷失误）';
    }
  }

  return finalizePipeline({
    state,
    playedCards: [card],
    action,
    baseRaw,
    cardCondBonus,
    cardComboBonus,
    cardMoodFloor,
    willSetSmoothThread,
    willSetBottleShield,
    synergyBonus,
    synergyComboDelta,
    synergyMoodNext,
    isColdWhiff,
    isCooldown,
    chainLabel,
    nextLastPair: null,
    nextLastBaseCandidate: card.id !== 'story_04' ? card.baseA : null,
  });
}

export function playToyBSegment(
  state: ToyNightState,
  card1Id: string,
  card2Id: string
): ToyNightState {
  if (state.mode !== 'toy_b') {
    throw new Error('当前不是 Toy B 模式，无法调用 playToyBSegment。');
  }
  const legal = canPlayToyBPair(state, card1Id, card2Id);
  if (!legal.ok) {
    throw new Error(legal.reason || '当前两卡组合不可出牌。');
  }

  const c1 = TOY_CARD_BY_ID[card1Id];
  const c2 = TOY_CARD_BY_ID[card2Id];
  const segNum = 4 - state.segmentsLeft;
  const moodBefore = state.roomMood;
  const lastBaseBefore = state.lastBaseVibe;

  // Step 3: Base (0.55 scaled) + pre-segment card effects (#4 never self-copies)
  const baseRaw = c1.baseB + c2.baseB;
  let cardCondBonus = 0;
  let cardComboBonus = 0;
  let cardMoodFloor: RoomMood | null = null;
  let willSetSmoothThread = false;
  let willSetBottleShield = false;

  const applyCardEffect = (card: ToyStoryCard, slot: 1 | 2) => {
    if (card.id === 'story_01' && moodBefore === 'quiet') {
      cardCondBonus += 8;
      cardMoodFloor = maxMood(cardMoodFloor || 'quiet', 'warm');
    }
    if (card.id === 'story_02') {
      willSetSmoothThread = true;
    }
    if (card.id === 'story_03') {
      willSetBottleShield = true;
      if (moodBefore === 'quiet') {
        cardMoodFloor = maxMood(cardMoodFloor || 'quiet', 'warm');
      }
    }
    if (card.id === 'story_04') {
      if (slot === 1) {
        if (segNum >= 2 && lastBaseBefore !== null) {
          cardCondBonus += Math.min(14, lastBaseBefore);
        }
      } else {
        // Slot 2 copies same-segment slot 1 base (cap 14); c1.id !== 'story_04' already enforced
        cardCondBonus += Math.min(14, c1.baseB);
      }
    }
    if (card.id === 'story_05' && (moodBefore === 'warm' || moodBefore === 'hyped')) {
      cardComboBonus += 0.5;
    }
    if (card.id === 'story_07') {
      if (moodBefore === 'warm') {
        cardCondBonus += 6;
        cardMoodFloor = maxMood(cardMoodFloor || 'quiet', 'hyped');
      } else if (moodBefore === 'hyped') {
        cardCondBonus += 7;
      }
    }
  };

  applyCardEffect(c1, 1);
  applyCardEffect(c2, 2);

  // Step 4: 42/42 Ordered Pair Classification (quiet whiff OR hyped cooldown cold-out)
  const cls = classifyToyBPair(c1, c2, moodBefore);
  const isColdWhiff =
    (moodBefore === 'quiet' && cls.quietWhiff) ||
    (moodBefore === 'hyped' && cls.isCooldown);
  const chainLabel =
    moodBefore === 'quiet' && cls.quietWhiff
      ? '安静以爆点/回响开场（遇冷失误）'
      : moodBefore === 'hyped' && cls.isCooldown
        ? '高潮急刹泼冷水（遇冷失误）'
        : cls.label;

  return finalizePipeline({
    state,
    playedCards: [c1, c2],
    baseRaw,
    cardCondBonus,
    cardComboBonus,
    cardMoodFloor,
    willSetSmoothThread,
    willSetBottleShield,
    synergyBonus: cls.bonus,
    synergyComboDelta: cls.comboDelta,
    synergyMoodNext: cls.moodNext,
    isColdWhiff,
    isCooldown: cls.isCooldown,
    chainLabel,
    nextLastPair: [c1.id, c2.id],
    nextLastBaseCandidate: c2.id !== 'story_04' ? c2.baseB : c1.baseB,
  });
}

export function continueNextSegment(state: ToyNightState): ToyNightState {
  if (state.isFinished || state.segmentsLeft <= 0) {
    throw new Error('今晚节目已全部结束，无法继续下一段。');
  }
  return {
    ...state,
    phase: 'planning',
  };
}

export function finishNight(state: ToyNightState): ToyNightState {
  if (state.isFinished) return state;
  return {
    ...state,
    phase: 'settled',
    isFinished: true,
    goalReached: state.currentVibe >= 100,
    verdict: evaluateNightVerdict(state.currentVibe),
  };
}

export function listAllOrderedPairs(): Array<[ToyStoryCard, ToyStoryCard]> {
  const cards = Object.values(TOY_CARD_BY_ID).sort((a, b) => a.orderIndex - b.orderIndex);
  const pairs: Array<[ToyStoryCard, ToyStoryCard]> = [];
  for (const c1 of cards) {
    for (const c2 of cards) {
      if (c1.id !== c2.id) pairs.push([c1, c2]);
    }
  }
  return pairs;
}
