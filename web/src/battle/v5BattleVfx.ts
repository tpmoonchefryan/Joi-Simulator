import { escapeHtml } from '../assets/assetRegistry.ts';
import type { Archetype, BattleCardDef, BossId } from './battleTypes.ts';

export type VfxMotifKind =
  | 'sale_tag'
  | 'sleep_moon'
  | 'spotlight'
  | 'cat_paw'
  | 'coffee_cup'
  | 'music_note'
  | 'gamepad'
  | 'book_page'
  | 'camera_flash'
  | 'snowflake'
  | 'ticket'
  | 'mic_wave'
  | 'aqua_bottle'
  | 'sakura_petal'
  | 'alarm_clock'
  | 'danmaku_bubble'
  | 'ghost_puff'
  | 'bolt'
  | 'prism_mirror'
  | 'heart_spark'
  | 'dice_cube'
  | 'keycap'
  | 'crown_star'
  | 'firework';

export type VfxPatternKind =
  | 'volley_stream'
  | 'finisher_fan'
  | 'twin_echo_mirror'
  | 'resonant_nova'
  | 'charge_prism_beam'
  | 'meteor_drop'
  | 'aqua_lance_counter'
  | 'shard_detonation';

export type VfxTrajectoryKind = 'high_arc' | 'twin_helix' | 'low_skimmer' | 'zig_bolt' | 'spiral_converge';

export interface CardVfxProfile {
  cardId: string;
  signatureId: string;
  motifKind: VfxMotifKind;
  pattern: VfxPatternKind;
  trajectory: VfxTrajectoryKind;
  projectileCount: number;
  arcBendPx: number;
  spinDeg: number;
  hueVariant: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  hasScreenFlare: boolean;
}

const ALL_MOTIFS: readonly VfxMotifKind[] = [
  'sale_tag',
  'sleep_moon',
  'spotlight',
  'cat_paw',
  'coffee_cup',
  'music_note',
  'gamepad',
  'book_page',
  'camera_flash',
  'snowflake',
  'ticket',
  'mic_wave',
  'aqua_bottle',
  'sakura_petal',
  'alarm_clock',
  'danmaku_bubble',
  'ghost_puff',
  'bolt',
  'prism_mirror',
  'heart_spark',
  'dice_cube',
  'keycap',
  'crown_star',
  'firework',
];

const MOTIF_RULES: Array<{ test: RegExp; motif: VfxMotifKind }> = [
  { test: /特卖|打折|买|购物|促销|省钱|折扣|快递|外卖|外卖袋/, motif: 'sale_tag' },
  { test: /睡|困|熬夜|午睡|凌晨|失眠|被窝|梦/, motif: 'sleep_moon' },
  { test: /脱口秀|舞台|聚光|剧场|演出|麦克|主持|观众/, motif: 'spotlight' },
  { test: /猫|咪|狗|毛茸|小动物|橘猫|爪|宠/, motif: 'cat_paw' },
  { test: /咖啡|奶茶|茶|热饮|水壶|可乐|冰美式|泡面|吃|甜|蛋糕|面包|饭/, motif: 'coffee_cup' },
  { test: /唱|歌|音游|旋律|耳机|节奏|钢琴|吉他|琴/, motif: 'music_note' },
  { test: /游戏|手柄|联机|通关|存档|卡关|怪|副本|抽奖|抽卡/, motif: 'gamepad' },
  { test: /书|论文|作业|笔记|读|图书馆|词典|日记|文字|台本/, motif: 'book_page' },
  { test: /拍|相机|照片|截图|镜头|录屏|闪光|自拍/, motif: 'camera_flash' },
  { test: /冷|冰|雪|冬|寒|冻|空调|降温|早八/, motif: 'snowflake' },
  { test: /票|车|地铁|高铁|机场|航班|车窗|站台|旅行|迷路/, motif: 'ticket' },
  { test: /麦|话筒|配音|电台|耳麦|声|喊|嘴|说/, motif: 'mic_wave' },
  { test: /水瓶|矿泉|护盾|防|伞|雨|淋/, motif: 'aqua_bottle' },
  { test: /花|樱|春|风|蝴蝶|树|叶|草/, motif: 'sakura_petal' },
  { test: /闹钟|点|迟到|时间|倒计时|几点|凌晨|周/, motif: 'alarm_clock' },
  { test: /弹幕|评论|刷屏|留言|热评|聊天|群|回复/, motif: 'danmaku_bubble' },
  { test: /鬼|吓|怪谈|幽|灵魂|雾|吓人|诡/, motif: 'ghost_puff' },
  { test: /电|充|闪|雷|爆|速|火|冲|燃/, motif: 'bolt' },
  { test: /镜|复读|回声|倒映|双|重复|对称|幻/, motif: 'prism_mirror' },
  { test: /心|喜|爱|甜|夸|笑|开心|暖|贴贴|礼物/, motif: 'heart_spark' },
  { test: /骰|运气|概率|盲盒|随机|赌|欧|非/, motif: 'dice_cube' },
  { test: /键盘|电脑|屏幕|电脑桌|鼠标|按|键|bug|代码/, motif: 'keycap' },
  { test: /皇冠|第一|赢|高光|王|金牌|称号|奖/, motif: 'crown_star' },
];

