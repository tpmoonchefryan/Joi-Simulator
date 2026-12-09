import contentPackRaw from '../../../data/curated/content_pack_v3.0.json';
import quotesPoolRaw from '../../../data/curated/quotes_pool_v3.0.json';
import type {
  CuratedBoss,
  CuratedBossTag,
  CuratedDevice,
  CuratedLetterTemplate,
  CuratedQuestion,
  CuratedQuote,
  CuratedSliceCard,
  CuratedSpecialEdition,
  CuratedStarterCard,
} from '../types/game';
import { getUpgradedStats, type CardInstance } from './simBridge';

export const PACK_VERSION: string = contentPackRaw.pack_version;
export const DISCLAIMER_NOTE: string = contentPackRaw.disclaimer_note;
export const ECONOMY_BASELINE = contentPackRaw.economy_baseline;
export const CONSENSUS_DANMAKU = contentPackRaw.consensus_danmaku;
export const BATTLE_REPORT_POSTERS = contentPackRaw.battle_report_posters;
export const LETTER_TEMPLATES: CuratedLetterTemplate[] =
  contentPackRaw.letter_templates as CuratedLetterTemplate[];

export const CURATED_STARTER_CARDS: CuratedStarterCard[] =
  contentPackRaw.starter_cards as CuratedStarterCard[];
export const CURATED_SLICE_CARDS: CuratedSliceCard[] =
  contentPackRaw.slice_cards as CuratedSliceCard[];
export const CURATED_DEVICES: CuratedDevice[] =
  contentPackRaw.devices as CuratedDevice[];
export const CURATED_SPECIAL_EDITIONS: CuratedSpecialEdition[] =
  contentPackRaw.special_editions as CuratedSpecialEdition[];
export const CURATED_BOSSES: CuratedBoss[] =
  contentPackRaw.bosses as CuratedBoss[];
export const CURATED_BOSS_TAGS: CuratedBossTag[] =
  contentPackRaw.boss_tags as CuratedBossTag[];
export const CURATED_QUESTIONS: CuratedQuestion[] =
  contentPackRaw.questions as CuratedQuestion[];
export const CURATED_QUOTES: CuratedQuote[] =
  quotesPoolRaw.quotes as CuratedQuote[];

export type CuratedAnyCard = CuratedStarterCard | CuratedSliceCard;

export const CARD_INFO_BY_ID: Record<string, CuratedAnyCard> = Object.fromEntries(
  [...CURATED_STARTER_CARDS, ...CURATED_SLICE_CARDS].map((c) => [c.id, c])
);

export const DEVICE_INFO_BY_ID: Record<string, CuratedDevice> = Object.fromEntries(
  CURATED_DEVICES.map((d) => [d.id, d])
);

export const EDITION_INFO_BY_ID: Record<string, CuratedSpecialEdition> = Object.fromEntries(
  CURATED_SPECIAL_EDITIONS.map((e) => [e.id, e])
);

export const BOSS_INFO_BY_ID: Record<string, CuratedBoss> = Object.fromEntries(
  CURATED_BOSSES.map((b) => [b.id, b])
);

export const TAG_INFO_BY_ID: Record<string, CuratedBossTag> = Object.fromEntries(
  CURATED_BOSS_TAGS.map((t) => [t.id, t])
);

export const QUOTE_BY_ID: Record<string, CuratedQuote> = Object.fromEntries(
  CURATED_QUOTES.map((q) => [q.quote_id, q])
);

export const QUESTION_BY_ID: Record<string, CuratedQuestion> = Object.fromEntries(
  CURATED_QUESTIONS.map((q) => [q.id, q])
);

export const RARITY_LABEL: Record<string, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
};

export function formatEffectSummary(ef: Record<string, unknown>): string {
  const type = String(ef.type || '');
  switch (type) {
    case 'BUFF_RIGHT_PROB':
      return `主触发使右邻槽基础触发率 +${ef.delta_prob}%（右邻族累加封顶 +90%）`;
    case 'BUFF_ALL_PROB':
      return `主触发使右侧全部槽触发率 +${ef.delta_prob}%`;
    case 'HEAL_HP':
      return `触发时恢复 ${ef.amount} HP`;
    case 'SPAWN_BARRAGE':
      return `发射 ${ef.count} 条 ×${ef.damage_each} 穿甲弹幕（计入弹幕分）`;
    case 'SCALE_BY_CONSECUTIVE':
      return `按连续成功槽数额外 +${ef.per_slot}/槽 解压`;
    case 'ENDGAME_OVERFLOW_STREAK':
      return `【终局】按左侧连续成功槽数额外解压 [8/18/32/50/72]`;
    case 'ON_COLD_PROC': {
      const parts = [`主扫描冷场时固定解压 +${ef.relief}`];
      if (ef.heal_hp) parts.push(`回血 +${ef.heal_hp} HP`);
      if (ef.barrage_count) parts.push(`发 ${ef.barrage_count}×${ef.barrage_dmg} 弹幕`);
      parts.push('（副效果不随强化成长）');
      return parts.join('，');
    }
    case 'SCALE_BY_COLD':
      return `按本日已冷场槽数每槽额外 +${ef.per_cold} 解压`;
    case 'ENDGAME_COLD_BURST':
      return `【终局】按本日冷场槽数每槽爆发 +${ef.per_cold} 穿甲解压`;
    case 'REPEAT_SELF_CHANCE':
      return `${ef.chance}% 概率自身复读（单槽每日最多 2 次）`;
    case 'TRIGGER_LEFT_CHANCE':
      return `${ef.chance}% 概率重骰左邻（全轨每日最多 4 次）`;
    case 'ON_NTH_TRIGGER_ECHO':
      return `每第 ${ef.nth} 次真实触发造成 +${ef.damage} 回响（每日上限 3 次）`;
    case 'ENDGAME_TRIGGER_SCORE':
      return `【终局】按当日触发计分阶梯爆发（最高 +${ef.cap}）`;
    default:
      return type;
  }
}

export function describeCardEffects(card: CardInstance): string[] {
  if (!card.effects || card.effects.length === 0) {
    return ['纯稳态基础解压，无额外词条。'];
  }
  return card.effects.map((ef) => formatEffectSummary(ef as unknown as Record<string, unknown>));
}

export function getCardDisplayStats(card: CardInstance): {
  prob: number;
  relief: number;
  nextProb: number | null;
  nextRelief: number | null;
} {
  const cur = getUpgradedStats(card);
  if (card.upgrade_level >= 2) {
    return {
      prob: cur.prob,
      relief: Number(cur.relief.toFixed(1)),
      nextProb: null,
      nextRelief: null,
    };
  }
  const next = getUpgradedStats({ ...card, upgrade_level: card.upgrade_level + 1 });
  return {
    prob: cur.prob,
    relief: Number(cur.relief.toFixed(1)),
    nextProb: next.prob,
    nextRelief: Number(next.relief.toFixed(1)),
  };
}