const ARCH_SWATCHES: Record<Archetype, Array<[string, string, string]>> = {
  barrage: [
    ['#67E8F9', '#22D3EE', 'rgba(34, 211, 238, 0.78)'],
    ['#7DD3FC', '#38BDF8', 'rgba(56, 189, 248, 0.78)'],
    ['#5EEAD4', '#2DD4BF', 'rgba(45, 212, 191, 0.78)'],
    ['#A5F3FC', '#F472B6', 'rgba(103, 232, 249, 0.8)'],
  ],
  echo: [
    ['#D8B4FE', '#A855F7', 'rgba(168, 85, 247, 0.8)'],
    ['#C4B5FD', '#8B5CF6', 'rgba(139, 92, 246, 0.8)'],
    ['#F0ABFC', '#C084FC', 'rgba(217, 70, 239, 0.76)'],
    ['#E9D5FF', '#60A5FA', 'rgba(167, 139, 250, 0.8)'],
  ],
  amp: [
    ['#FDE047', '#F59E0B', 'rgba(250, 204, 21, 0.85)'],
    ['#FED7AA', '#FB923C', 'rgba(251, 146, 60, 0.85)'],
    ['#FEF08A', '#F472B6', 'rgba(253, 224, 71, 0.84)'],
    ['#FDBA74', '#EF4444', 'rgba(249, 115, 22, 0.82)'],
  ],
  guard: [
    ['#93C5FD', '#3B82F6', 'rgba(59, 130, 246, 0.8)'],
    ['#A5F3FC', '#0EA5E9', 'rgba(14, 165, 233, 0.82)'],
    ['#BAE6FD', '#818CF8', 'rgba(96, 165, 250, 0.8)'],
    ['#E0F2FE', '#22D3EE', 'rgba(125, 211, 252, 0.82)'],
  ],
};

function hashCardKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function inferPattern(card: BattleCardDef, hash: number): VfxPatternKind {
  if (card.mechanics.barrageEffect?.finisherShots) return 'finisher_fan';
  if (card.archetype === 'barrage' || card.mechanics.barrageEffect?.shots) {
    return hash % 3 === 0 ? 'finisher_fan' : 'volley_stream';
  }
  if (card.mechanics.echoEffect?.finisherPerEcho) return 'resonant_nova';
  if (card.archetype === 'echo' || card.mechanics.echoEffect?.target) {
    return card.mechanics.echoEffect?.armNextEchoBoost || hash % 4 === 0
      ? 'resonant_nova'
      : 'twin_echo_mirror';
  }
  if (card.mechanics.onMain?.highlightMult || card.rarity === 'high') {
    return card.archetype === 'guard' ? 'shard_detonation' : 'charge_prism_beam';
  }
  if (card.archetype === 'amp') {
    return hash % 2 === 0 ? 'charge_prism_beam' : 'meteor_drop';
  }
  if (card.mechanics.guardEffect?.burstConsume || card.mechanics.guardEffect?.passiveReflectOnBossBlock) {
    return 'shard_detonation';
  }
  return 'aqua_lance_counter';
}

export function getCardVfxProfile(card: BattleCardDef): CardVfxProfile {
  const hash = hashCardKey(card.id);
  const textCorpus = `${card.scenePropHint} ${card.shortName} ${card.fullTitle} ${card.roleLabel}`;

  let motifKind: VfxMotifKind = ALL_MOTIFS[hash % ALL_MOTIFS.length];
  const matched: VfxMotifKind[] = [];
  for (const r of MOTIF_RULES) {
    if (r.test.test(textCorpus)) matched.push(r.motif);
  }
  if (matched.length > 0) {
    motifKind = matched[hash % matched.length];
  }

  const pattern = inferPattern(card, hash);
  const trajectories: VfxTrajectoryKind[] = [
    'high_arc',
    'twin_helix',
    'low_skimmer',
    'zig_bolt',
    'spiral_converge',
  ];
  const trajectory = trajectories[(hash >>> 3) % trajectories.length];

  const hueVariant = (hash >>> 6) % 4;
  const swatches = ARCH_SWATCHES[card.archetype];
  const [c1, c2, glow] = swatches[(hueVariant + (card.skin === 'flowers' ? 1 : 0)) % swatches.length];
  const shotBase = card.mechanics.barrageEffect?.shots || 0;
  const projectileCount =
    pattern === 'finisher_fan'
      ? 6
      : pattern === 'volley_stream'
        ? Math.max(3, Math.min(6, shotBase + 2))
        : pattern === 'shard_detonation'
          ? 5
          : pattern === 'resonant_nova'
            ? 4
            : pattern === 'twin_echo_mirror'
              ? 2
              : 3 + (hash % 2);

  const bendMagnitude = 18 + ((hash >>> 8) % 36);
  const arcBendPx = (hash & 1) === 0 ? -bendMagnitude : bendMagnitude;
  const spinDeg = ((hash >>> 11) % 2 === 0 ? 1 : -1) * (120 + ((hash >>> 12) % 240));
  const hasScreenFlare = Boolean(
    card.rarity === 'high' ||
      card.mechanics.onMain?.highlightMult ||
      card.mechanics.barrageEffect?.finisherShots ||
      card.mechanics.echoEffect?.finisherPerEcho ||
      card.mechanics.guardEffect?.burstConsume
  );

  return {
    cardId: card.id,
    signatureId: `${card.id}-${motifKind}-${pattern}-${trajectory}`,
    motifKind,
    pattern,
    trajectory,
    projectileCount,
    arcBendPx,
    spinDeg,
    hueVariant,
    primaryColor: c1,
    secondaryColor: c2,
    glowColor: glow,
    hasScreenFlare,
  };
}

/**
 * Pure-SVG crisp geometric / pixel icon per semantic card motif (zero external requests, zero raster).
 */
export function renderMotifGlyphSvg(motif: VfxMotifKind, c1: string, c2: string): string {
  switch (motif) {
    case 'sale_tag':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><polygon points="3,5 13,5 21,13 13,21 5,13 5,5" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="8.5" cy="9" r="1.7" fill="#0B1124"/><line x1="10.5" y1="15.5" x2="15.5" y2="10.5" stroke="#FFF9E6" stroke-width="1.5"/></svg>`;
    case 'sleep_moon':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M16.5 4.2A7.8 7.8 0 1 0 19.8 16.4A6.2 6.2 0 0 1 16.5 4.2Z" fill="${c1}" stroke="#FFF9E6" stroke-width="1.3"/><path d="M14 5h4l-3.5 4H19" fill="none" stroke="#FDE047" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'spotlight':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><polygon points="12,3 21,19 3,19" fill="${c1}" fill-opacity="0.32" stroke="${c1}" stroke-width="1.4"/><circle cx="12" cy="5" r="3.2" fill="#FFF9E6" stroke="${c2}" stroke-width="1.3"/></svg>`;
    case 'cat_paw':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><ellipse cx="12" cy="15.5" rx="5.2" ry="4" fill="${c1}" stroke="#FFF9E6" stroke-width="1.3"/><circle cx="6.2" cy="10" r="2.1" fill="${c2}"/><circle cx="10.1" cy="7.5" r="2.1" fill="${c1}"/><circle cx="14.2" cy="7.5" r="2.1" fill="${c1}"/><circle cx="17.8" cy="10" r="2.1" fill="${c2}"/></svg>`;
    case 'coffee_cup':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="5" y="9" width="11" height="10" rx="2" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><path d="M16 11h2.5a2.2 2.2 0 0 1 0 4.4H16" fill="none" stroke="#FFF9E6" stroke-width="1.5"/><path d="M8.5 6C8.5 4.5 9.8 4.5 9.8 3M12.5 6C12.5 4.5 13.8 4.5 13.8 3" fill="none" stroke="${c1}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'music_note':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M9 17.5V6l10-2v11.5" fill="none" stroke="#FFF9E6" stroke-width="1.8" stroke-linecap="round"/><circle cx="7" cy="17.5" r="3" fill="${c1}" stroke="#FFF9E6" stroke-width="1.2"/><circle cx="17" cy="15.5" r="3" fill="${c2}" stroke="#FFF9E6" stroke-width="1.2"/></svg>`;
    case 'gamepad':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="3" y="7" width="18" height="10" rx="5" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><path d="M8 10v4M6 12h4" stroke="#FFF9E6" stroke-width="1.6" stroke-linecap="round"/><circle cx="15.5" cy="11" r="1.2" fill="#FDE047"/><circle cx="17.8" cy="13.2" r="1.2" fill="${c1}"/></svg>`;
    case 'book_page':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M4 5.5C7 4.5 10 5 12 6.8C14 5 17 4.5 20 5.5V18.5C17 17.5 14 18 12 19.6C10 18 7 17.5 4 18.5Z" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><line x1="12" y1="6.8" x2="12" y2="19.6" stroke="#FFF9E6" stroke-width="1.2"/></svg>`;
    case 'camera_flash':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="3" y="7" width="18" height="12" rx="3" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="12" cy="13" r="3.6" fill="#0B1124" stroke="${c1}" stroke-width="1.6"/><polygon points="18,4 19,6 21,6 19.5,7.4 20,9.5 18,8.2 16,9.5 16.5,7.4 15,6 17,6" fill="#FDE047"/></svg>`;
    case 'snowflake':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M12 2V22M3.4 7L20.6 17M20.6 7L3.4 17" stroke="${c1}" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="#FFF9E6" stroke="${c2}" stroke-width="1.2"/></svg>`;
    case 'ticket':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><line x1="15" y1="7" x2="15" y2="17" stroke="#FFF9E6" stroke-dasharray="2 2" stroke-width="1.3"/></svg>`;
    case 'mic_wave':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="9" y="3" width="6" height="10" rx="3" fill="${c1}" stroke="#FFF9E6" stroke-width="1.4"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6" fill="none" stroke="#FFF9E6" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'aqua_bottle':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="9.5" y="2.5" width="5" height="2.6" rx="0.8" fill="#FFF9E6"/><path d="M8 7L10 5.5H14L16 7V19.5A2 2 0 0 1 14 21.5H10A2 2 0 0 1 8 19.5Z" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><path d="M8.5 12H15.5" stroke="${c1}" stroke-width="1.6"/></svg>`;
    case 'sakura_petal':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M12 3C16.5 5.5 19.5 10 17.5 15.5C15.8 19.5 13 20.8 12 20.8C11 20.8 8.2 19.5 6.5 15.5C4.5 10 7.5 5.5 12 3Z" fill="${c1}" stroke="#FFF9E6" stroke-width="1.3"/><path d="M12 6V16" stroke="#FFF9E6" stroke-opacity="0.7" stroke-width="1.1"/></svg>`;
    case 'alarm_clock':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><circle cx="12" cy="13" r="7" fill="${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M12 9v4l2.8 1.8M5 5l3 2M19 5l-3 2" fill="none" stroke="${c1}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'danmaku_bubble':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M3 6a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 6v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.8v-3.8H5.5A2.5 2.5 0 0 1 3 14Z" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/><line x1="7" y1="8.5" x2="17" y2="8.5" stroke="#FFF9E6" stroke-width="1.5" stroke-linecap="round"/><line x1="7" y1="12" x2="14" y2="12" stroke="${c1}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
    case 'ghost_puff':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M6 19V11a6 6 0 0 1 12 0v8l-2-1.8L14 19l-2-1.8L10 19l-2-1.8Z" fill="${c1}" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="10" cy="11" r="1.2" fill="#0B1124"/><circle cx="14" cy="11" r="1.2" fill="#0B1124"/></svg>`;
    case 'bolt':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><polygon points="13.5,2 4.5,13.5 11.5,13.5 9.8,22 19.5,10 12.6,10" fill="${c1}" stroke="#FFF9E6" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    case 'prism_mirror':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><polygon points="12,2 21,12 12,22 3,12" fill="${c2}" stroke="#FFF9E6" stroke-width="1.5"/><polygon points="12,6 17,12 12,18 7,12" fill="${c1}" fill-opacity="0.72"/></svg>`;
    case 'heart_spark':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M12 20.5S4 15.2 4 9.5A4.3 4.3 0 0 1 12 6.8a4.3 4.3 0 0 1 8 2.7C20 15.2 12 20.5 12 20.5Z" fill="${c2}" stroke="#FFF9E6" stroke-width="1.4"/></svg>`;
    case 'dice_cube':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="4" y="4" width="16" height="16" rx="3.2" fill="${c2}" stroke="#FFF9E6" stroke-width="1.5"/><circle cx="8.5" cy="8.5" r="1.4" fill="#FFF9E6"/><circle cx="12" cy="12" r="1.4" fill="${c1}"/><circle cx="15.5" cy="15.5" r="1.4" fill="#FFF9E6"/></svg>`;
    case 'keycap':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><rect x="4" y="5" width="16" height="14" rx="3" fill="${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M9 11l3-3 3 3M12 8v8" fill="none" stroke="${c1}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'crown_star':
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><polygon points="3,18 4.5,7 9.5,12 12,5 14.5,12 19.5,7 21,18" fill="${c1}" stroke="#FFF9E6" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    case 'firework':
    default:
      return `<svg viewBox="0 0 24 24" class="v5-vfx-motif-svg"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6Z" fill="${c1}" stroke="#FFF9E6" stroke-width="1.3"/></svg>`;
  }
}

export interface S3VfxController {
  playSlotCast: (card: BattleCardDef, slotIdx: number, speedFactor: number) => void;
  playMainAttack: (
    card: BattleCardDef,
    dmg: number,
    highlight: boolean,
    suppressed: boolean,
    speedFactor: number
  ) => void;
  playBarrageVolley: (
    card: BattleCardDef,
    hitsCount: number,
    totalDmg: number,
    fromDev02: boolean,
    speedFactor: number
  ) => void;
  playEchoRetrigger: (
    sourceCard: BattleCardDef,
    targetCard: BattleCardDef,
    targetSlotIdx: number,
    dmg: number,
    isFinisher: boolean,
    speedFactor: number
  ) => void;
  updateShieldOrbit: (shieldsAfter: number, speedFactor: number) => void;
  playGuardAttack: (
    card: BattleCardDef | undefined,
    kind: 'pierce' | 'burst' | 'reflect',
    stacks: number,
    dmg: number,
    speedFactor: number
  ) => void;
  playArmorShatter: (speedFactor: number) => void;
  playBossDisruption: (
    bossId: BossId,
    kind: 'suppress' | 'warning' | 'blocked' | 'hit',
    reflectDmg: number,
    speedFactor: number
  ) => void;
  clearAll: () => void;
}

/**
 * Coordinates in normalized S3 arena space (matching viewBox 0 28 390 424):
 * - Zhouxin platform: (26.7%, 86.8%); wand tip ~ (34.5%, 73.5%)
 * - Boss platform: (74.4%, 46.2%); Boss core ~ (74.4%, 34.5%)
 */
export function createS3VfxController(
  vfxLayer: HTMLElement | null,
  getReducedMotion: () => boolean,
  getCardArtUrlFn: (cardId: string) => string
): S3VfxController {
  if (!vfxLayer) {
    const noop = () => {};
    return {
      playSlotCast: noop,
      playMainAttack: noop,
      playBarrageVolley: noop,
      playEchoRetrigger: noop,
      updateShieldOrbit: noop,
      playGuardAttack: noop,
      playArmorShatter: noop,
      playBossDisruption: noop,
      clearAll: noop,
    };
  }

  vfxLayer.innerHTML = `
    <div class="v5-vfx-stage-flare" data-vfx-flare></div>
    <div class="v5-vfx-cast-holo" data-vfx-holo>
      <img class="v5-pixel-svg v5-vfx-holo-art" data-vfx-holo-img src="" alt="" decoding="async" />
      <div class="v5-vfx-holo-meta">
        <span class="v5-vfx-holo-motif" data-vfx-holo-motif></span>
        <span class="v5-vfx-holo-name" data-vfx-holo-name></span>
      </div>
    </div>
    <div class="v5-vfx-shield-orbit" data-vfx-shields>
      ${[0, 1, 2, 3, 4].map((i) => `<span class="v5-vfx-shield-pip p${i}" data-shield-pip="${i}"></span>`).join('')}
    </div>
    <div class="v5-vfx-beam-line" data-vfx-beam></div>
    <div class="v5-vfx-echo-tether" data-vfx-echo-tether></div>
    <div class="v5-vfx-boss-wave" data-vfx-boss-wave></div>
    ${Array.from({ length: 7 })
      .map(
        (_, i) => `
      <div class="v5-vfx-proj" data-vfx-proj="${i}">
        <span class="v5-vfx-proj-icon" data-proj-icon></span>
        <span class="v5-vfx-proj-dm" data-proj-dm></span>
      </div>`
      )
      .join('')}
    <div class="v5-vfx-impact-core" data-vfx-impact>
      <span class="v5-vfx-ring r1" data-vfx-ring1></span>
      <span class="vfx-vfx-ring v5-vfx-ring r2" data-vfx-ring2></span>
      ${Array.from({ length: 6 })
        .map((_, i) => `<span class="v5-vfx-spark s${i}" data-vfx-spark="${i}"></span>`)
        .join('')}
    </div>
    <div class="v5-s3-dmg-pill" data-s3-dmg-pill></div>
  `;

  const flareEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-flare]');
  const holoEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo]');
  const holoImg = vfxLayer.querySelector<HTMLImageElement>('[data-vfx-holo-img]');
  const holoMotif = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-motif]');
  const holoName = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-name]');
  const beamEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-beam]');
  const echoTetherEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-echo-tether]');
  const bossWaveEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-boss-wave]');
  const impactEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-impact]');
  const ring1El = vfxLayer.querySelector<HTMLElement>('[data-vfx-ring1]');
  const ring2El = vfxLayer.querySelector<HTMLElement>('[data-vfx-ring2]');
  const sparkEls = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-vfx-spark]'));
  const shieldPips = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-shield-pip]'));
  const projPool = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-vfx-proj]')).map((el) => ({
    root: el,
    icon: el.querySelector<HTMLElement>('[data-proj-icon]'),
    dm: el.querySelector<HTMLElement>('[data-proj-dm]'),
  }));

  const activeAnimations = new Set<Animation>();

  const trackAnim = (el: HTMLElement | null, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null => {
    if (!el || typeof el.animate !== 'function') return null;
    if (getReducedMotion()) {
      el.style.opacity = '0';
      return null;
    }
    try {
      const anim = el.animate(keyframes, { ...options, fill: 'none' });
      activeAnimations.add(anim);
      anim.finished
        .catch(() => {})
        .finally(() => {
          activeAnimations.delete(anim);
        });
      return anim;
    } catch {
      return null;
    }
  };

  const triggerImpactBurst = (profile: CardVfxProfile, scaleMul: number, speedFactor: number) => {
    if (!impactEl || getReducedMotion()) return;
    impactEl.style.setProperty('--vfx-c1', profile.primaryColor);
    impactEl.style.setProperty('--vfx-c2', profile.secondaryColor);
    const dur = Math.max(140, Math.round(320 * speedFactor));

    trackAnim(
      ring1El,
      [
        { transform: 'translate3d(-50%, -50%, 0) scale(0.25)', opacity: 0.96 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.25 * scaleMul).toFixed(2)})`, opacity: 0.65, offset: 0.55 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.75 * scaleMul).toFixed(2)})`, opacity: 0 },
      ],
      { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );

    trackAnim(
      ring2El,
      [
        { transform: 'translate3d(-50%, -50%, 0) scale(0.18) rotate(0deg)', opacity: 0.9 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.45 * scaleMul).toFixed(2)}) rotate(${Math.round(profile.spinDeg * 0.4)}deg)`, opacity: 0 },
      ],
      { duration: Math.round(dur * 1.15), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );

    const motifSvg = renderMotifGlyphSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    sparkEls.forEach((sp, idx) => {
      sp.innerHTML = motifSvg;
      const angle = ((Math.PI * 2) / sparkEls.length) * idx + (profile.hueVariant * 0.35);
      const radius = (34 + (idx % 2) * 18) * scaleMul;
      const tx = Math.round(Math.cos(angle) * radius);
      const ty = Math.round(Math.sin(angle) * radius);
      trackAnim(
        sp,
        [
          { transform: 'translate3d(0, 0, 0) scale(0.45) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${tx}px, ${ty}px, 0) scale(1.05) rotate(${Math.round(profile.spinDeg * 0.6)}deg)`, opacity: 0 },
        ],
        { duration: Math.round(dur * 1.05), easing: 'cubic-bezier(0.18, 0.9, 0.32, 1)' }
      );
    });
  };

  const launchProjectiles = (
    profile: CardVfxProfile,
    card: BattleCardDef | undefined,
    count: number,
    speedFactor: number,
    withDanmakuText: boolean
  ) => {
    if (getReducedMotion()) return;
    const svgHtml = renderMotifGlyphSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    const total = Math.max(1, Math.min(projPool.length, count));
    const baseDur = Math.max(150, Math.round(290 * speedFactor));

    for (let i = 0; i < total; i++) {
      const slot = projPool[i];
      if (!slot) continue;
      slot.root.style.setProperty('--vfx-c1', profile.primaryColor);
      slot.root.style.setProperty('--vfx-c2', profile.secondaryColor);
      if (slot.icon) slot.icon.innerHTML = svgHtml;
      if (slot.dm) {
        const dm = withDanmakuText && card?.danmaku?.[i % 3]?.text ? card.danmaku[i % 3].text : '';
        slot.dm.textContent = dm.length > 9 ? `${dm.slice(0, 8)}…` : dm;
        slot.dm.style.display = dm ? 'inline-block' : 'none';
      }

      const spread = (i - (total - 1) / 2) * 16;
      const bendY =
        profile.trajectory === 'high_arc'
          ? -58 + spread * 0.45
          : profile.trajectory === 'low_skimmer'
            ? 22 + spread * 0.4
            : profile.trajectory === 'twin_helix'
              ? (i % 2 === 0 ? -42 : 34) + spread * 0.3
              : profile.trajectory === 'zig_bolt'
                ? (i % 2 === 0 ? -36 : 28)
                : profile.arcBendPx + spread;
      const midX = 78 + spread * 0.55;
      const endX = 152 + (i % 2 === 0 ? -6 : 6);
      const endY = -148 + (i % 3 - 1) * 8;
      const stagger = Math.round(i * 36 * speedFactor);

      trackAnim(
        slot.root,
        [
          { transform: 'translate3d(0px, 0px, 0) scale(0.5) rotate(0deg)', opacity: 0.95 },
          {
            transform: `translate3d(${Math.round(midX)}px, ${Math.round(-74 + bendY)}px, 0) scale(1.18) rotate(${Math.round(profile.spinDeg * 0.45)}deg)`,
            opacity: 1,
            offset: 0.52,
          },
          {
            transform: `translate3d(${endX}px, ${endY}px, 0) scale(0.82) rotate(${profile.spinDeg}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: baseDur,
          delay: stagger,
          easing: 'cubic-bezier(0.2, 0.86, 0.35, 1)',
        }
      );
    }
  };

  return {
    playSlotCast(card, _slotIdx, speedFactor) {
      const profile = getCardVfxProfile(card);
      vfxLayer.dataset.v5CardVfx = profile.signatureId;
      vfxLayer.style.setProperty('--vfx-c1', profile.primaryColor);
      vfxLayer.style.setProperty('--vfx-c2', profile.secondaryColor);
      if (holoImg) holoImg.src = getCardArtUrlFn(card.id);
      if (holoMotif) holoMotif.innerHTML = renderMotifGlyphSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
      if (holoName) holoName.textContent = card.shortName;

      if (!getReducedMotion() && holoEl) {
        const dur = Math.max(160, Math.round(340 * speedFactor));
        trackAnim(
          holoEl,
          [
            { transform: 'translate3d(0, 14px, 0) scale(0.74)', opacity: 0 },
            { transform: 'translate3d(0, 0px, 0) scale(1.04)', opacity: 1, offset: 0.28 },
            { transform: 'translate3d(0, -6px, 0) scale(1)', opacity: 0.96, offset: 0.78 },
            { transform: 'translate3d(0, -16px, 0) scale(0.92)', opacity: 0 },
          ],
          { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    },

    playMainAttack(card, dmg, highlight, suppressed, speedFactor) {
      const profile = getCardVfxProfile(card);
      const lCode =
        highlight || card.rarity === 'high'
          ? `l2-${card.id}`
          : `l1-${card.archetype}`;
      vfxLayer.dataset.v5Vfx = lCode;
      vfxLayer.dataset.v5CardVfx = profile.signatureId;
      vfxLayer.style.setProperty('--vfx-c1', profile.primaryColor);
      vfxLayer.style.setProperty('--vfx-c2', profile.secondaryColor);

      if (getReducedMotion()) return;

      const beamDur = Math.max(150, Math.round(280 * speedFactor));
      if (
        profile.pattern === 'charge_prism_beam' ||
        profile.pattern === 'aqua_lance_counter' ||
        highlight
      ) {
        const thick = highlight || dmg >= 80 ? 1.85 : suppressed ? 0.85 : 1.25;
        trackAnim(
          beamEl,
          [
            { transform: `rotate(-43deg) scaleX(0.12) scaleY(${thick})`, opacity: 0.96 },
            { transform: `rotate(-43deg) scaleX(1.04) scaleY(${(thick * 1.12).toFixed(2)})`, opacity: 1, offset: 0.45 },
            { transform: `rotate(-43deg) scaleX(1.1) scaleY(0.35)`, opacity: 0 },
          ],
          { duration: beamDur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }

      if (highlight || profile.hasScreenFlare) {
        trackAnim(
          flareEl,
          [
            { opacity: 0 },
            { opacity: 0.55, offset: 0.25 },
            { opacity: 0 },
          ],
          { duration: Math.round(beamDur * 1.1), easing: 'ease-out' }
        );
      }

      launchProjectiles(profile, card, Math.min(4, profile.projectileCount), speedFactor, false);
      triggerImpactBurst(profile, highlight ? 1.35 : suppressed ? 0.78 : 1.05, speedFactor);
    },

    playBarrageVolley(card, hitsCount, _totalDmg, fromDev02, speedFactor) {
      const profile = getCardVfxProfile(card);
      vfxLayer.dataset.v5Vfx = fromDev02 ? 'l2-dev_02' : 'l1-barrage';
      vfxLayer.dataset.v5CardVfx = `${profile.signatureId}-volley`;
      launchProjectiles(profile, card, Math.max(3, Math.min(7, hitsCount + 1)), speedFactor, true);
      triggerImpactBurst(profile, fromDev02 ? 1.22 : 1.05, speedFactor);
    },

    playEchoRetrigger(sourceCard, targetCard, targetSlotIdx, _dmg, isFinisher, speedFactor) {
      const srcProfile = getCardVfxProfile(sourceCard);
      const tgtProfile = getCardVfxProfile(targetCard);
      vfxLayer.dataset.v5Vfx = isFinisher ? 'l2-story_15' : 'l1-echo';
      vfxLayer.dataset.v5CardVfx = `${srcProfile.signatureId}-echo-${targetSlotIdx}`;

      if (!getReducedMotion() && echoTetherEl) {
        echoTetherEl.style.setProperty('--vfx-c1', tgtProfile.primaryColor);
        echoTetherEl.style.setProperty('--vfx-c2', srcProfile.primaryColor);
        const dur = Math.max(160, Math.round(300 * speedFactor));
        trackAnim(
          echoTetherEl,
          [
            { transform: 'translate3d(0, 18px, 0) scale(0.45) rotate(-18deg)', opacity: 0.96 },
            { transform: 'translate3d(42px, -48px, 0) scale(1.15) rotate(8deg)', opacity: 1, offset: 0.55 },
            { transform: 'translate3d(118px, -138px, 0) scale(0.9) rotate(24deg)', opacity: 0 },
          ],
          { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }

      launchProjectiles(tgtProfile, targetCard, isFinisher ? 5 : 3, speedFactor, false);
      triggerImpactBurst(srcProfile, isFinisher ? 1.38 : 1.1, speedFactor);
    },

    updateShieldOrbit(shieldsAfter) {
      const clamped = Math.max(0, Math.min(5, shieldsAfter));
      shieldPips.forEach((pip, idx) => {
        pip.classList.toggle('is-active', idx < clamped);
      });
    },

    playGuardAttack(card, kind, stacks, _dmg, speedFactor) {
      const profile = card ? getCardVfxProfile(card) : null;
      vfxLayer.dataset.v5Vfx =
        kind === 'burst' ? 'l2-story_20' : kind === 'reflect' ? 'l2-story_19' : 'l1-guard';
      if (profile) vfxLayer.dataset.v5CardVfx = `${profile.signatureId}-${kind}`;

      if (profile) {
        launchProjectiles(
          profile,
          card,
          kind === 'burst' ? Math.max(3, Math.min(6, stacks + 2)) : 3,
          speedFactor,
          false
        );
        triggerImpactBurst(profile, kind === 'burst' ? 1.35 : 1.08, speedFactor);
      }
      if (!getReducedMotion()) {
        trackAnim(
          beamEl,
          [
            { transform: 'rotate(-43deg) scaleX(0.2) scaleY(1.4)', opacity: 0.96 },
            { transform: 'rotate(-43deg) scaleX(1.06) scaleY(1.6)', opacity: 1, offset: 0.45 },
            { transform: 'rotate(-43deg) scaleX(1.12) scaleY(0.3)', opacity: 0 },
          ],
          { duration: Math.max(150, Math.round(280 * speedFactor)), easing: 'ease-out' }
        );
      }
    },

    playArmorShatter(speedFactor) {
      vfxLayer.dataset.v5Vfx = 'l2-armor-shatter';
      if (getReducedMotion()) return;
      const dur = Math.max(180, Math.round(360 * speedFactor));
      trackAnim(
        flareEl,
        [
          { opacity: 0 },
          { opacity: 0.68, offset: 0.3 },
          { opacity: 0 },
        ],
        { duration: dur, easing: 'ease-out' }
      );
      trackAnim(
        ring1El,
        [
          { transform: 'translate3d(-50%, -50%, 0) scale(0.3)', opacity: 1 },
          { transform: 'translate3d(-50%, -50%, 0) scale(2.1)', opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    },

    playBossDisruption(bossId, kind, _reflectDmg, speedFactor) {
      vfxLayer.dataset.v5BossVfx = `${bossId}-${kind}`;
      if (!bossWaveEl || getReducedMotion()) return;
      const color =
        bossId === 'boss_1' ? '#7DD3FC' : bossId === 'boss_2' ? '#C084FC' : '#F59E0B';
      bossWaveEl.style.setProperty('--boss-wave-color', color);
      const dur = Math.max(160, Math.round(310 * speedFactor));
      const endStop = kind === 'blocked' ? 'translate3d(-112px, 108px, 0) scale(0.75)' : 'translate3d(-168px, 162px, 0) scale(1.25)';

      trackAnim(
        bossWaveEl,
        [
          { transform: 'translate3d(0, 0, 0) scale(0.45)', opacity: 0.96 },
          { transform: endStop, opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );

      if (kind === 'blocked') {
        trackAnim(
          beamEl,
          [
            { transform: 'rotate(-43deg) scaleX(0.15) scaleY(1.3)', opacity: 0.95 },
            { transform: 'rotate(-43deg) scaleX(1.05) scaleY(1.5)', opacity: 0 },
          ],
          { duration: dur, easing: 'ease-out' }
        );
      }
    },

    clearAll() {
      for (const anim of activeAnimations) {
        try {
          anim.cancel();
        } catch {
          // ignore
        }
      }
      activeAnimations.clear();
      shieldPips.forEach((p) => p.classList.remove('is-active'));
      vfxLayer.dataset.v5Vfx = '';
      vfxLayer.dataset.v5CardVfx = '';
      vfxLayer.dataset.v5BossVfx = '';
    },
  };
}

export function getCardDisplayLabelForVfx(card: BattleCardDef): string {
  const profile = getCardVfxProfile(card);
  return escapeHtml(`${card.shortName} · ${profile.pattern}`);
}
