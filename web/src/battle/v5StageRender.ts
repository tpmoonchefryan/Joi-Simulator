import { escapeHtml } from '../assets/assetRegistry.ts';
import {
  ALL_BOSS_IDS,
  ALL_DEVICE_IDS,
  ARCHETYPE_META,
  BATTLE_CARD_BY_ID,
  BATTLE_DISCLAIMER_NOTE,
  BOSSES,
  DEVICES,
  STARTER_PACKS,
  UPGRADE_DELTA,
  getFloorBossConfig,
} from './battleData.ts';
import type {
  Archetype,
  BattleCardDef,
  BattleCardId,
  BossId,
  CardSkin,
  DeviceId,
  StarterPackId,
} from './battleTypes.ts';
import {
  getBossSpriteUrl,
  getCardArtUrl,
  getDeviceIconUrl,
  getJoiIdleFrames,
  getJoiSpriteUrl,
  getStudioMicUrl,
  getZhouxinUrl,
} from './v5Assets.ts';
import type { V5ProfileState } from './v5Storage.ts';
import { getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import { getContiguousQuoteExcerpt } from './v5SceneBackdrop.ts';
import {
  renderAskboxPixelIconSvg,
  renderBackArrowPixelIconSvg,
  renderBookSkinPixelIconSvg,
  renderBossCrownPixelIconSvg,
  renderCardDeckPixelIconSvg,
  renderCassettePixelIconSvg,
  renderCheckPixelIconSvg,
  renderClapperJumpPixelIconSvg,
  renderClipboardPixelIconSvg,
  renderClosePixelIconSvg,
  renderDicePixelIconSvg,
  renderFastForwardPixelIconSvg,
  renderForwardArrowPixelIconSvg,
  renderGithubPixelIconSvg,
  renderHeadsetPixelIconSvg,
  renderIcePixelPinSvg,
  renderInfoPixelPinSvg,
  renderLockPixelIconSvg,
  renderMixerPixelIconSvg,
  renderPalettePixelIconSvg,
  renderPausePixelIconSvg,
  renderPixelArcadeCtaSvg,
  renderPixelArcadeSingleCtaSvg,
  renderPixelAskboxEnvelopeHeaderSvg,
  renderPixelBottleShieldPipSvg,
  renderPixelCassetteSvg,
  renderPixelDmgCrestHtml,
  renderPixelMasterTcgFrameSvg,
  renderPixelPanelFrameSvg,
  renderPixelTcgCardFrameSvg,
  renderPlayPixelIconSvg,
  renderRewindPixelIconSvg,
  renderRipeningOrangeSvg,
  renderRoutePixelGlyphSvg,
  renderSakuraSkinPixelIconSvg,
  renderSegmentedPixelBarHtml,
  renderSpeakerPixelIconSvg,
  renderStarForgePixelIconSvg,
  renderSwapPixelIconSvg,
  renderTrashPixelIconSvg,
  renderTrophyTowerPixelIconSvg,
  renderWarnPixelIconSvg,
} from './v5PixelChrome.ts';
import {
  renderS0StudioDeskSvg,
  renderS0StudioRoomSvg,
  renderS1StudioHeaderDeskSvg,
  renderS1StudioHeaderRoomSvg,
  renderS3PixelRealityArenaSvg,
  renderS4ReturnStudioRoomSvg,
} from './v5PixelRooms.ts';
import { formatBalancedCardTitle } from './v5CardFrame.ts';

const ARCH_ENG: Record<Archetype, string> = {
  barrage: 'BARRAGE',
  echo: 'ECHO',
  amp: 'CHARGE',
  guard: 'GUARD',
};

const ARCH_BADGE_SHORT: Record<Archetype, string> = {
  barrage: '弹幕流',
  echo: '回响流',
  amp: '蓄力流',
  guard: '盾反流',
};

const ARCH_BADGE_MICRO: Record<Archetype, string> = {
  barrage: '弹幕',
  echo: '回响',
  amp: '蓄力',
  guard: '盾反',
};

const CASSETTE_TITLE: Record<Archetype, string> = {
  barrage: '弹幕连射',
  echo: '复读回响',
  amp: '倍率蓄力',
  guard: '稳场盾反',
};

const DEVICE_SHORT_NAME: Record<DeviceId, string> = {
  dev_01: '直连麦',
  dev_02: '回声混响',
  dev_03: '提词备忘',
  dev_04: '笑声按钮',
  dev_05: '备用电池',
  dev_06: '静音弹幕',
  dev_07: '青轴键盘',
  dev_08: '双屏提词',
  dev_09: '深夜美式',
  dev_10: '双卡磁带',
  dev_11: '星光书签',
  dev_12: '监听耳机',
  dev_13: '暖橘夜灯',
  dev_14: '干花香薰',
  dev_15: '场记打板',
  dev_16: '保温吨桶',
  dev_17: '橘子抱枕',
  dev_18: '防喷滤网',
  dev_19: '霓虹灯牌',
  dev_20: '降噪耳塞',
  dev_21: '感谢明信片',
  dev_22: '招财橘猫',
  dev_23: '补光环灯',
  dev_24: '满电光棒',
};

const DEVICE_COMPACT_RULE: Record<DeviceId, string> = {
  dev_01: '每发弹幕+5伤 · 满4弹升气氛',
  dev_02: '复发×1.25 · 追加1发穿甲弹',
  dev_03: '倍率上限×3.5 · 次轮蓄力+6',
  dev_04: '开局+1盾 · 消盾反震15穿甲',
  dev_05: '#1/#6基础伤+6 · 复发继承',
  dev_06: '2流派+4伤 · 4同流#6×1.25',
  dev_07: '第1轮弹幕+1 · 首波+6穿甲',
  dev_08: '每6发弹幕 · +0.25×与+5蓄力',
  dev_09: '#1破冰/暖场 · 追射2发穿甲弹',
  dev_10: '每轮首复×1.25 · 蓄力+6',
  dev_11: '被复发回忆 · 本场基础伤+6',
  dev_12: '复发附加35% · 蓄力池直伤',
  dev_13: '第1轮升倍/升温 · 额外+0.15×',
  dev_14: '蓄力注能+2 · 溢出转2×穿甲',
  dev_15: '第2轮#5/#6 · ×1.18高光+16',
  dev_16: '水瓶盾溢出 · 每层+18穿甲',
  dev_17: '盾挡干扰后 · 下槽基础伤+14',
  dev_18: '转入第2轮 · 每余1盾+0.2×',
  dev_19: '全队基础+3 · 免冷压与#1+0.2×',
  dev_20: '首次无盾遇袭 · 免控并+0.2×',
  dev_21: '每1珍藏/★卡 · 全队基础伤+3',
  dev_22: '首破甲或高光 · 追加28穿甲',
  dev_23: '已强化★+8卡 · 基础额外+10',
  dev_24: '#6高倍/高连携 · 爆发24穿甲',
};

const DEVICE_EXPANDED_RULE: Record<DeviceId, string> = {
  dev_01: '每发弹幕额外 +5 伤；每跨过 4 发弹幕立即升 1 档气氛',
  dev_02: '每次回响复发 ×1.25；命中未致死追加 1 发穿甲弹幕',
  dev_03: '倍率上限扩至 ×3.5；第 2 轮向蓄力池额外注入 +6',
  dev_04: '开局自带 1 层水瓶盾；每次消盾追加 +15 穿甲反震伤',
  dev_05: '#1 与 #6 号位基础伤 +6；回响复发 #1 时完整继承',
  dev_06: '2 流派各≥2 张全队 +4；同流派≥4 张时 #6 全伤 ×1.25',
  dev_07: '第 1 轮每次发射弹幕数量 +1；首波弹幕每发 +6 穿甲伤',
  dev_08: '累计弹幕每跨过 6 的倍数，倍率 +0.25× 并蓄力 +5',
  dev_09: '每轮第 1 槽破冰或暖场时，额外追射 2 发穿甲弹幕',
  dev_10: '每轮首次回响复发 ×1.25，并向蓄力伤害池注入 +6',
  dev_11: '任意槽位每被复发 1 次，本场基础伤永久 +6（主攻同享）',
  dev_12: '每次回响复发附加当前蓄力池 35%（向上取整）伤害',
  dev_13: '第 1 轮每次升温或升倍时，额外 +0.15× 心理连击倍率',
  dev_14: '每次蓄力注能 +2；溢出 30 上限部分转为 2 倍穿甲伤',
  dev_15: '第 2 轮 #5/#6 号位主攻 ×1.18；高光时再追加 +16 穿甲',
  dev_16: '水瓶盾超出 5 层上限时，每溢出 1 层转为 +18 穿甲冲锋',
  dev_17: '水瓶盾每次成功抵挡干扰后，下一槽位基础伤额外 +14',
  dev_18: '第 1 轮转入第 2 轮时，每保留 1 盾令倍率 +0.2×',
  dev_19: '全队基础伤 +3；首槽免疫早八冷压且出手后 +0.2×',
  dev_20: '首次无盾遭遇首领干扰时免除惩罚并 +0.2×（限 1 次）',
  dev_21: '每携带 1 张珍藏 ★ 或 ★+8 回忆全队基础 +3（至多 +12）',
  dev_22: '单场首次触发高光一击或击破护甲线时，追加 +28 穿甲',
  dev_23: '所有已强化（★+8）回忆基础伤额外 +10（复发完整继承）',
  dev_24: '#6 号位结束时若倍率 ≥×2.0 或连携 ≥6，爆发 +24 穿甲',
};

const DEVICE_SYNERGY_TIP: Record<DeviceId, string> = {
  dev_01: '适合搭配高频连射与散射弹幕回忆，每波多发弹幕可快速推升全队气氛倍率。',
  dev_02: '与「复发前槽」及连携成长卡配合极佳，追加的穿甲弹也能同步联动直连麦升档。',
  dev_03: '适合长线叠倍率的蓄力核心阵型，第 2 轮自动补能，方便 #5/#6 号位高额收尾。',
  dev_04: '克制高干扰首领，既提供开局容错水瓶盾，也让护盾反震与爆盾流稳定输出穿甲伤。',
  dev_05: '将高基础或关键连携回忆放在 #1 与 #6 号位收益最大，前位被复发时加成照常生效。',
  dev_06: '「4+2」双流派阵型可同时吃满全队 +4 与 6 号位 ×1.25 双重加成，主爆发放 #6 最稳妥。',
  dev_07: '让前轮弹幕阵瞬间爆发并压低早高峰/红点首领节奏，配直连麦极易第 1 轮刷屏。',
  dev_08: '中长盘弹幕池引擎核心，既抬心理倍率又喂养蓄力，适合弹幕+高光混编阵。',
  dev_09: '把破冰弹幕/破冰盾置于 #1 号位可稳吃 2 发穿甲弹，开局直接撬动现实护甲线。',
  dev_10: '适合第 2–4 号位率先发起复发的主核回响流，每轮都能多攒一截蓄力池。',
  dev_11: '多张回响重复触发同一张核心卡时收益滚雪球，后程越复发基础越高。',
  dev_12: '搭配带蓄力池的混编回响队极强，每次复发都能把蓄力池白嫖转成复发爆发。',
  dev_13: '第 1 轮轻松叠高心理倍率，即使不带传统盾挡也能抢在第 2 轮先手高光。',
  dev_14: '完美解决蓄力池 30 上限溢出浪费，溢出直接变穿甲直伤砸向重甲首领。',
  dev_15: '高光爆发卡（或高基础大卡）放第 5、第 6 号位即可稳定吃满 ×1.18 与穿甲追击。',
  dev_16: '多盾卡高频叠加也不怕满 5 层溢出，直接把多余水瓶盾变成穿甲冲锋。',
  dev_17: '面临干扰密集首领时把主力核心摆在干扰槽之后一格，稳吃 +14 基础顺风反击。',
  dev_18: '若第 1 轮末尾保住多层水瓶盾未消耗，进入第 2 轮直接以高倍起跑收割。',
  dev_19: '彻底解放首槽选牌限制，不怕早八冷气压且稳定带起全队前期输出。',
  dev_20: '不走盾反流时的优质保险件，关键回合无盾也不会被哈欠波/账单打断节奏。',
  dev_21: '中后期高罕珍藏卡和 ★+8 强化卡越多收益越高，适合所有流派。',
  dev_22: '无论是蓄力高光还是穿甲破甲线都能第一时间追加 +28 穿甲补刀。',
  dev_23: '越常去补给里选择「永久强化 ★+8」收益越大，与回响反复复发强化槽极配。',
  dev_24: '只需阵型成型达到倍率 ≥×2.0 或累计连携 ≥6 次，每轮 6 号位稳打一发穿甲收尾。',
};

function renderDeviceEffectSummary(deviceId: DeviceId): string {
  return escapeHtml(DEVICE_COMPACT_RULE[deviceId]);
}

const DEVICE_PIXEL_TAG: Record<DeviceId, { text: string; route: Archetype | null }> = {
  dev_01: { text: '弹幕专精', route: 'barrage' },
  dev_02: { text: '混响桥接', route: 'echo' },
  dev_03: { text: '蓄力专精', route: 'amp' },
  dev_04: { text: '盾反专精', route: 'guard' },
  dev_05: { text: '首尾强化', route: null },
  dev_06: { text: '双流协同', route: null },
  dev_07: { text: '首轮连弹', route: 'barrage' },
  dev_08: { text: '弹蓄联动', route: 'barrage' },
  dev_09: { text: '破冰追弹', route: 'barrage' },
  dev_10: { text: '首复重击', route: 'echo' },
  dev_11: { text: '复发成长', route: 'echo' },
  dev_12: { text: '蓄力桥接', route: 'echo' },
  dev_13: { text: '稳态叠倍', route: 'amp' },
  dev_14: { text: '溢蓄穿甲', route: 'amp' },
  dev_15: { text: '尾槽终拍', route: 'amp' },
  dev_16: { text: '溢盾冲锋', route: 'guard' },
  dev_17: { text: '挡后反击', route: 'guard' },
  dev_18: { text: '留盾升倍', route: 'guard' },
  dev_19: { text: '暖开免疫', route: null },
  dev_20: { text: '免控保险', route: null },
  dev_21: { text: '珍藏增幅', route: null },
  dev_22: { text: '破甲追击', route: null },
  dev_23: { text: '强化共鸣', route: null },
  dev_24: { text: '终结应援', route: null },
};

const BOSS_STAGE_META: Record<
  BossId,
  { clock: string; dotClass: '' | 'is-lav' | 'is-amber'; warnBanner: string; tierBadge: string }
> = {
  boss_1: {
    clock: 'MON 08:00',
    dotClass: '',
    warnBanner: '早八低气压 · 首槽破冰升温可解',
    tierBadge: '浅层 · 第1-2层',
  },
  boss_2: {
    clock: '03:00 AM',
    dotClass: 'is-lav',
    warnBanner: '哈欠波 · 3号位后无盾折半',
    tierBadge: '浅层 · 第1-2层',
  },
  boss_3: {
    clock: 'THU 14:00',
    dotClass: 'is-amber',
    warnBanner: '催稿追问 · 4号位后留盾防减伤',
    tierBadge: '深层 · 第3/7+层',
  },
  boss_4: {
    clock: '08:15 AM',
    dotClass: '',
    warnBanner: '早高峰挤压 · 前3槽打满3发弹幕解围',
    tierBadge: '浅层 · 第1-2层',
  },
  boss_5: {
    clock: '18:30 PM',
    dotClass: '',
    warnBanner: '骤雨倾盆 · 4号位后有盾反赚+8蓄力',
    tierBadge: '浅层 · 第1-2层',
  },
  boss_6: {
    clock: '21:45 PM',
    dotClass: 'is-lav',
    warnBanner: '99+红点 · 前3槽弹幕或回响可清',
    tierBadge: '中层 · 第4-6层',
  },
  boss_7: {
    clock: 'FRI 17:55',
    dotClass: 'is-amber',
    warnBanner: '返工长卷 · 2号位触发回响免改稿',
    tierBadge: '中层 · 第4-6层',
  },
  boss_8: {
    clock: 'DAY 30TH',
    dotClass: 'is-amber',
    warnBanner: '重甲账单 · 4号位后留盾保蓄力池',
    tierBadge: '中层 · 第4-6层',
  },
  boss_9: {
    clock: '00:05 AM',
    dotClass: 'is-lav',
    warnBanner: '缓冲转圈 · 3号位后备盾防断流',
    tierBadge: '中层 · 第4-6层',
  },
  boss_10: {
    clock: '19:30 PM',
    dotClass: 'is-amber',
    warnBanner: '圆桌目光 · 交替流派排阵免递减',
    tierBadge: '深层 · 第3/7+层',
  },
  boss_11: {
    clock: 'SUN 23:00',
    dotClass: 'is-lav',
    warnBanner: '周一倒计时 · 4号位达×1.8或留盾',
    tierBadge: '深层 · 第3/7+层',
  },
  boss_12: {
    clock: 'Q4 REVIEW',
    dotClass: 'is-amber',
    warnBanner: '末槽终审 · 第5槽前破甲或留盾护#6',
    tierBadge: '深层 · 第3/7+层',
  },
};

function isBossCounterReady(
  bossId: BossId,
  formation?: readonly BattleCardId[],
  devices: readonly DeviceId[] = []
): boolean {
  const slot0 = formation?.[0] ? BATTLE_CARD_BY_ID[formation[0]] : null;
  const hasShield = Boolean(
    formation?.some((cid) => Boolean(BATTLE_CARD_BY_ID[cid]?.mechanics.stateEffect?.shieldGain))
  ) || devices.includes('dev_04') || devices.includes('dev_20');
  if (bossId === 'boss_1') {
    return Boolean(slot0 && (slot0.isIcebreak || slot0.mechanics.onMain?.quietBonusDmg)) || devices.includes('dev_19');
  }
  if (bossId === 'boss_4') {
    const frontBarrage = (formation || []).slice(0, 3).some((cid) => Boolean(BATTLE_CARD_BY_ID[cid]?.mechanics.barrageEffect));
    return frontBarrage || devices.includes('dev_07') || devices.includes('dev_09');
  }
  if (bossId === 'boss_6') {
    return (formation || []).slice(0, 3).some((cid) => {
      const m = BATTLE_CARD_BY_ID[cid]?.mechanics;
      return Boolean(m?.barrageEffect || m?.echoEffect?.target);
    });
  }
  if (bossId === 'boss_7') {
    return Boolean(formation?.[1] && BATTLE_CARD_BY_ID[formation[1]]?.mechanics.echoEffect?.target) || hasShield;
  }
  if (bossId === 'boss_10') {
    if (!formation || formation.length < 2) return false;
    for (let i = 1; i < formation.length; i += 1) {
      if (BATTLE_CARD_BY_ID[formation[i]]?.archetype === BATTLE_CARD_BY_ID[formation[i - 1]]?.archetype) {
        return false;
      }
    }
    return true;
  }
  return hasShield;
}

function getCardCompactActionLabel(card: BattleCardDef): string {
  if (card.isIcebreak && card.mechanics.barrageEffect?.shots) return '破冰+弹';
  if (card.isIcebreak && card.mechanics.stateEffect?.shieldGain) return `+${card.mechanics.stateEffect.shieldGain}水瓶盾`;
  if (card.mechanics.barrageEffect?.finisherShots) return '终结齐射';
  if (card.mechanics.barrageEffect?.shots) return `连射×${card.mechanics.barrageEffect.shots}`;
  if (card.mechanics.barrageEffect?.barrageBonusAfter) return `全弹+${card.mechanics.barrageEffect.barrageBonusAfter}`;
  if (card.mechanics.echoEffect?.finisherPerEcho) return '回响终结';
  if (card.mechanics.echoEffect?.selfGrowthOnEchoed) return '成长+8';
  if (card.mechanics.echoEffect?.armNextEchoBoost) return '下次回响';
  if (card.mechanics.echoEffect?.target) return '复发前槽';
  if (card.mechanics.onMain?.highlightMult) return '穿甲×2';
  if (card.mechanics.stateEffect?.carryDmgDelta) return `蓄力+${card.mechanics.stateEffect.carryDmgDelta}`;
  if (card.mechanics.stateEffect?.carryComboDelta) return `倍率+${card.mechanics.stateEffect.carryComboDelta.toFixed(1)}`;
  if (card.mechanics.guardEffect?.burstConsume) return '爆盾清场';
  if (card.mechanics.guardEffect?.passiveReflectOnBossBlock) return `反震${card.mechanics.guardEffect.passiveReflectOnBossBlock}`;
  if (card.mechanics.guardEffect?.piercePerShield) return `穿甲+${card.mechanics.guardEffect.piercePerShield}`;
  if (card.mechanics.stateEffect?.shieldGain) return `+${card.mechanics.stateEffect.shieldGain}水瓶盾`;
  return card.roleLabel.slice(0, 4);
}

function getWorkshopCausalSummary(
  formation: readonly BattleCardId[],
  focusIdx: number,
  bossId: BossId
): { headline: string; detail: string; isPositive: boolean } {
  const card = BATTLE_CARD_BY_ID[formation[focusIdx]];
  const slot0 = BATTLE_CARD_BY_ID[formation[0]];
  const iceReady = slot0.isIcebreak || Boolean(slot0.mechanics.onMain?.quietBonusDmg);
  if (focusIdx === 0) {
    if (iceReady) {
      return {
        headline: '✓ #1 号位连携预览 · 首槽破冰已就绪',
        detail: `开场立即暖场 +0.5× 并激活后续连携 · ${card.effectShort}`,
        isPositive: true,
      };
    }
    return {
      headline: '⚠ #1 号位连携预览 · 首槽未破冰将受冷气压 ×0.7',
      detail: '建议将带破冰标记的回忆移至 #1 号位暖开直播间气氛',
      isPositive: false,
    };
  }
  const boss = BOSSES[bossId];
  return {
    headline: `✦ #${focusIdx + 1} 号位连携预览 · 《${card.shortName}》`,
    detail: `${card.effectShort}（当前面对：${boss.name}）`,
    isPositive: true,
  };
}

export function renderJoiIdleSprite(skin: CardSkin, sizeClass: string): string {
  const frames = getJoiIdleFrames(skin);
  return `
    <div class="${sizeClass}" data-v5-character="joi" data-v5-skin="${escapeHtml(skin)}">
      <img class="v5-pixel-svg v5-joi-frame f0" src="${escapeHtml(frames[0])}" alt="轴伊" decoding="async" draggable="false" />
      <img class="v5-pixel-svg v5-joi-frame f1" src="${escapeHtml(frames[1])}" alt="" aria-hidden="true" decoding="async" draggable="false" />
      <img class="v5-pixel-svg v5-joi-frame f2" src="${escapeHtml(frames[2])}" alt="" aria-hidden="true" decoding="async" draggable="false" />
      <img class="v5-pixel-svg v5-joi-frame f3" src="${escapeHtml(frames[3])}" alt="" aria-hidden="true" decoding="async" draggable="false" />
    </div>
  `;
}

export function renderUnifiedMic(className: string): string {
  return `<img class="v5-pixel-svg ${className}" data-v5-mic="akg_c214" data-asset-slot="deviceIconSlot" src="${escapeHtml(getStudioMicUrl())}" alt="AKG C214 电容麦" decoding="async" draggable="false" />`;
}

export function renderSingleZhouxin(
  pose: 'idle' | 'happy' | 'call' | 'sad' | 'surprised' | 'back' | 'battle_idle' | 'battle_cast' | 'battle_guard',
  className: string,
  trackAsCharacter = true
): string {
  return `<img class="v5-pixel-svg ${className}" ${trackAsCharacter ? 'data-v5-character="zhouxin"' : ''} data-v5-zhouxin-pose="${escapeHtml(pose)}" ${trackAsCharacter ? 'data-asset-slot="avatarSlot"' : ''} src="${escapeHtml(getZhouxinUrl(pose))}" alt="轴芯" decoding="async" draggable="false" />`;
}

export function renderDeviceSprite(deviceId: DeviceId, className = 'v5-dev-icon'): string {
  const dev = DEVICES[deviceId];
  return `<img class="v5-pixel-svg ${className}" data-asset-slot="deviceIconSlot" src="${escapeHtml(getDeviceIconUrl(deviceId))}" alt="${escapeHtml(dev.name)}" decoding="async" draggable="false" />`;
}

export function renderS0Screen(
  profile: V5ProfileState,
  savedRun: { floor: number } | null,
  isEntering: boolean
): string {
  const { settings, highestFloor, encounteredCardIds } = profile;
  const skin = settings.skin;
  const hasResume = savedRun !== null;
  const zxPose = skin === 'flowers' ? 'happy' : 'idle';

  const towerFloorLabel = hasResume ? savedRun.floor : Math.max(1, highestFloor);
  const progressPct = hasResume
    ? Math.max(12, Math.min(100, Math.round((savedRun.floor / Math.max(savedRun.floor + 2, highestFloor || 6)) * 100)))
    : Math.max(8, Math.min(100, Math.round((encounteredCardIds.length / 186) * 100)));
  const codexPct = Math.max(6, Math.min(100, Math.round((encounteredCardIds.length / 186) * 100)));
  const orangeTier: 1 | 2 | 3 | 4 = hasResume
    ? (Math.min(4, Math.max(1, savedRun.floor)) as 1 | 2 | 3 | 4)
    : (Math.min(4, Math.max(1, Math.ceil(Math.max(1, highestFloor) / 2))) as 1 | 2 | 3 | 4);
  const roomBadgeText = skin === 'flowers' ? 'Joi · Flowers 花坊阁楼' : 'Joi · Library 深夜书房';

  const statusCardInner = `
    ${renderPixelPanelFrameSvg(skin, 'panel')}
    <span class="v5-s0-dock-icon is-amber" aria-hidden="true">
      ${renderCassettePixelIconSvg(skin)}
    </span>
    <span class="v5-s0-dock-copy">
      <strong class="v5-s0-dock-title">${hasResume ? '继续夜播' : '现实爬塔记录'}</strong>
      <span class="v5-s0-dock-desc">最高第 ${highestFloor} 层 · 随机回忆构筑</span>
    </span>
    <span class="v5-s0-progress-pill is-${skin}">
      <span class="v5-s0-progress-top">
        <strong>${hasResume ? `第 ${towerFloorLabel} 层` : `最高 ${highestFloor} 层`}</strong>
        <span>${hasResume ? `最高 ${highestFloor} 层` : `${encounteredCardIds.length} / 186`}</span>
      </span>
      ${renderSegmentedPixelBarHtml(progressPct / 100, 12, skin, 'gold')}
    </span>
    <span class="v5-s0-chev" aria-hidden="true">›</span>
  `;

  return `
    <div class="v5-screen-layer v5-s0-screen is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s0">
      <div class="v5-s0-backdrop" aria-hidden="true">
        ${renderS0StudioRoomSvg(skin)}
        <div class="v5-s0-actors-stage">
          ${renderJoiIdleSprite(skin, 'v5-s0-joi-wrap')}
        </div>
        ${renderS0StudioDeskSvg(skin)}
        <div class="v5-s0-desk-props">
          ${renderUnifiedMic('v5-s0-mic')}
          ${renderSingleZhouxin(zxPose, 'v5-s0-zhouxin')}
        </div>
      </div>

      <div class="v5-s0-desk-interactive">
        <button
          type="button"
          class="v5-s0-orange-btn"
          data-v5-action="poke-desk-orange"
          aria-label="戳一戳桌上的绿叶橘子"
        >
          ${renderRipeningOrangeSvg(orangeTier)}
        </button>
        <div
          class="v5-s0-bubble is-${skin}"
          data-v5-s0-bubble="true"
          data-active="false"
          role="status"
          aria-live="polite"
        ></div>
      </div>

      <div class="v5-s0-foreground">
        <header class="v5-topbar v5-s0-topbar">
          <div class="v5-onair-pill v5-s0-onair is-pixel">
            <span class="v5-onair-dot" aria-hidden="true"></span>
            <strong>ON AIR</strong>
            <span class="v5-onair-sep" aria-hidden="true">|</span>
            <span>22:00</span>
          </div>
          <div class="v5-top-actions">
            <div class="v5-skin-switch is-pixel" role="group" aria-label="主播皮肤切换">
              <button
                type="button"
                class="v5-skin-opt ${skin === 'library' ? 'is-active' : ''}"
                data-v5-action="set-skin"
                data-v5-skin-val="library"
                aria-pressed="${skin === 'library' ? 'true' : 'false'}"
              ><span class="v5-skin-opt-pill">Library</span></button>
              <button
                type="button"
                class="v5-skin-opt ${skin === 'flowers' ? 'is-active' : ''}"
                data-v5-action="set-skin"
                data-v5-skin-val="flowers"
                aria-pressed="${skin === 'flowers' ? 'true' : 'false'}"
              ><span class="v5-skin-opt-pill">Flowers</span></button>
            </div>
            <button
              type="button"
              class="v5-orb-btn is-pixel"
              data-v5-action="toggle-mute"
              aria-label="${settings.muted ? '取消静音' : '切换静音'}"
            ><span class="v5-orb-inner">${
              settings.muted
                ? `<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="3" height="4" fill="#FCA5A5"/><polygon points="5,6 9,3 9,13 5,10" fill="#FCA5A5"/><rect x="11" y="5" width="2" height="2" fill="#FCA5A5"/><rect x="13" y="7" width="2" height="2" fill="#FCA5A5"/><rect x="11" y="9" width="2" height="2" fill="#FCA5A5"/><rect x="13" y="5" width="2" height="2" fill="#FCA5A5"/><rect x="11" y="7" width="2" height="2" fill="#FCA5A5"/><rect x="13" y="9" width="2" height="2" fill="#FCA5A5"/></svg>`
                : `<svg viewBox="0 0 16 16" width="16" height="16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="3" height="4" fill="#FFCE65"/><polygon points="5,6 9,3 9,13 5,10" fill="#FFCE65"/><rect x="11" y="6" width="2" height="4" fill="#E0F2FE"/><rect x="14" y="4" width="2" height="8" fill="#93C5FD"/></svg>`
            }</span></button>
          </div>
        </header>

        <div class="v5-s0-title-card">
          <div class="v5-s0-room-tag is-${skin}">
            <span class="v5-px-dot" aria-hidden="true"></span>
            <span>${roomBadgeText}</span>
          </div>
          <h1 class="v5-s0-logo" style="margin:0;">轴伊模拟器</h1>
          <div class="v5-s0-eng">JOI SIMULATOR</div>
          <div class="v5-s0-filigree" aria-hidden="true">
            <span class="v5-filigree-line is-left"></span>
            <span class="v5-filigree-star">✦</span>
            <span class="v5-filigree-line is-right"></span>
          </div>
          <div class="v5-s0-sub">每晚 22:00 · 看完直播迎战现实</div>
        </div>

        <div class="v5-s0-spacer" aria-hidden="true"></div>

        <div class="v5-s0-menu-dock">
          <div class="v5-s0-dock-header is-${skin}">
            <span class="v5-s0-dock-badge">STUDIO DECK · 22:00</span>
            <span class="v5-s0-citrus-mini">
              ${renderRipeningOrangeSvg(orangeTier)}
              <span>STAGE ${String(towerFloorLabel).padStart(2, '0')}</span>
            </span>
          </div>

          <button type="button" class="v5-s0-hero-btn is-pixel" data-v5-action="start-stream">
            ${renderPixelArcadeCtaSvg(skin)}
            <span class="v5-s0-play-ring" aria-hidden="true"><span class="v5-s0-play-tri">▶</span></span>
            <span class="v5-s0-hero-left">
              <strong>开始今晚直播</strong>
              <span>START NEW STREAM</span>
            </span>
            <span class="v5-s0-hero-div" aria-hidden="true"></span>
            <span class="v5-s0-hero-right">
              <strong>全新开播</strong>
              <span>ARCHIVE RUN</span>
            </span>
          </button>

          ${
            hasResume
              ? `<button type="button" class="v5-s0-dock-card is-button is-pixel" data-v5-action="resume-run" data-v5-tower-summary="true">${statusCardInner}</button>`
              : `<div class="v5-s0-dock-card is-pixel" data-v5-tower-summary="true">${statusCardInner}</div>`
          }

          <div class="v5-s0-dual-row">
            <button type="button" class="v5-s0-sub-card is-codex is-pixel" data-v5-action="open-codex" data-focus-key="s0-codex">
              ${renderPixelPanelFrameSvg(skin, 'chip')}
              <span class="v5-s0-dock-icon is-lav" aria-hidden="true">
                ${renderAskboxPixelIconSvg(skin)}
              </span>
              <span class="v5-s0-sub-copy">
                <strong>故事与原话图鉴</strong>
                <span>已邂逅 ${encounteredCardIds.length}/186 · 原话溯源</span>
                ${renderSegmentedPixelBarHtml(codexPct / 100, 10, skin, 'accent')}
              </span>
              <span class="v5-s0-chev" aria-hidden="true">›</span>
            </button>
            <button type="button" class="v5-s0-sub-card is-settings is-pixel" data-v5-action="open-settings" data-focus-key="s0-settings">
              ${renderPixelPanelFrameSvg(skin, 'chip')}
              <span class="v5-s0-dock-icon is-cyan" aria-hidden="true">
                ${renderMixerPixelIconSvg(skin)}
              </span>
              <span class="v5-s0-sub-copy">
                <strong>设置</strong>
                <span>音效 / 显示</span>
              </span>
            </button>
          </div>

          <div class="v5-s0-footer-note">轴伊非官二创 · 22:00 回忆充电企划</div>
        </div>
      </div>
    </div>
  `;
}

export function renderS1Screen(params: {
  skin: CardSkin;
  packOffers: StarterPackId[];
  selectedStarterPackId: StarterPackId | null;
  runNumber: number;
  isEntering: boolean;
}): string {
  const { skin, packOffers, selectedStarterPackId, isEntering } = params;
  const zxPose = skin === 'flowers' ? 'happy' : 'idle';
  const inspectedPackId = selectedStarterPackId ?? packOffers[0];
  const inspectedPack = STARTER_PACKS[inspectedPackId];

  const cassettesHtml = packOffers
    .map((pid) => {
      const pack = STARTER_PACKS[pid];
      const isSel = selectedStarterPackId === pid;
      return `
        <button
          type="button"
          class="v5-cassette-btn is-pixel ${isSel ? 'is-selected' : ''}"
          data-v5-action="pick-starter"
          data-battle-starter="${escapeHtml(pid)}"
          data-route="${escapeHtml(pack.archetype)}"
          aria-pressed="${isSel ? 'true' : 'false'}"
        >
          ${isSel ? '<span class="v5-cassette-selected-tag is-pixel">▶ 已装填</span>' : ''}
          ${renderPixelCassetteSvg(pack.archetype, isSel, skin)}
          <span class="v5-cassette-label-overlay" aria-hidden="true">
            <span class="v5-cassette-glyph">${renderRoutePixelGlyphSvg(pack.archetype)}</span>
            <span class="v5-cassette-text">
              <strong>${escapeHtml(CASSETTE_TITLE[pack.archetype])}</strong>
              <span>${escapeHtml(ARCH_ENG[pack.archetype])}</span>
            </span>
          </span>
        </button>
      `;
    })
    .join('');

  const dockCardsHtml = inspectedPack.addCards
    .map((cid, cIdx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const excerpt = getContiguousQuoteExcerpt(card.verbatim_quote, 14);
      return `
        <div class="v5-s1-dock-card v5-tcg-surface is-pixel v5-anim-deal" style="--stagger-i:${cIdx};" data-asset-slot="cardFrameVariant" data-route="${escapeHtml(card.archetype)}">
          ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity })}
          <div class="v5-tcg-inner">
            <div class="v5-s1-dc-top">
              <span class="battle-tag-badge is-compact is-pixel" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.archetype)}">${renderRoutePixelGlyphSvg(card.archetype)}<span>${escapeHtml(ARCH_BADGE_SHORT[card.archetype])}</span></span>
              ${renderPixelDmgCrestHtml(String(card.baseDmg), card.archetype, false)}
            </div>
            <div class="v5-s1-dc-art-box is-pixel">
              <img class="v5-pixel-svg v5-s1-dc-art" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
            </div>
            <div class="v5-s1-dc-name">${formatBalancedCardTitle(card.shortName)}</div>
            <div class="v5-s1-dc-quote">“${escapeHtml(excerpt)}”</div>
            <div class="v5-s1-dc-effect-box is-pixel">
              <div class="v5-s1-dc-effect-head">
                <span class="v5-s1-dc-role">✦ ${escapeHtml(card.roleLabel)}</span>
                <button
                  type="button"
                  class="v5-info-hit-btn"
                  data-v5-action="open-detail"
                  data-card-id="${escapeHtml(cid)}"
                  data-focus-key="s1-info-${escapeHtml(cid)}"
                  aria-label="查看${escapeHtml(card.shortName)}原话与效果详情"
                ><span class="v5-px-info-box">ⓘ</span></button>
              </div>
              <div class="v5-s1-dc-effect">${escapeHtml(card.effectShort)}</div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer v5-s1-screen is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s1" data-battle-start-draft="true">
      <div class="v5-s1-stage-top">
        ${renderS1StudioHeaderRoomSvg(skin)}
        <div class="v5-s1-actors-stage">
          ${renderJoiIdleSprite(skin, 'v5-s1-joi-wrap')}
        </div>
        ${renderS1StudioHeaderDeskSvg(skin)}
        <div class="v5-s1-desk-props">
          ${renderUnifiedMic('v5-s1-mic')}
          ${renderSingleZhouxin(zxPose, 'v5-s1-zhouxin')}
        </div>
        <header class="v5-topbar v5-float-topbar v5-s1-topbar">
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="go-home" aria-label="返回首页"><span class="v5-orb-inner">${renderBackArrowPixelIconSvg(skin)}</span></button>
          <div class="v5-live-pill is-pixel">
            <span class="v5-onair-dot" aria-hidden="true"></span>
            <strong>ON AIR</strong>
            <span class="v5-onair-sep" aria-hidden="true">|</span>
            <span>22:00</span>
          </div>
          <div class="v5-stage-pill v5-onair-pill is-pixel" data-v5-stage-pill>✦ 22:00 启程 · 第 1 层</div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="open-settings" data-focus-key="s1-settings" aria-label="演播间设置"><span class="v5-orb-inner">${renderMixerPixelIconSvg(skin)}</span></button>
        </header>
      </div>

      <div class="v5-s1-lower-desk is-${skin}">
        <div class="v5-s1-prompt-head">
          <span class="v5-section-title">✦ 选择今晚启程卡带</span>
          <span class="v5-rule-pill is-pixel">4 流派随机 3 选 1</span>
        </div>

        <div class="v5-cassette-rack">${cassettesHtml}</div>

        <div class="v5-s1-dock is-pixel is-${skin}" data-route="${escapeHtml(inspectedPack.archetype)}">
          ${renderPixelPanelFrameSvg(skin, 'dock')}
          <div class="v5-s1-dock-head">
            <strong class="v5-s1-dock-title">${escapeHtml(inspectedPack.name)}</strong>
            <span class="battle-tag-badge is-pixel" data-route="${escapeHtml(inspectedPack.archetype)}">${renderRoutePixelGlyphSvg(inspectedPack.archetype)}<span>${escapeHtml(ARCH_BADGE_SHORT[inspectedPack.archetype])}</span></span>
            <span class="v5-gold-pill is-pixel">${selectedStarterPackId ? '✓ 已装填 +2 卡' : '点上方卡带选定'}</span>
          </div>
          <div class="v5-s1-dock-desc">${escapeHtml(inspectedPack.mechanicHint)}</div>
          <div class="v5-s1-dock-cards">${dockCardsHtml}</div>
          <div class="v5-s1-dock-base-row">
            <span>＋ 附带 4 张初始底卡</span>
            <span class="v5-base-route-dots" aria-hidden="true">
              <span class="v5-dot-badge is-pixel is-barrage">${renderRoutePixelGlyphSvg('barrage')}</span>
              <span class="v5-dot-badge is-pixel is-echo">${renderRoutePixelGlyphSvg('echo')}</span>
              <span class="v5-dot-badge is-pixel is-amp">${renderRoutePixelGlyphSvg('amp')}</span>
              <span class="v5-dot-badge is-pixel is-guard">${renderRoutePixelGlyphSvg('guard')}</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          class="v5-s0-hero-btn is-pixel v5-s1-confirm-btn"
          data-v5-action="confirm-starter"
          ${selectedStarterPackId ? '' : 'disabled'}
        >
          ${renderPixelArcadeCtaSvg(skin)}
          <span class="v5-s0-play-ring" aria-hidden="true"><span class="v5-s0-play-tri">▶</span></span>
          <span class="v5-s0-hero-left">
            <strong>装入卡带 · 开启首播</strong>
            <span>INSERT PACK · STAGE 01</span>
          </span>
          <span class="v5-s0-hero-div" aria-hidden="true"></span>
          <span class="v5-s0-hero-right">
            <strong>进入备播</strong>
            <span>6-SLOT DECK</span>
          </span>
        </button>
        <div class="v5-bottom-hint">轻点卡带选定流派 · 轻点 ⓘ 查看故事卡原话出处</div>
      </div>
    </div>
  `;
}

export function renderS2LobbyScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  armorThreshold: number | null;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  isEntering: boolean;
}): string {
  const { skin, floor, bossId, maxHp, formation, upgrades, devices, isEntering } = params;
  const boss = BOSSES[bossId];
  const zxPose = skin === 'flowers' ? 'happy' : 'idle';
  const slot0Card = BATTLE_CARD_BY_ID[formation[0]];
  const iceReady = slot0Card.isIcebreak || Boolean(slot0Card.mechanics.onMain?.quietBonusDmg);

  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of formation) {
    const c = BATTLE_CARD_BY_ID[cid];
    if (c) counts[c.archetype] += 1;
  }
  const topArch = (['barrage', 'echo', 'amp', 'guard'] as const).slice().sort((a, b) => counts[b] - counts[a])[0];

  const thumbsHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const upg = upgrades[cid] || 0;
      const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
      return `
        <button
          type="button"
          class="v5-s2-tcg-card v5-tcg-surface is-pixel v5-anim-deal ${upg > 0 ? 'is-upgraded' : ''}"
          style="--stagger-i:${idx};"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(card.archetype)}"
          data-v5-lobby-slot="${idx}"
          data-battle-slot-index="${idx}"
          data-battle-card-id="${escapeHtml(cid)}"
          data-v5-focus-idx="${idx}"
          data-focus-key="s2-thumb-${idx}"
          aria-label="拖动调整或轻点进入工坊查看#${idx + 1}${escapeHtml(card.shortName)}：${escapeHtml(card.effectShort)}"
        >
          ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, upgraded: upg > 0 })}
          <div class="v5-tcg-inner">
            <div class="v5-s2-tcg-top">
              <span class="v5-slot-tag is-pixel">#${idx + 1}</span>
              <span class="v5-s2-route-pill is-pixel">${renderRoutePixelGlyphSvg(card.archetype)}<span>${escapeHtml(ARCH_BADGE_MICRO[card.archetype])}</span>${card.isIcebreak ? renderIcePixelPinSvg() : ''}</span>
              ${renderPixelDmgCrestHtml(`${upg > 0 ? '★' : ''}${effDmg}`, card.archetype, upg > 0)}
            </div>
            <div class="v5-s2-tcg-art is-pixel">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
            </div>
            <div class="v5-s2-tcg-name">${formatBalancedCardTitle(card.shortName)}</div>
            <div class="v5-s2-tcg-role">✦ ${escapeHtml(card.roleLabel)}</div>
            <div class="v5-s2-tcg-effect is-pixel" data-v5-card-effect>${escapeHtml(card.effectShort)}</div>
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer v5-s2-lobby-screen is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s2_lobby">
      <div class="v5-s2-stage-top">
        ${renderS1StudioHeaderRoomSvg(skin)}
        <div class="v5-s2-actors-stage">
          ${renderJoiIdleSprite(skin, 'v5-s2-joi-wrap')}
        </div>
        ${renderS1StudioHeaderDeskSvg(skin)}
        <div class="v5-s2-desk-props">
          ${renderUnifiedMic('v5-s2-mic')}
          ${renderSingleZhouxin(zxPose, 'v5-s2-zhouxin')}
        </div>
        <header class="v5-topbar v5-float-topbar">
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="go-home" aria-label="返回首页"><span class="v5-orb-inner">${renderBackArrowPixelIconSvg(skin)}</span></button>
          <div class="v5-live-pill is-pixel">
            <span class="v5-onair-dot" aria-hidden="true"></span>
            <strong>ON AIR</strong>
            <span class="v5-onair-sep" aria-hidden="true">|</span>
            <span>22:00</span>
          </div>
          <div class="v5-onair-pill is-pixel">✦ 22:00 直播间 · 第 ${floor} 层</div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="open-settings" data-focus-key="s2-settings" aria-label="演播间设置"><span class="v5-orb-inner">${renderMixerPixelIconSvg(skin)}</span></button>
        </header>
      </div>

      <div class="v5-s2-lower-desk is-${skin}">
        <button
          type="button"
          class="v5-s2-boss-bar is-pixel"
          data-v5-action="open-boss-intel"
          data-boss-id="${escapeHtml(bossId)}"
          data-floor="${floor}"
          data-focus-key="s2-boss-intel"
        >
          ${renderPixelPanelFrameSvg(skin, 'panel')}
          <img class="v5-pixel-svg v5-s2-boss-thumb is-pixel" data-asset-slot="bossBannerSlot" src="${escapeHtml(getBossSpriteUrl(bossId))}" alt="${escapeHtml(boss.name)}" decoding="async" draggable="false" />
          <span class="v5-s2-boss-copy">
            <strong>✴ 今晚现实挑战：${escapeHtml(boss.name)}</strong>
            <span>${maxHp} HP · 限 2 轮 · ${escapeHtml(boss.passiveTitle)}</span>
          </span>
          <span class="v5-s2-boss-btn-tag is-pixel">查机制 ⓘ</span>
        </button>

        <div class="v5-s2-tray is-pixel is-${skin}">
          ${renderPixelPanelFrameSvg(skin, 'dock')}
          <div class="v5-s2-tray-head">
            <span class="v5-section-title">✦ 今晚 6 槽阵型</span>
            <span class="v5-ready-pill is-pixel ${iceReady ? 'is-ok' : 'is-warn'}">${iceReady ? '✓ 首槽破冰就绪' : '! 建议首槽破冰'}</span>
            <button
              type="button"
              class="v5-edit-pill-btn"
              data-v5-action="enter-workshop"
              data-focus-key="s2-enter-workshop"
            ><span class="v5-edit-pill-inner is-pixel">✎ 排阵工坊 ▸</span></button>
          </div>

          <div class="v5-grid-3x2-s2">${thumbsHtml}</div>

          <div class="v5-s2-summary-row">
            <span class="battle-tag-badge is-pixel" data-route="${escapeHtml(topArch)}">${renderRoutePixelGlyphSvg(topArch)}<span>${escapeHtml(ARCH_BADGE_SHORT[topArch].replace('流', ''))}×${counts[topArch]}</span></span>
            <span class="v5-s2-other-counts">${(['barrage', 'echo', 'amp', 'guard'] as const)
              .filter((a) => a !== topArch)
              .map((a) => `${ARCHETYPE_META[a].shortLabel.slice(0, 1)}×${counts[a]}`)
              .join(' · ')}</span>
            <div class="v5-s2-dev-slots ${devices.length > 0 ? 'has-devices' : ''}">
              ${[0, 1]
                .map((i) => {
                  const did = devices[i];
                  if (did) {
                    return `<button type="button" class="v5-s2-dev-chip is-pixel is-filled is-btn" data-v5-action="open-device-detail" data-device-id="${escapeHtml(did)}" data-focus-key="s2-dev-${i}" aria-label="查看外设 ${escapeHtml(DEVICE_SHORT_NAME[did])} 效果">${renderDeviceSprite(did, 'v5-s2-dev-svg')}<span class="v5-s2-dev-copy"><strong>${escapeHtml(DEVICE_SHORT_NAME[did])} ⓘ</strong><small>${renderDeviceEffectSummary(did)}</small></span></button>`;
                  }
                  return `<span class="v5-s2-dev-chip is-pixel is-empty">外设${i + 1} 空</span>`;
                })
                .join('')}
            </div>
          </div>
        </div>

        <button type="button" class="v5-s0-hero-btn is-pixel" data-v5-action="start-battle">
          ${renderPixelArcadeCtaSvg(skin)}
          <span class="v5-s0-play-ring" aria-hidden="true"><span class="v5-s0-play-tri">▶</span></span>
          <span class="v5-s0-hero-left">
            <strong>带上能量 · 迎战现实</strong>
            <span>START BROADCAST · 2 ROUNDS</span>
          </span>
          <span class="v5-s0-hero-div" aria-hidden="true"></span>
          <span class="v5-s0-hero-right">
            <strong>自动战斗</strong>
            <span>AUTO BATTLE</span>
          </span>
        </button>
        <div class="v5-bottom-hint">直接拖动卡面调整出战顺序 · 轻点卡片进入工坊详查</div>
      </div>
    </div>
  `;
}

export function renderS2WorkshopScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices?: readonly DeviceId[];
  keyboardGrabSlot: number | null;
  focusIdx: number;
  dirty: boolean;
  isEntering: boolean;
}): string {
  const { skin, floor, bossId, formation, upgrades, keyboardGrabSlot, focusIdx, dirty, isEntering } = params;
  const devices = params.devices || [];
  const safeIdx = Math.max(0, Math.min(5, focusIdx));
  const heroCid = formation[safeIdx];
  const heroCard = BATTLE_CARD_BY_ID[heroCid];
  const heroMeta = ARCHETYPE_META[heroCard.archetype];
  const heroUpg = upgrades[heroCid] || 0;
  const heroDmg = heroCard.baseDmg + heroUpg * UPGRADE_DELTA;
  const heroExcerpt = getContiguousQuoteExcerpt(heroCard.verbatim_quote, 20);

  const prevIdx = (safeIdx + 5) % 6;
  const nextIdx = (safeIdx + 1) % 6;
  const prevCard = BATTLE_CARD_BY_ID[formation[prevIdx]];
  const nextCard = BATTLE_CARD_BY_ID[formation[nextIdx]];

  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of formation) {
    const c = BATTLE_CARD_BY_ID[cid];
    if (c) counts[c.archetype] += 1;
  }
  const causal = getWorkshopCausalSummary(formation, safeIdx, bossId);

  const seqChipsHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const upg = upgrades[cid] || 0;
      const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
      const isFocused = idx === safeIdx;
      const isGrabbed = keyboardGrabSlot === idx;
      return `
        <button
          type="button"
          class="v5-ws-chip v5-tcg-surface is-pixel ${isFocused ? 'is-focused' : ''} ${isGrabbed ? 'is-grabbed' : ''} ${upg > 0 ? 'is-upgraded' : ''}"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(card.archetype)}"
          data-v5-workshop-slot="${idx}"
          data-battle-slot-index="${idx}"
          data-battle-card-id="${escapeHtml(cid)}"
          data-focus-key="s2b-slot-${idx}"
          aria-pressed="${isGrabbed ? 'true' : 'false'}"
        >
          ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, upgraded: upg > 0, active: isFocused || isGrabbed })}
          <div class="v5-tcg-inner">
            <div class="v5-ws-chip-top">
              <span class="v5-ws-chip-num">#${idx + 1}</span>
              <span class="v5-ws-chip-dmg">${upg > 0 ? '★' : ''}${effDmg}</span>
            </div>
            <div class="v5-ws-chip-art is-pixel">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
              ${card.isIcebreak ? `<span class="v5-ice-badge is-pixel">${renderIcePixelPinSvg()}</span>` : ''}
            </div>
            <div class="v5-ws-chip-name">${formatBalancedCardTitle(card.shortName)}</div>
            <div class="v5-ws-chip-role">${escapeHtml(isGrabbed ? '方向键换位' : getCardCompactActionLabel(card))}</div>
            <div class="v5-ws-chip-dots" aria-hidden="true">▪▪▪</div>
          </div>
        </button>
      `;
    })
    .join('');

  const focusDotsHtml = formation
    .map(
      (_, idx) =>
        `<span class="v5-ws-focus-dot is-pixel ${idx === safeIdx ? 'is-active' : ''}" aria-hidden="true"></span>`
    )
    .join('');

  return `
    <div class="v5-screen-layer v5-s2-workshop-screen is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s2_workshop">
      <header class="v5-topbar v5-ws-topbar">
        <button type="button" class="v5-pill-btn v5-px-top-btn" data-v5-action="exit-workshop"><span class="v5-pill-btn-inner is-pixel">${renderBackArrowPixelIconSvg(skin)}<span>返回</span></span></button>
        <div class="v5-ws-title-block">
          <div class="v5-ws-title">✦ 专属排阵工坊</div>
          <div class="v5-ws-sub v5-onair-pill is-pixel">ON AIR 22:00 · 备战第 ${floor} 层</div>
        </div>
        <button
          type="button"
          class="v5-pill-btn v5-px-top-btn is-intel"
          data-v5-action="open-boss-intel"
          data-boss-id="${escapeHtml(bossId)}"
          data-floor="${floor}"
          data-focus-key="s2b-boss-intel"
        ><span class="v5-pill-btn-inner is-pixel">✴ 查首领 ⓘ</span></button>
      </header>

      <div class="v5-ws-carousel" data-v5-ws-carousel="true">
        <div class="v5-ws-carousel-stage" data-v5-ws-swipe-stage="true">
          <button type="button" class="v5-ws-peek is-pixel is-left v5-tcg-surface" data-v5-action="workshop-focus-prev" data-route="${escapeHtml(prevCard.archetype)}" aria-label="查看上一张 ${escapeHtml(prevCard.shortName)}">
            ${renderPixelTcgCardFrameSvg(prevCard.archetype, { rarity: prevCard.rarity })}
            <div class="v5-tcg-inner">
              <div class="v5-ws-peek-art is-pixel"><img class="v5-pixel-svg" src="${escapeHtml(getCardArtUrl(prevCard.id))}" alt="" decoding="async" draggable="false" /></div>
              <div class="v5-ws-peek-name">${formatBalancedCardTitle(prevCard.shortName)}</div>
            </div>
          </button>

          <div class="v5-luxury-hero-card v5-tcg-surface is-pixel ${heroUpg > 0 ? 'is-upgraded' : ''}" data-asset-slot="cardFrameVariant" data-route="${escapeHtml(heroCard.archetype)}">
            ${renderPixelMasterTcgFrameSvg(heroCard.archetype, { rarity: heroCard.rarity, upgraded: heroUpg > 0 })}
            <div class="v5-tcg-inner v5-lux-inner">
              <div class="v5-lux-top">
                <span class="v5-lux-slot is-pixel">#${safeIdx + 1}</span>
                <span class="battle-tag-badge is-pixel" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(heroCard.archetype)}">${renderRoutePixelGlyphSvg(heroCard.archetype)}<span>${escapeHtml(heroMeta.shortLabel)}流${heroCard.isIcebreak ? ' · 破冰' : ''}</span></span>
                ${renderPixelDmgCrestHtml(`${heroUpg > 0 ? '★' : ''}${heroDmg}`, heroCard.archetype, heroUpg > 0)}
              </div>
              <div class="v5-lux-art-win is-pixel">
                <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(heroCard.id)}" src="${escapeHtml(getCardArtUrl(heroCard.id))}" alt="${escapeHtml(heroCard.fullTitle)}" decoding="async" draggable="false" />
              </div>
              <div class="v5-lux-title">${escapeHtml(heroCard.fullTitle)}</div>
              <div class="v5-lux-divider" aria-hidden="true"><span class="v5-filigree-line is-left"></span><span class="v5-filigree-star">✦</span><span class="v5-filigree-line is-right"></span></div>
              <div class="v5-lux-quote is-pixel">“${escapeHtml(heroExcerpt)}”</div>
              <div class="v5-lux-effect-box is-pixel">
                <div class="v5-lux-effect-head">✦ ${escapeHtml(heroCard.roleLabel)}</div>
                <div class="v5-lux-effect-body">${escapeHtml(heroCard.effectShort)}</div>
              </div>
              <div class="v5-lux-foot">
                <span>${escapeHtml(heroCard.episode_date.slice(0, 7))} · ${escapeHtml(heroCard.shortName)}</span>
                <button
                  type="button"
                  class="v5-pill-btn is-micro"
                  data-v5-action="open-detail"
                  data-card-id="${escapeHtml(heroCard.id)}"
                  data-focus-key="s2b-hero-detail"
                ><span class="v5-pill-btn-inner is-pixel">原话溯源 ⓘ</span></button>
              </div>
            </div>
          </div>

          <button type="button" class="v5-ws-peek is-pixel is-right v5-tcg-surface" data-v5-action="workshop-focus-next" data-route="${escapeHtml(nextCard.archetype)}" aria-label="查看下一张 ${escapeHtml(nextCard.shortName)}">
            ${renderPixelTcgCardFrameSvg(nextCard.archetype, { rarity: nextCard.rarity })}
            <div class="v5-tcg-inner">
              <div class="v5-ws-peek-art is-pixel"><img class="v5-pixel-svg" src="${escapeHtml(getCardArtUrl(nextCard.id))}" alt="" decoding="async" draggable="false" /></div>
              <div class="v5-ws-peek-name">${formatBalancedCardTitle(nextCard.shortName)}</div>
            </div>
          </button>
        </div>

        <button type="button" class="v5-orb-btn is-pixel v5-ws-arrow is-left" data-v5-action="workshop-focus-prev" aria-label="查看上一槽"><span class="v5-orb-inner">${renderBackArrowPixelIconSvg(skin)}</span></button>
        <button type="button" class="v5-orb-btn is-pixel v5-ws-arrow is-right" data-v5-action="workshop-focus-next" aria-label="查看下一槽"><span class="v5-orb-inner">${renderForwardArrowPixelIconSvg(skin)}</span></button>
      </div>
      <div class="v5-ws-focus-dots" aria-label="切换浏览槽位">${focusDotsHtml}</div>

      <div class="v5-ws-causal-bar is-pixel ${causal.isPositive ? 'is-ok' : 'is-warn'}">
        <div class="v5-ws-causal-head">${escapeHtml(causal.headline)}</div>
        <div class="v5-ws-causal-sub">${escapeHtml(causal.detail)}</div>
      </div>

      <div class="v5-ws-console is-pixel">
        <div class="v5-ws-console-head">
          <strong>触发顺序轨 (#1 → #6)</strong>
          <span>按住卡筹左右拖动换位</span>
        </div>
        <div class="v5-ws-rail">${seqChipsHtml}</div>
        <div class="v5-ws-step-controls">
          <button type="button" class="v5-ws-step-btn is-pixel" data-v5-action="workshop-move-left" ${safeIdx <= 0 ? 'disabled' : ''}>◀ 前移 1 位</button>
          <div class="v5-ws-focus-readout is-pixel">
            <strong>当前聚焦：#${safeIdx + 1}</strong>
            <span>${escapeHtml(heroCard.fullTitle)}</span>
          </div>
          <button type="button" class="v5-ws-step-btn is-pixel" data-v5-action="workshop-move-right" ${safeIdx >= 5 ? 'disabled' : ''}>后移 1 位 ▶</button>
        </div>
        <div class="v5-ws-comp-row">
          <span>阵型构成：弹幕×${counts.barrage} · 回响×${counts.echo} · 蓄力×${counts.amp} · 盾反×${counts.guard}</span>
          <span class="v5-ws-dirty-flag">${dirty ? '已改动 · 待保存' : '已同步阵型'}</span>
        </div>
        ${
          devices.length > 0
            ? `
              <div class="v5-ws-dev-strip is-pixel">
                ${devices
                  .map(
                    (did, idx) =>
                      `<button type="button" class="v5-ws-dev-pill is-pixel" data-v5-action="open-device-detail" data-device-id="${escapeHtml(did)}" data-focus-key="s2b-dev-${idx}">${renderDeviceSprite(did, 'v5-ws-dev-svg')}<span><strong>${escapeHtml(DEVICE_SHORT_NAME[did])} ⓘ</strong><em>${renderDeviceEffectSummary(did)}</em></span></button>`
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <div class="v5-ws-bottom-dock">
        <button type="button" class="v5-ws-reset-btn is-pixel" data-v5-action="workshop-reset-order">↺ 还原</button>
        <button type="button" class="v5-px-single-cta-btn is-compact" data-v5-action="exit-workshop">
          ${renderPixelArcadeSingleCtaSvg(skin)}
          <span class="v5-cta-copy-center">
            <strong>保存排阵 · 返回备播</strong>
            <span>SAVE DECK ORDER</span>
          </span>
        </button>
      </div>
      <div class="v5-bottom-hint">拖动卡筹调整出手顺序 · 轻点卡牌查看原话出处</div>
    </div>
  `;
}

export function renderS3BattleScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  armorThreshold: number | null;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  speed: 1 | 2;
  paused: boolean;
  isEntering: boolean;
}): string {
  const {
    skin,
    floor,
    bossId,
    maxHp,
    armorThreshold,
    formation,
    upgrades,
    devices,
    speed,
    paused,
    isEntering,
  } = params;
  const boss = BOSSES[bossId];
  const bossMeta = BOSS_STAGE_META[bossId];
  const clockChip = bossMeta.clock;
  const armorPct = armorThreshold !== null ? Math.round((armorThreshold / maxHp) * 100) : null;

  const firstCard = BATTLE_CARD_BY_ID[formation[0]];
  const firstExcerpt = getContiguousQuoteExcerpt(firstCard.verbatim_quote, 22);

  const dotsHtml = formation
    .map((_, idx) => `<span class="v5-s3-dot is-pixel ${idx === 0 ? 'is-current' : ''}" data-s3-dot="${idx}"></span>`)
    .join('');

  const railHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const upg = upgrades[cid] || 0;
      const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
      return `
        <div
          class="v5-s3-slot is-pixel v5-tcg-surface ${upg > 0 ? 'is-upgraded' : ''}"
          data-s3-slot="${idx}"
          data-route="${escapeHtml(card.archetype)}"
        >
          ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, upgraded: upg > 0 })}
          <div class="v5-tcg-inner">
            <div class="v5-s3-slot-top">
              <span class="v5-s3-slot-num">#${idx + 1}</span>
              <span class="v5-s3-slot-dmg">${upg > 0 ? '★' : ''}${effDmg}</span>
            </div>
            <div class="v5-s3-slot-art-wrap">
              <img class="v5-pixel-svg v5-s3-slot-art" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
              ${card.isIcebreak ? `<span class="v5-ice-badge is-pixel">${renderIcePixelPinSvg()}</span>` : ''}
            </div>
            <div class="v5-s3-slot-name">${formatBalancedCardTitle(card.shortName)}</div>
            <div class="v5-s3-slot-role">${escapeHtml(getCardCompactActionLabel(card))}</div>
            <div class="v5-s3-slot-state" data-s3-slot-state="${idx}">•••</div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer v5-s3-screen is-pixel is-${escapeHtml(skin)} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s3">
      <div class="v5-s3-arena" data-v5-boss-arena="${escapeHtml(bossId)}">
        <div class="v5-s3-world">
          ${renderS3PixelRealityArenaSvg(bossId)}

          <img
            class="v5-pixel-svg v5-s3-boss-sprite"
            data-asset-slot="bossBannerSlot"
            data-s3-boss-img
            data-boss-pose="idle"
            src="${escapeHtml(getBossSpriteUrl(bossId))}"
            alt="${escapeHtml(boss.name)}"
            decoding="async"
            draggable="false"
          />

          <div class="v5-s3-dm-strip" aria-live="off">
            <div class="v5-s3-dm-pill is-pixel is-a" data-s3-dm="0" data-active="false"></div>
            <div class="v5-s3-dm-pill is-pixel is-b" data-s3-dm="1" data-active="false"></div>
            <div class="v5-s3-dm-pill is-pixel is-c" data-s3-dm="2" data-active="false"></div>
          </div>

          <div
            class="v5-s3-zx-stack"
            data-v5-character="zhouxin"
            data-v5-zhouxin-pose="battle_idle"
            data-s3-zx-img
            data-asset-slot="avatarSlot"
            role="img"
            aria-label="轴芯"
          >
            <img class="v5-pixel-svg v5-s3-zx-frame is-idle" src="${escapeHtml(getZhouxinUrl('battle_idle'))}" alt="轴芯" decoding="async" draggable="false" />
            <img class="v5-pixel-svg v5-s3-zx-frame is-cast" src="${escapeHtml(getZhouxinUrl('battle_cast'))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            <img class="v5-pixel-svg v5-s3-zx-frame is-guard" src="${escapeHtml(getZhouxinUrl('battle_guard'))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
          </div>

          <div class="v5-s3-vfx-layer" data-s3-vfx-layer data-v5-vfx="" data-v5-card-vfx="" aria-hidden="true"></div>
        </div>

        <header class="v5-topbar v5-s3-topbar is-pixel">
          <div class="v5-s3-clock-pill is-pixel">
            <span class="v5-clock-dot is-pixel ${bossMeta.dotClass}" aria-hidden="true"></span>
            <span>${clockChip}</span>
          </div>
          <div class="v5-onair-pill v5-s3-round-pill is-pixel" data-s3-round-pill>第 ${floor} 层 · 第 1 / 2 轮</div>
          <button
            type="button"
            class="v5-px-pill-btn is-s3-intel"
            data-v5-action="open-boss-intel"
            data-boss-id="${escapeHtml(bossId)}"
            data-floor="${floor}"
            data-focus-key="s3-boss-intel"
          ><span>首领 ⓘ</span></button>
          <button
            type="button"
            class="v5-px-icon-btn v5-s3-top-pause ${paused ? 'is-active' : ''}"
            data-v5-action="toggle-pause"
            data-s3-pause-btn
            data-paused="${paused ? 'true' : 'false'}"
            aria-pressed="${paused ? 'true' : 'false'}"
            aria-label="${paused ? '继续演出' : '暂停演出'}"
          >
            <span class="v5-s3-ico-pause">${renderPausePixelIconSvg(skin)}</span>
            <span class="v5-s3-ico-play">${renderPlayPixelIconSvg(skin)}</span>
          </button>
        </header>

        <div class="v5-s3-boss-hud is-pixel">
          <div class="v5-s3-boss-head">
            <span class="v5-s3-boss-name">✦ ${escapeHtml(boss.name)}</span>
            <span class="v5-s3-hp-text" data-s3-hp-text>${maxHp}/${maxHp}</span>
          </div>
          <div class="v5-s3-hp-track is-pixel">
            <div class="v5-s3-hp-trail" data-s3-hp-trail style="transform:scaleX(1);"></div>
            <div class="v5-s3-hp-fill" data-s3-hp-fill style="transform:scaleX(1);"></div>
            <div class="v5-s3-hp-grid" aria-hidden="true"></div>
            ${armorPct !== null ? `<div class="v5-s3-armor-tick" style="left:${armorPct}%;" aria-hidden="true"></div>` : ''}
          </div>
          <div class="v5-s3-warn-line" data-s3-boss-warn data-s3-armor-tag data-active="true">
            ${armorThreshold !== null ? `◆ 护甲线 >${armorThreshold} · ${bossMeta.warnBanner}` : `✦ ${bossMeta.warnBanner}`}
          </div>
        </div>

        <div class="v5-s3-telemetry is-pixel">
          <div class="v5-s3-tel-head">
            <span>轴芯 · 心理能量</span>
            <strong data-s3-mood>安静</strong>
          </div>
          <div class="v5-s3-mood-leds is-pixel" data-s3-mood-leds data-mood="quiet" aria-hidden="true">
            <span class="is-l1"></span><span class="is-l2"></span><span class="is-l3"></span>
          </div>
          <div class="v5-s3-tel-combo">
            <span>心理连击倍率</span>
            <strong data-s3-combo>×1.00</strong>
          </div>
          <div class="v5-s3-tel-pills">
            <span class="v5-s3-stat-pill is-pixel is-barrage">${renderRoutePixelGlyphSvg('barrage')}<span>弹幕×<strong data-s3-barrage>0</strong></span></span>
            <span class="v5-s3-stat-pill is-pixel is-guard">${renderRoutePixelGlyphSvg('guard')}<span>盾×<strong data-s3-shields>0</strong></span></span>
            <span class="v5-s3-stat-pill is-pixel is-amp">${renderRoutePixelGlyphSvg('amp')}<span>蓄力+<strong data-s3-carry>0</strong></span></span>
            <span class="v5-s3-stat-pill is-pixel is-echo" hidden><strong data-s3-echo>0</strong></span>
          </div>
        </div>

        <!-- Conditional Diagonal 22:00 Flashback Cut-in Ribbon (0-3 per battle, no pity) -->
        <div
          class="v5-s3-flashback-overlay is-pixel is-${escapeHtml(skin)}"
          data-v5-flashback-overlay="true"
          data-v5-flashback-active="false"
          aria-hidden="true"
        >
          <div class="v5-s3-fb-slant is-pixel">
            <div class="v5-s3-fb-actors is-pixel">
              <img
                class="v5-pixel-svg v5-s3-fb-joi"
                data-s3-fb-joi
                src="${escapeHtml(getJoiSpriteUrl(skin, 'bust_happy'))}"
                alt="轴伊"
                decoding="async"
                draggable="false"
              />
              ${renderUnifiedMic('v5-s3-fb-mic')}
            </div>
            <div class="v5-s3-fb-copy">
              <div class="v5-s3-fb-head">
                <span class="v5-s3-fb-kicker is-pixel">✦ 22:00 直播回忆闪回</span>
                <span class="v5-s3-fb-badge" data-s3-fb-badge>高罕 ★</span>
                <span class="v5-s3-fb-title" data-s3-fb-title></span>
              </div>
              <div class="v5-s3-fb-quote" data-s3-fb-quote></div>
              <div class="v5-s3-fb-dms">
                <div class="v5-s3-fb-dm" data-s3-fb-dm-0></div>
                <div class="v5-s3-fb-dm" data-s3-fb-dm-1></div>
                <div class="v5-s3-fb-dm" data-s3-fb-dm-2></div>
              </div>
            </div>
            <div class="v5-s3-fb-progress" aria-hidden="true">
              <div class="v5-s3-fb-progress-fill" data-s3-fb-bar></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Active Memory Story Caption Bar -->
      <div class="v5-s3-caption-bar is-pixel">
        <div class="v5-s3-cap-top">
          <span class="v5-s3-cap-title" data-s3-cap-title>▸ #1 ${escapeHtml(firstCard.shortName)}</span>
          <span class="v5-s3-cap-badge" data-s3-cap-badge>准备发动</span>
        </div>
        <div class="v5-s3-cap-bot">
          <span class="v5-s3-cap-quote" data-s3-cap-quote>“${escapeHtml(firstExcerpt)}”</span>
          <span class="v5-s3-cap-effect" data-s3-cap-effect>${escapeHtml(firstCard.effectShort)}</span>
        </div>
      </div>

      <!-- Lower Live 6-Slot Energy Rail -->
      <div class="v5-s3-rail-console is-pixel">
        <div class="v5-s3-rail-head">
          <strong>✦ 直播回忆能量轨 (#1 → #6)</strong>
          <div class="v5-s3-rail-meta">
            <span class="v5-s3-total-dmg">累计输出 <strong data-s3-total-dmg>0</strong></span>
            <div class="v5-s3-dots">${dotsHtml}</div>
          </div>
        </div>
        <div class="v5-s3-rail" aria-label="6槽回忆自动演出队列">${railHtml}</div>
        <div class="v5-s3-rail-foot">
          <div class="v5-s3-dev-row ${devices.length > 0 ? 'has-devices' : ''}">
            ${[0, 1]
              .map((i) => {
                const did = devices[i];
                if (did) {
                  return `<button type="button" class="v5-s3-dev-pill is-pixel is-filled is-btn" data-v5-action="open-device-detail" data-device-id="${escapeHtml(did)}" data-focus-key="s3-dev-${i}">${renderDeviceSprite(did, 'v5-s3-dev-svg')}<span class="v5-s3-dev-copy"><strong>${escapeHtml(DEVICE_SHORT_NAME[did])} ⓘ</strong><small>${renderDeviceEffectSummary(did)}</small></span></button>`;
                }
                return `<span class="v5-s3-dev-pill is-pixel is-empty">外设 ${i + 1} · 空</span>`;
              })
              .join('')}
          </div>
        </div>
      </div>

      <!-- Bottom 4-Button Pure Auto-Battle Playback Dock -->
      <div class="v5-s3-playback-dock is-pixel">
        <div class="v5-s3-speed-group is-pixel">
          <button
            type="button"
            class="v5-s3-speed-btn is-pixel ${speed === 1 ? 'is-active' : ''}"
            data-v5-action="set-speed"
            data-battle-speed="1"
            aria-pressed="${speed === 1 ? 'true' : 'false'}"
          ><span class="v5-s3-btn-inner is-pixel">1×</span></button>
          <button
            type="button"
            class="v5-s3-speed-btn is-pixel ${speed === 2 ? 'is-active' : ''}"
            data-v5-action="set-speed"
            data-battle-speed="2"
            aria-pressed="${speed === 2 ? 'true' : 'false'}"
          ><span class="v5-s3-btn-inner is-pixel">2× 速</span></button>
        </div>
        <button
          type="button"
          class="v5-s3-ctrl-btn is-pixel"
          data-v5-action="toggle-pause"
          data-s3-dock-pause
          data-paused="${paused ? 'true' : 'false'}"
        ><span class="v5-s3-btn-inner is-pixel"><span class="v5-s3-ico-pause">${renderPausePixelIconSvg(skin)}</span><span class="v5-s3-ico-play">${renderPlayPixelIconSvg(skin)}</span><span data-s3-dock-pause-label>${paused ? '继续' : '暂停'}</span></span></button>
        <button
          type="button"
          class="v5-s3-ctrl-btn is-pixel"
          data-v5-action="fast-forward"
        ><span class="v5-s3-btn-inner is-pixel">${renderFastForwardPixelIconSvg(skin)}<span>快进</span></span></button>
      </div>
      <div class="v5-bottom-hint">自动迎战现实 · 高光时刻将浮现 22:00 直播间回忆</div>

      <!-- Full S3 Victory Celebration & ON AIR 22:00 Notification Overlay -->
      <div class="v5-s3-victory-toast is-pixel" data-v5-victory-toast="false" aria-hidden="true">
        <div class="v5-s3-victory-modal is-pixel is-${escapeHtml(skin)}">
          <div class="v5-vic-badge is-pixel">✦ 现实挑战克服 · 满电收工 ✦</div>
          <div class="v5-vic-title">成功驱散《${escapeHtml(boss.name)}》</div>
          <div class="v5-s3-victory-sub" data-s3-victory-sub>带着昨晚直播间的回忆能量，今天也顺利撑过来了！</div>

          <div class="v5-vic-phone-stage is-pixel">
            <img class="v5-pixel-svg v5-vic-zx-cheer" src="${escapeHtml(getZhouxinUrl('call'))}" alt="轴芯欢呼" decoding="async" draggable="false" />
            <div class="v5-vic-phone-card is-pixel">
              <div class="v5-vic-phone-onair is-pixel"><span class="v5-onair-dot is-pixel" aria-hidden="true"></span>ON AIR · 22:00</div>
              <strong>轴伊开播啦！</strong>
              <span>结束疲惫的现实一天</span>
              <span>回演播间充能领新回忆 ♪</span>
            </div>
          </div>

          <div class="v5-vic-stats3">
            <div class="v5-vic-stat is-pixel is-cyan">
              <span>总能量输出</span>
              <strong data-s3-vic-dmg>0</strong>
            </div>
            <div class="v5-vic-stat is-pixel is-gold">
              <span>峰值心理倍率</span>
              <strong data-s3-vic-combo>×1.00</strong>
            </div>
            <div class="v5-vic-stat is-pixel is-green">
              <span>克服节奏</span>
              <strong data-s3-vic-pace>第 2 轮破局</strong>
            </div>
          </div>

          <div class="v5-vic-mvp-box is-pixel" data-s3-vic-mvp>
            <div class="v5-vic-mvp-head">
              <span>✦ 本场高光回忆卡</span>
              <span class="v5-gold-pill is-pixel" data-s3-vic-mvp-dmg>单槽爆发</span>
            </div>
            <div class="v5-vic-mvp-row">
              <img class="v5-pixel-svg v5-vic-mvp-art is-pixel" data-s3-vic-mvp-img src="${escapeHtml(getCardArtUrl(firstCard.id))}" alt="" decoding="async" draggable="false" />
              <div class="v5-vic-mvp-copy">
                <strong data-s3-vic-mvp-name>${escapeHtml(firstCard.fullTitle)}</strong>
                <span data-s3-vic-mvp-quote>“${escapeHtml(firstExcerpt)}”</span>
              </div>
            </div>
          </div>

          <button type="button" class="v5-px-cta-btn v5-px-single-cta-btn is-victory" data-v5-action="enter-victory-summary">
            ${renderPixelArcadeSingleCtaSvg(skin)}
            <span class="v5-px-single-cta-copy">
              <strong>22:00 回到直播间 · 领取新回忆</strong>
              <span>RETURN TO 22:00 STREAM</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function renderS4SupplyScreen(params: {
  skin: CardSkin;
  clearedFloor: number;
  clearedBossId?: BossId;
  nextBoss: { bossId: BossId; maxHp: number; armorThreshold: number | null };
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  cardOffers: readonly BattleCardId[];
  deviceOffers: readonly DeviceId[];
  draftMode: 'swap' | 'upgrade';
  draftOfferCardId: BattleCardId | null;
  draftReplaceSlotIdx: number | null;
  draftUpgradeSlotIdx: number | null;
  draftDeviceChoice: null | { type: 'keep' } | { type: 'equip'; deviceId: DeviceId; replaceSlot?: 0 | 1 };
  isEntering: boolean;
}): string {
  const {
    skin,
    clearedFloor,
    clearedBossId,
    nextBoss,
    formation,
    upgrades,
    devices,
    cardOffers,
    deviceOffers,
    draftMode,
    draftOfferCardId,
    draftReplaceSlotIdx,
    draftUpgradeSlotIdx,
    draftDeviceChoice,
    isEntering,
  } = params;

  const nextFloor = clearedFloor + 1;
  const fullDevices = devices.length >= 2;
  const resolvedClearedBossId: BossId =
    clearedBossId ?? (clearedFloor % 3 === 1 ? 'boss_1' : clearedFloor % 3 === 2 ? 'boss_2' : 'boss_3');
  const clearedBossName = BOSSES[resolvedClearedBossId].name;
  const nextBossMeta = BOSSES[nextBoss.bossId];

  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of formation) counts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  const topArch = (['barrage', 'echo', 'amp', 'guard'] as const).slice().sort((a, b) => counts[b] - counts[a])[0];

  let mainStageHtml = '';
  if (draftMode === 'swap') {
    const offersHtml = cardOffers
      .map((cid, idx) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const isSel = draftOfferCardId === cid;
        const excerpt = getContiguousQuoteExcerpt(card.verbatim_quote, 12);
        const topBadge =
          idx === 0
            ? `★ 流派契合`
            : card.archetype === 'guard' && nextBoss.bossId === 'boss_2'
              ? `✦ 克制睡神`
              : card.rarity === 'high'
                ? `★ 珍藏高光`
                : `✦ 来信推荐`;
        return `
          <div
            class="v5-s4-offer-card v5-tcg-surface is-pixel ${isSel ? 'is-selected' : ''} ${card.rarity === 'high' ? 'is-high-rarity' : ''}"
            data-asset-slot="cardFrameVariant"
            data-route="${escapeHtml(card.archetype)}"
          >
            ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, active: isSel })}
            ${renderPixelAskboxEnvelopeHeaderSvg(card.archetype, idx === 0)}
            <span class="v5-s4-offer-pill is-pixel ${idx === 0 ? 'is-gold' : 'is-cyan'}">${topBadge}</span>
            <button
              type="button"
              class="v5-s4-info-icon-btn is-pixel"
              data-v5-action="open-detail"
              data-card-id="${escapeHtml(cid)}"
              data-allow-swap-select="true"
              data-focus-key="s4-info-${escapeHtml(cid)}"
              aria-label="查看${escapeHtml(card.shortName)}详情"
            ><span class="v5-px-info-badge">${renderInfoPixelPinSvg(skin)}</span></button>
            <button
              type="button"
              class="v5-s4-offer-btn v5-tcg-inner is-pixel"
              data-v5-draft-offer="${escapeHtml(cid)}"
              data-battle-offer-card="${escapeHtml(cid)}"
              data-focus-key="s4-offer-${escapeHtml(cid)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              <div class="v5-s4-offer-head">
                <span class="v5-s4-offer-route is-pixel">${renderRoutePixelGlyphSvg(card.archetype)}<span>${escapeHtml(ARCH_BADGE_MICRO[card.archetype])}</span></span>
                ${renderPixelDmgCrestHtml(String(card.baseDmg), card.archetype, false)}
              </div>
              <div class="v5-s4-offer-art is-pixel">
                <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
              </div>
              <div class="v5-s4-offer-name">${formatBalancedCardTitle(card.shortName)}</div>
              <div class="v5-s4-offer-quote">“${escapeHtml(excerpt)}”</div>
              <div class="v5-s4-offer-effect is-pixel">${escapeHtml(card.effectShort)}</div>
              <div class="v5-s4-offer-drag is-pixel">${isSel ? '◆ 已预选 · 点下方槽' : '▸ 拖入下方替换'}</div>
            </button>
          </div>
        `;
      })
      .join('');

    const hasPending = draftOfferCardId !== null || draftReplaceSlotIdx !== null;
    const handHtml = formation
      .map((cid, idx) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const upg = upgrades[cid] || 0;
        const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
        const isTarget = draftReplaceSlotIdx === idx;
        return `
          <button
            type="button"
            class="v5-s4-hand-btn v5-tcg-surface is-pixel ${isTarget ? 'is-selected' : ''} ${upg > 0 ? 'is-upgraded' : ''}"
            data-route="${escapeHtml(card.archetype)}"
            data-v5-draft-slot="${idx}"
            data-battle-draft-slot="${idx}"
            data-battle-slot-index="${idx}"
            data-battle-card-id="${escapeHtml(cid)}"
            aria-pressed="${isTarget ? 'true' : 'false'}"
          >
            ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, upgraded: upg > 0, active: isTarget })}
            ${isTarget ? `<span class="v5-s4-swap-badge is-pixel">换入#${idx + 1}</span>` : ''}
            <div class="v5-tcg-inner">
              <div class="v5-s4-hand-top">
                <span class="v5-slot-tag">#${idx + 1}</span>
                <span class="v5-dmg-num">${upg > 0 ? '★' : ''}${effDmg}</span>
              </div>
              <div class="v5-s4-hand-art is-pixel">
                <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
              </div>
              <div class="v5-s4-hand-name">${formatBalancedCardTitle(card.shortName)}</div>
              <div class="v5-s4-hand-sub">${isTarget ? '待替换' : escapeHtml(getCardCompactActionLabel(card))}</div>
            </div>
          </button>
        `;
      })
      .join('');

    mainStageHtml = `
      <div class="v5-s4-step-head is-pixel">
        <strong>${renderAskboxPixelIconSvg(skin)}<span>① 22:00 来信新回忆（主修：</span>${renderRoutePixelGlyphSvg(topArch)}<span>${escapeHtml(ARCH_BADGE_SHORT[topArch])}）</span></strong>
        <span>轻点查详情 · 拖拽入槽替换</span>
      </div>
      <div class="v5-s4-offers-3">${offersHtml}</div>

      <div class="v5-s4-hand-rail-box is-pixel is-${skin}">
        <div class="v5-s4-hand-rail-head">
          <strong>现役 6 槽卡组（轻点查详情 · 拖入替换）</strong>
          ${
            hasPending
              ? `<button type="button" class="v5-pill-btn is-pixel is-cancel" data-v5-action="cancel-draft-pick"><span class="v5-pill-btn-inner">✕ 取消预选</span></button>`
              : `<span class="v5-s4-a11y-hint">选定来信点槽或直接拖入</span>`
          }
        </div>
        <div class="v5-s4-hand-6">${handHtml}</div>
      </div>
    `;
  } else {
    const previewIdx = draftUpgradeSlotIdx ?? 0;
    const prevCid = formation[previewIdx];
    const prevCard = BATTLE_CARD_BY_ID[prevCid];
    const prevUpg = upgrades[prevCid] || 0;
    const curDmg = prevCard.baseDmg + prevUpg * UPGRADE_DELTA;

    const upgSlotsHtml = formation
      .map((cid, idx) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const upg = upgrades[cid] || 0;
        const cDmg = card.baseDmg + upg * UPGRADE_DELTA;
        const isSel = draftUpgradeSlotIdx === idx;
        return `
          <button
            type="button"
            class="v5-s4-hand-btn v5-tcg-surface is-pixel ${isSel ? 'is-selected is-upg-sel' : ''} ${upg > 0 ? 'is-upgraded' : ''}"
            data-route="${escapeHtml(card.archetype)}"
            data-v5-action="pick-upgrade-slot"
            data-battle-slot-index="${idx}"
            data-battle-upgrade-card="${escapeHtml(cid)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            ${renderPixelTcgCardFrameSvg(card.archetype, { rarity: card.rarity, upgraded: upg > 0 || isSel, active: isSel })}
            ${isSel ? '<span class="v5-s4-swap-badge is-pixel is-gold">★+8</span>' : ''}
            <div class="v5-tcg-inner">
              <div class="v5-s4-hand-top">
                <span class="v5-slot-tag">#${idx + 1}</span>
                <span class="v5-dmg-num">${isSel ? `★${cDmg + UPGRADE_DELTA}` : cDmg}</span>
              </div>
              <div class="v5-s4-hand-art is-pixel">
                <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
              </div>
              <div class="v5-s4-hand-name">${formatBalancedCardTitle(card.shortName)}</div>
              <div class="v5-s4-hand-sub">${isSel ? `${cDmg + UPGRADE_DELTA} (+8)` : '点击强化'}</div>
            </div>
          </button>
        `;
      })
      .join('');

    mainStageHtml = `
      <div class="v5-s4-upg-hero is-pixel is-${skin}">
        ${renderPixelPanelFrameSvg(skin, 'card')}
        <div class="v5-s4-upg-left">
          <img class="v5-pixel-svg v5-s4-upg-art is-pixel" src="${escapeHtml(getCardArtUrl(prevCid))}" alt="${escapeHtml(prevCard.shortName)}" decoding="async" draggable="false" />
          <div class="v5-s4-upg-stat is-pixel">
            <span>基础伤害永久提升</span>
            <strong>${curDmg} ▸ ★${curDmg + UPGRADE_DELTA}</strong>
          </div>
        </div>
        <div class="v5-s4-upg-right">
          <div class="v5-s4-upg-title-row">
            <span class="v5-s4-upg-route">${renderRoutePixelGlyphSvg(prevCard.archetype)}</span>
            <strong>${escapeHtml(prevCard.fullTitle)}</strong>
            <span class="v5-gold-pill is-pixel">${renderStarForgePixelIconSvg()}<span>鎏金 ★+8</span></span>
          </div>
          <div class="v5-s4-upg-desc">${escapeHtml(prevCard.effectShort)}（+${UPGRADE_DELTA} 基础伤害）</div>
          <div class="v5-s4-upg-flash is-pixel">✦ 强化后更容易在战斗中唤醒 22:00 直播间高光回忆</div>
        </div>
      </div>

      <div class="v5-s4-hand-rail-box is-pixel is-${skin}">
        <div class="v5-s4-hand-rail-head">
          <strong>点击下方现役槽位选定永久 ★+8 强化对象</strong>
        </div>
        <div class="v5-s4-hand-6">${upgSlotsHtml}</div>
      </div>
    `;
  }

  const keepSelected = draftDeviceChoice?.type === 'keep';
  const equippedEquip = draftDeviceChoice?.type === 'equip' ? draftDeviceChoice : null;

  const isExpandedDev = draftMode === 'upgrade';
  const devButtonsHtml = deviceOffers
    .map((did) => {
      const dev = DEVICES[did];
      const tag = DEVICE_PIXEL_TAG[did];
      const isSel = equippedEquip?.deviceId === did;
      const isCounter =
        (nextBoss.bossId === 'boss_2' && dev.id === 'dev_04') ||
        (BOSSES[nextBoss.bossId].disruptionSlot !== null && (dev.id === 'dev_04' || dev.id === 'dev_17' || dev.id === 'dev_20')) ||
        (nextBoss.bossId === 'boss_1' && dev.id === 'dev_19') ||
        (nextBoss.bossId === 'boss_4' && dev.archetype === 'barrage');
      const counterLabel = nextBoss.bossId === 'boss_2' && dev.id === 'dev_04' ? '✦ 克制睡神' : '✦ 对策外设';
      const cleanName = dev.name.replace(/（.*）/, '');
      const tagGlyphHtml = tag.route ? renderRoutePixelGlyphSvg(tag.route) : renderMixerPixelIconSvg(skin);
      const infoBtnHtml = `
        <button
          type="button"
          class="v5-s4-dev-info-btn is-pixel"
          data-v5-action="open-device-detail"
          data-device-id="${escapeHtml(did)}"
          data-focus-key="s4-dev-info-${escapeHtml(did)}"
          aria-label="查看${escapeHtml(cleanName)}具体效果"
        ><span class="v5-px-info-badge">${renderInfoPixelPinSvg(skin)}</span></button>
      `;
      if (isExpandedDev) {
        return `
          <div class="v5-s4-dev-card is-pixel is-expanded ${isSel ? 'is-active' : ''}">
            <button
              type="button"
              class="v5-s4-dev-btn is-pixel is-expanded ${isSel ? 'is-active' : ''}"
              data-v5-action="pick-draft-device"
              data-battle-device-offer="${escapeHtml(did)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              ${isCounter ? `<span class="v5-s4-dev-pill-badge is-pixel is-cyan">${counterLabel}</span>` : ''}
              <span class="v5-s4-dev-exp-tag is-pixel">${tagGlyphHtml}<span>${escapeHtml(tag.text)}</span></span>
              <span class="v5-s4-dev-exp-icon-box is-pixel">${renderDeviceSprite(did, 'v5-s4-dev-exp-svg')}</span>
              <strong class="v5-s4-dev-exp-name">${escapeHtml(cleanName)}</strong>
              <span class="v5-s4-dev-exp-rule">${escapeHtml(DEVICE_EXPANDED_RULE[did])}</span>
              <span class="v5-s4-dev-exp-pick is-pixel ${isSel ? 'is-active' : ''}">${isSel ? '✓ 已选装入' : '点击选择'}</span>
            </button>
            ${infoBtnHtml}
          </div>
        `;
      }
      return `
        <div class="v5-s4-dev-card is-pixel ${isSel ? 'is-active' : ''}">
          <button
            type="button"
            class="v5-s4-dev-btn is-pixel ${isSel ? 'is-active' : ''}"
            data-v5-action="pick-draft-device"
            data-battle-device-offer="${escapeHtml(did)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            ${isSel ? '<span class="v5-s4-dev-pill-badge is-pixel is-sel">✓ 已选</span>' : isCounter ? '<span class="v5-s4-dev-pill-badge is-pixel is-cyan">✦ 克制睡神</span>' : ''}
            <div class="v5-s4-dev-row">
              ${renderDeviceSprite(did, 'v5-s4-dev-svg')}
              <div class="v5-s4-dev-meta">
                <strong class="v5-s4-dev-name">${escapeHtml(cleanName)}</strong>
                <span class="v5-s4-dev-tag is-pixel">${tagGlyphHtml}<span>${escapeHtml(tag.text)}</span></span>
              </div>
            </div>
            <div class="v5-s4-dev-rule">${escapeHtml(DEVICE_COMPACT_RULE[did])}</div>
          </button>
          ${infoBtnHtml}
        </div>
      `;
    })
    .join('');

  const fullDeviceBarHtml = fullDevices
    ? `
      <div class="v5-s4-full-dev-bar is-pixel">
        <button
          type="button"
          class="v5-seg-btn is-pixel ${keepSelected ? 'is-active' : ''}"
          data-v5-action="pick-keep-devices"
          aria-pressed="${keepSelected ? 'true' : 'false'}"
        >${renderCheckPixelIconSvg()}<span class="v5-s4-rep-copy"><strong>保留现有 2 件</strong><small>${escapeHtml(DEVICE_SHORT_NAME[devices[0]])} · ${escapeHtml(DEVICE_SHORT_NAME[devices[1]])}</small></span></button>
        ${
          equippedEquip
            ? `
              <button
                type="button"
                class="v5-seg-btn is-pixel ${equippedEquip.replaceSlot === 0 ? 'is-active' : ''}"
                data-v5-action="pick-device-replace-slot"
                data-replace-slot="0"
              >${renderDeviceSprite(devices[0], 'v5-s4-rep-dev-svg')}<span class="v5-s4-rep-copy"><strong>替换#1 ${escapeHtml(DEVICE_SHORT_NAME[devices[0]])}</strong><small>${renderDeviceEffectSummary(devices[0])}</small></span></button>
              <button
                type="button"
                class="v5-seg-btn is-pixel ${equippedEquip.replaceSlot === 1 ? 'is-active' : ''}"
                data-v5-action="pick-device-replace-slot"
                data-replace-slot="1"
              >${renderDeviceSprite(devices[1], 'v5-s4-rep-dev-svg')}<span class="v5-s4-rep-copy"><strong>替换#2 ${escapeHtml(DEVICE_SHORT_NAME[devices[1]])}</strong><small>${renderDeviceEffectSummary(devices[1])}</small></span></button>
            `
            : ''
        }
      </div>
    `
    : '';

  const cardReady =
    (draftMode === 'swap' && draftOfferCardId !== null && draftReplaceSlotIdx !== null) ||
    (draftMode === 'upgrade' && draftUpgradeSlotIdx !== null);
  const deviceReady =
    draftDeviceChoice !== null &&
    (draftDeviceChoice.type === 'keep' ||
      !fullDevices ||
      draftDeviceChoice.replaceSlot === 0 ||
      draftDeviceChoice.replaceSlot === 1);

  return `
    <div class="v5-screen-layer v5-s4-screen is-pixel is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s4">
      <div class="v5-return-header is-pixel is-${skin}">
        ${renderS4ReturnStudioRoomSvg(skin)}
        <header class="v5-topbar v5-float-topbar">
          <div class="v5-live-pill is-pixel">
            <span class="v5-onair-dot" aria-hidden="true"></span>
            <strong>ON AIR</strong>
            <span class="v5-onair-sep" aria-hidden="true">|</span>
            <span>22:00</span>
          </div>
          <div class="v5-onair-pill is-pixel">第 ${clearedFloor} 层 · 战后补给</div>
          <div class="v5-top-actions">
            <button
              type="button"
              class="v5-pill-btn is-pixel is-intel"
              data-v5-action="open-boss-intel"
              data-boss-id="${escapeHtml(nextBoss.bossId)}"
              data-floor="${nextFloor}"
              data-focus-key="s4-boss-intel"
            ><span class="v5-pill-btn-inner"><span>下层首领</span>${renderInfoPixelPinSvg(skin)}</span></button>
            <button type="button" class="v5-orb-btn is-pixel" data-v5-action="open-settings" data-focus-key="s4-settings" aria-label="演播间设置"><span class="v5-orb-inner">${renderMixerPixelIconSvg(skin)}</span></button>
          </div>
        </header>

        <div class="v5-return-stage is-pixel">
          ${renderSingleZhouxin('happy', 'v5-return-zx')}
          <div class="v5-speech-bubble is-pixel is-${skin}">
            <strong>驱散${escapeHtml(clearedBossName)}辛苦啦！</strong>
            <span>拆封 22:00 来信与外设，迎战《${escapeHtml(nextBossMeta.name)}》</span>
          </div>
          <div class="v5-return-joi-group">
            ${renderUnifiedMic('v5-return-mic')}
            <img class="v5-pixel-svg v5-return-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'bust_happy'))}" alt="轴伊" decoding="async" draggable="false" />
          </div>
        </div>
      </div>

      <div class="v5-s4-body is-${skin}">
        <div class="v5-s4-content-stack">
          <div class="v5-s4-mode-tabs is-pixel is-${skin}">
            <button type="button" class="v5-s4-tab-btn is-pixel ${draftMode === 'swap' ? 'is-active' : ''}" data-v5-action="draft-mode" data-mode="swap">${renderSwapPixelIconSvg(skin)}<span>换入新回忆 (3 选 1)</span></button>
            <button type="button" class="v5-s4-tab-btn is-pixel ${draftMode === 'upgrade' ? 'is-active' : ''}" data-v5-action="draft-mode" data-mode="upgrade">${renderStarForgePixelIconSvg()}<span>永久强化现役 (+8)</span></button>
          </div>

          ${mainStageHtml}

          <div class="v5-s4-step-head is-pixel">
            <strong>${renderMixerPixelIconSvg(skin)}<span>② 免费领取演播台外设（${isExpandedDev ? '3 选 1' : '任选 1 件装入'}）</span></strong>
            <span class="v5-rule-pill is-pixel is-blue">${isExpandedDev ? `下场：${escapeHtml(nextBossMeta.name)}` : `外设 ${devices.length} / 2`}</span>
          </div>
          <div class="v5-s4-dev-grid ${isExpandedDev ? 'is-expanded' : ''}">${devButtonsHtml}</div>
        </div>

        <footer class="v5-bottom-action-dock is-pixel" data-v5-action-dock="s4">
          ${fullDeviceBarHtml}
          <button type="button" class="v5-px-single-cta-btn is-s4" data-v5-action="confirm-draft" ${cardReady && deviceReady ? '' : 'disabled'}>
            ${renderPixelArcadeSingleCtaSvg(skin)}
            <span class="v5-cta-copy-center">
              <strong>确认补给 · 进入第 ${nextFloor} 层备播 ▸</strong>
              <span>CONFIRM SUPPLY · PREPARE FOR NEXT REALITY BOSS</span>
            </span>
          </button>
        </footer>
      </div>
    </div>
  `;
}

export function renderS5VictoryScreen(params: {
  skin: CardSkin;
  runNumber: number;
  floor: number;
  highestFloor: number;
  totalDmgRun: number;
  peakComboRun: number;
  totalFlashbacksRun: number;
  recentClears: ReadonlyArray<{ floor: number; bossId: BossId; totalDmg: number }>;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  copyState: 'idle' | 'copied' | 'failed';
  isEntering: boolean;
}): string {
  const {
    skin,
    floor,
    highestFloor,
    totalDmgRun,
    peakComboRun,
    totalFlashbacksRun,
    recentClears,
    formation,
    upgrades,
    devices,
    copyState,
    isEntering,
  } = params;

  const historyStr = recentClears.slice(-3).map((r) => `${r.floor}层 ${BOSSES[r.bossId].name} ✓`).join(' → ');
  const mvpId = formation.find((cid) => (upgrades[cid] || 0) > 0) || formation[formation.length - 1] || formation[0];
  const mvpCard = BATTLE_CARD_BY_ID[mvpId];
  const mvpUpg = upgrades[mvpId] || 0;
  const mvpExcerpt = getContiguousQuoteExcerpt(mvpCard.verbatim_quote, 18);
  const counts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  for (const cid of formation) counts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  const topArch = (['barrage', 'echo', 'amp', 'guard'] as const).slice().sort((a, b) => counts[b] - counts[a])[0];

  const chipsHtml = formation
    .map((cid, i) => {
      const c = BATTLE_CARD_BY_ID[cid];
      const u = upgrades[cid] || 0;
      const dmg = c.baseDmg + u * UPGRADE_DELTA;
      return `
        <button type="button" class="v5-s4-hand-btn v5-tcg-surface is-pixel ${u > 0 ? 'is-upgraded' : ''}" data-route="${escapeHtml(c.archetype)}" data-v5-action="open-detail" data-card-id="${escapeHtml(cid)}">
          ${renderPixelTcgCardFrameSvg(c.archetype, { rarity: c.rarity, upgraded: u > 0 })}
          <div class="v5-tcg-inner">
            <div class="v5-s4-hand-top">
              <span class="v5-slot-tag">#${i + 1}</span>
              <span class="v5-dmg-num">${u > 0 ? '★' : ''}${dmg}</span>
            </div>
            <div class="v5-s4-hand-art is-pixel">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            </div>
            <div class="v5-s4-hand-name">${formatBalancedCardTitle(c.shortName)}</div>
            <div class="v5-s4-hand-sub">${escapeHtml(getCardCompactActionLabel(c))}</div>
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer v5-s5v-screen is-pixel is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_victory">
      <div class="v5-return-header is-tall is-pixel is-${skin}">
        ${renderS4ReturnStudioRoomSvg(skin)}
        <header class="v5-topbar v5-float-topbar">
          <div class="v5-live-pill is-pixel">
            <span class="v5-onair-dot" aria-hidden="true"></span>
            <span>ON AIR · 22:00</span>
          </div>
          <div class="v5-onair-pill is-pixel">✦ 满电通关纪念 · 驱散现实困难</div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="open-settings" aria-label="设置"><span class="v5-orb-inner">${renderMixerPixelIconSvg(skin)}</span></button>
        </header>

        <div class="v5-return-stage">
          ${renderSingleZhouxin('call', 'v5-return-zx')}
          <div class="v5-speech-bubble is-pixel is-${skin}">
            <strong>现实难关顺利克服啦！</strong>
            <span>明天 22:00 直播间也等你回来继续充电 ♪</span>
          </div>
          <div class="v5-return-joi-group">
            ${renderUnifiedMic('v5-return-mic')}
            <img class="v5-pixel-svg v5-return-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'bust_happy'))}" alt="轴伊" decoding="async" draggable="false" />
          </div>
        </div>
      </div>

      <div class="v5-s5-body is-pixel is-${skin}">
        <div class="v5-s5-content-stack is-victory">
          <div class="v5-stat-3 is-pixel">
            <div class="v5-stat-tile is-pixel is-cyan"><span>本场总能量输出</span><strong>${totalDmgRun.toLocaleString()}</strong></div>
            <div class="v5-stat-tile is-pixel is-gold"><span>峰值心理倍率</span><strong>×${peakComboRun.toFixed(2)}</strong></div>
            <div class="v5-stat-tile is-pixel is-pink"><span>22:00 回忆闪回</span><strong>触发 ${totalFlashbacksRun} 次</strong></div>
          </div>

          <div class="v5-s5-tower-bar-card is-pixel">
            <div class="v5-s5-tower-bar-head">
              <strong>${renderTrophyTowerPixelIconSvg()}<span>现实爬塔记录 · 本次突破第 ${floor} 层（最高：第 ${highestFloor} 层）</span></strong>
              <span>图鉴已收回忆 ✓</span>
            </div>
            ${renderSegmentedPixelBarHtml(Math.min(1, Math.max(0.25, floor / Math.max(floor + 2, highestFloor || 12))), 12, skin, 'gold')}
          </div>

          <div class="v5-s5-deck-box is-pixel is-victory-deck">
            <div class="v5-s5-deck-head">
              <strong>✦ 最终通关构筑（${escapeHtml(ARCHETYPE_META[topArch].shortLabel)}流 · ${counts[topArch]} 张）</strong>
              <span class="v5-rule-pill is-pixel is-cyan">已突破第 ${floor} 层现实爬塔</span>
            </div>
            ${historyStr ? `<div class="v5-s5-history">近期克敌：${escapeHtml(historyStr)}</div>` : ''}
            <div class="v5-s4-hand-6 is-s5v-grid">${chipsHtml}</div>
            <div class="v5-s5-dev-dual">
              ${[0, 1]
                .map((i) => {
                  const did = devices[i];
                  if (!did) return `<div class="v5-s5-dev-slot is-pixel is-empty">${renderHeadsetPixelIconSvg(skin)}<span>外设槽 ${i + 1} · 未装备</span></div>`;
                  const d = DEVICES[did];
                  const pTag = DEVICE_PIXEL_TAG[did];
                  const tagGlyph = pTag.route ? renderRoutePixelGlyphSvg(pTag.route) : renderMixerPixelIconSvg(skin);
                  return `<button type="button" class="v5-s5-dev-slot is-pixel is-btn" data-v5-action="open-device-detail" data-device-id="${escapeHtml(did)}" data-focus-key="s5v-dev-${i}">${renderDeviceSprite(did, 'v5-s5-dev-svg')}<span class="v5-s5-dev-copy"><span class="v5-s5-dev-head"><strong>${escapeHtml(d.name.replace(/（.*）/, ''))} ⓘ</strong><span class="v5-s5-dev-tag">${tagGlyph}<span>${escapeHtml(pTag.text)}</span></span></span><em class="v5-s5-dev-rule">${renderDeviceEffectSummary(did)}</em></span></button>`;
                })
                .join('')}
            </div>
          </div>

          <div class="v5-s5-mvp-share is-pixel">
            <div class="v5-s5-mvp-head">✦ 本场高光终结回忆</div>
            <div class="v5-s5-mvp-row">
              <img class="v5-pixel-svg v5-s5-mvp-art is-pixel" src="${escapeHtml(getCardArtUrl(mvpCard.id))}" alt="" decoding="async" draggable="false" />
              <div class="v5-s5-mvp-copy">
                <strong>${escapeHtml(mvpCard.shortName)}${mvpUpg > 0 ? ' ★+8' : ''}</strong>
                <span>“${escapeHtml(mvpExcerpt)}”</span>
              </div>
            </div>
            ${copyState === 'failed' ? `<div class="battle-copy-fallback-note is-pixel" role="alert">${renderWarnPixelIconSvg()}<span>剪贴板不可用，请手动截屏保存当前战报。</span></div>` : ''}
          </div>
        </div>

        <footer class="v5-bottom-action-dock is-pixel" data-v5-action-dock="s5_victory">
          <button type="button" class="v5-px-single-cta-btn is-s4" data-v5-action="go-draft">
            ${renderPixelArcadeSingleCtaSvg(skin)}
            <span class="v5-cta-copy-center">
              <strong>再看一场 22:00 直播 · 挑战第 ${floor + 1} 层 ▸</strong>
              <span>WATCH 22:00 LIVE · CLIMB HIGHER REALITY</span>
            </span>
          </button>
          <div class="v5-s5-share-btns">
            <button type="button" class="v5-s5-sub-btn is-pixel" data-v5-action="start-stream">${renderDicePixelIconSvg(skin)}<span>开启新爬塔</span></button>
            <button type="button" class="v5-s5-sub-btn is-pixel is-cyan" data-v5-action="copy-victory-report">
              ${
                copyState === 'copied'
                  ? `${renderCheckPixelIconSvg()}<span>战报已复制</span>`
                  : copyState === 'failed'
                    ? `${renderWarnPixelIconSvg()}<span>点击复制战报</span>`
                    : `${renderClipboardPixelIconSvg(skin)}<span>复制本场构筑战报</span>`
              }
            </button>
          </div>
          <button type="button" class="v5-s5-home-pill is-pixel" data-v5-action="go-home">返回 22:00 演播间首页</button>
        </footer>
      </div>
    </div>
  `;
}

export function renderS5DefeatScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  remainingHp: number;
  totalDmg: number;
  diagnosis: string;
  formation: readonly BattleCardId[];
  devices?: readonly DeviceId[];
  canRollback: boolean;
  rollbackFloor: number | null;
  isEntering: boolean;
}): string {
  const { skin, floor, bossId, maxHp, remainingHp, totalDmg, diagnosis, formation, canRollback, rollbackFloor, isEntering } = params;
  const devices = params.devices || [];
  const boss = BOSSES[bossId];
  const remainPct = Math.max(4, Math.min(100, Math.round((remainingHp / Math.max(1, maxHp)) * 100)));
  const cleanDiagnosis = diagnosis.replace(/[❄️💧]/gu, '');

  const disruptSlot = boss.disruptionSlot;
  const chipsHtml = formation
    .map((cid, i) => {
      const c = BATTLE_CARD_BY_ID[cid];
      const isDisruptBoundary = disruptSlot !== null && i + 1 === disruptSlot;
      return `
        <button type="button" class="v5-s4-hand-btn v5-tcg-surface is-pixel ${isDisruptBoundary ? 'is-disrupt-edge' : ''}" data-route="${escapeHtml(c.archetype)}" data-v5-action="open-detail" data-card-id="${escapeHtml(cid)}">
          ${renderPixelTcgCardFrameSvg(c.archetype, { rarity: c.rarity })}
          <div class="v5-tcg-inner">
            <div class="v5-s4-hand-top">
              <span class="v5-slot-tag">#${i + 1}</span>
              <span class="v5-dmg-num">${c.baseDmg}</span>
            </div>
            <div class="v5-s4-hand-art is-pixel">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            </div>
            <div class="v5-s4-hand-name">${formatBalancedCardTitle(c.shortName)}</div>
            <div class="v5-s4-hand-sub is-pixel ${isDisruptBoundary ? 'is-disrupt-tag' : ''}">${isDisruptBoundary ? `▲ ${escapeHtml(boss.disruptionName || '干扰')}` : escapeHtml(getCardCompactActionLabel(c))}</div>
          </div>
        </button>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer v5-s5d-screen is-pixel is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_defeat">
      <div class="v5-return-header is-pixel is-${skin}">
        ${renderS4ReturnStudioRoomSvg(skin)}
        <header class="v5-topbar v5-float-topbar">
          <div class="v5-live-pill is-pixel is-lav"><span class="v5-onair-dot is-lav" aria-hidden="true"></span><span>22:00 复盘</span></div>
          <div class="v5-onair-pill is-pixel">✦ 止步第 ${floor} 层 · 零惩罚随时调整再战</div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="open-settings" aria-label="设置"><span class="v5-orb-inner">${renderMixerPixelIconSvg(skin)}</span></button>
        </header>

        <div class="v5-return-stage">
          ${renderSingleZhouxin('sad', 'v5-return-zx')}
          <div class="v5-speech-bubble is-pixel is-${skin}">
            <strong>差点就撑过去啦！</strong>
            <span>回演播间喘口气，调下站位或重选外设再试一次吧 ♪</span>
          </div>
          <div class="v5-return-joi-group">
            ${renderUnifiedMic('v5-return-mic')}
            <img class="v5-pixel-svg v5-return-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'bust_serious'))}" alt="轴伊" decoding="async" draggable="false" />
          </div>
        </div>
      </div>

      <div class="v5-s5-body is-pixel is-${skin}">
        <div class="v5-s5-content-stack is-defeat">
          <div class="v5-s5d-diag-box is-pixel" data-battle-diagnosis="true">
            <div class="v5-s5d-hp-head">
              <strong><img class="v5-pixel-svg v5-s4-peek-boss-svg" src="${escapeHtml(getBossSpriteUrl(bossId))}" alt="" aria-hidden="true" decoding="async" draggable="false" /><span>《${escapeHtml(boss.name)}》残血复盘</span></strong>
              <span>剩余 ${remainingHp} / ${maxHp} HP</span>
            </div>
            ${renderSegmentedPixelBarHtml(remainingHp / Math.max(1, maxHp), 12, skin, 'accent')}
            <div class="v5-s5d-dmg-summary">本场累计输出 ${totalDmg} 能量（仅差 ${remainPct}% 即可破局！）</div>
            <div class="v5-s5d-kicker">✦ 本场战局复盘</div>
            <div class="v5-s5d-tip is-pixel is-red">${escapeHtml(cleanDiagnosis)}</div>
            <div class="v5-s5d-tip is-pixel is-cyan">✦ 破局建议 A（调阵）：点击下方阵型任意卡查效果，回到备播工坊调整触发顺序</div>
            <div class="v5-s5d-tip is-pixel is-gold">✦ 破局建议 B（回退）：${canRollback ? `回到第 ${rollbackFloor} 层 22:00 演播间，重新挑选当晚回忆与外设` : '在当前层调整 6 槽站位，零惩罚立即再战'}</div>
          </div>

          <div class="v5-s5-deck-box is-pixel is-defeat-grid">
            <div class="v5-s5-deck-head">
              <strong>本场出战 6 槽阵型回看（轻点卡牌查原话与效果）</strong>
              <span class="v5-rule-pill is-pixel is-rose">${disruptSlot ? `▲ #${disruptSlot} 后遇【${escapeHtml(boss.disruptionName || '')}】` : '▲ #1 首槽破冰检定'}</span>
            </div>
            <div class="v5-s5d-grid-3x2">${chipsHtml}</div>
            ${
              devices.length > 0
                ? `
                  <div class="v5-s5-dev-dual is-defeat">
                    ${devices
                      .map((did, i) => {
                        const d = DEVICES[did];
                        return `<button type="button" class="v5-s5-dev-slot is-pixel is-btn" data-v5-action="open-device-detail" data-device-id="${escapeHtml(did)}" data-focus-key="s5d-dev-${i}">${renderDeviceSprite(did, 'v5-s5-dev-svg')}<span class="v5-s5-dev-copy"><strong>${escapeHtml(d.name.replace(/（.*）/, ''))} ⓘ</strong><em class="v5-s5-dev-rule">${renderDeviceEffectSummary(did)}</em></span></button>`;
                      })
                      .join('')}
                  </div>
                `
                : ''
            }
          </div>
        </div>

        <footer class="v5-bottom-action-dock is-pixel" data-v5-action-dock="s5_defeat">
          <button type="button" class="v5-px-single-cta-btn is-s4" data-v5-action="retry-prep">
            ${renderPixelArcadeSingleCtaSvg(skin)}
            <span class="v5-cta-copy-center">
              <strong>调整 6 槽阵型 · 立即再战 ▸</strong>
              <span>RE-ORDER FORMATION · INSTANT RETRY</span>
            </span>
          </button>

          ${
            canRollback
              ? `
                <button type="button" class="v5-s5d-rollback-btn is-pixel" data-v5-action="rollback-draft">
                  <strong>${renderRewindPixelIconSvg()}<span>回到 22:00 补给 · 重选回忆与外设</span></strong>
                  <span>回到第 ${rollbackFloor} 层战后演播间 · 重新搭配当晚来信与外设</span>
                </button>
              `
              : ''
          }

          <div class="v5-s5d-foot-dual">
            <button type="button" class="v5-s5-home-pill is-pixel" data-v5-action="open-settings">演播间设置</button>
            <button type="button" class="v5-s5-home-pill is-pixel" data-v5-action="go-home">返回演播间首页</button>
          </div>
        </footer>
      </div>
    </div>
  `;
}

export function renderS5CodexScreen(params: {
  skin?: CardSkin;
  allCardsCount: number;
  filteredCards: ReadonlyArray<{ id: BattleCardId; shortName: string; archetype: Archetype; rarity: 'normal' | 'rare' | 'high'; baseDmg: number; skin: CardSkin; effectShort: string }>;
  encounteredSet: ReadonlySet<string>;
  codexTab: 'cards' | 'devices' | 'bosses';
  codexFilter: 'all' | 'barrage' | 'echo' | 'amp' | 'guard' | 'high';
  codexPage: number;
  highestFloor: number;
  isEntering: boolean;
}): string {
  const { allCardsCount, filteredCards, encounteredSet, codexTab, codexFilter, codexPage, highestFloor, isEntering } = params;
  const skin: CardSkin = params.skin || 'library';
  const pageSize = 9;
  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const safePage = Math.max(0, Math.min(totalPages - 1, codexPage));
  const slice = filteredCards.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const pct = ((encounteredSet.size / Math.max(1, allCardsCount)) * 100).toFixed(1);

  let bodyHtml = '';
  if (codexTab === 'cards') {
    bodyHtml = `
      <div class="v5-filter-row">
        ${(['all', 'barrage', 'echo', 'amp', 'guard', 'high'] as const)
          .map((f) => {
            const labelHtml =
              f === 'all'
                ? '<span>全部</span>'
                : f === 'high'
                  ? '<span>珍藏 ★</span>'
                  : `${renderRoutePixelGlyphSvg(f)}<span>${escapeHtml(ARCH_BADGE_MICRO[f])}</span>`;
            return `<button type="button" class="v5-filter-pill is-pixel ${codexFilter === f ? 'is-active' : ''}" data-v5-action="codex-filter" data-filter="${f}"><span class="v5-filter-pill-inner is-pixel">${labelHtml}</span></button>`;
          })
          .join('')}
      </div>

      <div class="v5-codex-grid-3x3">
        ${slice
          .map((c, idx) => {
            const seen = encounteredSet.has(c.id);
            const meta = ARCHETYPE_META[c.archetype];
            return `
              <button
                type="button"
                class="v5-codex-card v5-tcg-surface is-pixel v5-anim-deal ${seen ? '' : 'is-locked'}"
                style="--stagger-i:${idx};"
                data-route="${escapeHtml(c.archetype)}"
                data-v5-action="open-detail"
                data-card-id="${escapeHtml(c.id)}"
                data-focus-key="codex-${escapeHtml(c.id)}"
              >
                ${renderPixelTcgCardFrameSvg(c.archetype, { rarity: c.rarity })}
                <div class="v5-tcg-inner">
                  <div class="v5-codex-card-top">
                    <span class="v5-codex-card-top-tag">${seen ? `${renderRoutePixelGlyphSvg(c.archetype)}<span>${escapeHtml(meta.shortLabel)}</span>` : `${renderLockPixelIconSvg()}<span>待解锁</span>`}</span>
                    ${seen ? renderPixelDmgCrestHtml(String(c.baseDmg), c.archetype, false) : `<span class="v5-codex-lock-pool ${c.rarity === 'high' ? 'is-high' : ''}">${c.rarity === 'high' ? '珍藏★' : '随机池'}</span>`}
                  </div>
                  <div class="v5-codex-art-wrap is-pixel">
                    ${
                      seen
                        ? `<img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(c.id)}" src="${escapeHtml(getCardArtUrl(c.id))}" alt="${escapeHtml(c.shortName)}" decoding="async" draggable="false" />`
                        : `<div class="v5-codex-qmark">?</div>`
                    }
                  </div>
                  <div class="v5-codex-card-name">${seen ? formatBalancedCardTitle(c.shortName) : '？？？'}</div>
                  ${
                    seen
                      ? `<div class="v5-codex-card-effect is-pixel" data-v5-codex-effect>${escapeHtml(c.effectShort)}</div>`
                      : `<div class="v5-codex-card-effect is-pixel is-locked-hint">22:00 补给随机邂逅</div>`
                  }
                  <div class="v5-codex-card-foot is-pixel">${c.skin === 'flowers' ? renderSakuraSkinPixelIconSvg() : renderBookSkinPixelIconSvg()}<span>${seen ? '原话溯源' : '待解锁原话'}</span></div>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="v5-codex-pager-box is-pixel">
        <div class="v5-codex-pager-info is-pixel" data-v5-codex-page="第 ${safePage + 1} / ${totalPages} 页 · 共 ${filteredCards.length} 张">
          ${renderCardDeckPixelIconSvg(skin)}<span>演播间回忆档案（第 ${safePage + 1} / ${totalPages} 页 · 共 ${filteredCards.length} 张）</span>
        </div>
        <div class="v5-codex-pager-row">
          <button type="button" class="v5-pill-btn is-pixel" data-v5-action="codex-prev" ${safePage <= 0 ? 'disabled' : ''}><span class="v5-pill-btn-inner is-pixel">${renderBackArrowPixelIconSvg(skin)}<span>上一页</span></span></button>
          <span class="v5-codex-page-num">${safePage + 1} / ${totalPages}</span>
          <button type="button" class="v5-pill-btn is-pixel" data-v5-action="codex-next" ${safePage >= totalPages - 1 ? 'disabled' : ''}><span class="v5-pill-btn-inner is-pixel"><span>下一页</span>${renderForwardArrowPixelIconSvg(skin)}</span></button>
        </div>
      </div>
    `;
  } else if (codexTab === 'devices') {
    bodyHtml = `
      <div class="v5-codex-list">
        ${(Object.keys(DEVICES) as DeviceId[])
          .map((did) => {
            const d = DEVICES[did];
            const pTag = DEVICE_PIXEL_TAG[did];
            const tagGlyph = pTag.route ? renderRoutePixelGlyphSvg(pTag.route) : renderMixerPixelIconSvg(skin);
            return `
              <button
                type="button"
                class="v5-codex-list-card is-pixel is-btn"
                data-route="${escapeHtml(pTag.route || 'hybrid')}"
                data-v5-action="open-device-detail"
                data-device-id="${escapeHtml(did)}"
                data-focus-key="codex-dev-${escapeHtml(did)}"
              >
                <span class="v5-codex-icon-frame is-pixel">${renderDeviceSprite(did, 'v5-codex-dev-svg')}</span>
                <span class="v5-codex-list-copy">
                  <strong class="v5-codex-dev-title"><span>${escapeHtml(d.name)}</span><span class="v5-codex-dev-badge is-pixel">${tagGlyph}<span>${escapeHtml(pTag.text)} ⓘ</span></span></strong>
                  <span>${escapeHtml(d.ruleText)}</span>
                </span>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="v5-codex-list">
        ${ALL_BOSS_IDS.map((bid) => {
          const b = BOSSES[bid];
          const bMeta = BOSS_STAGE_META[bid];
          const bFloor = b.tier === 'mid' ? 4 : b.tier === 'deep' ? 3 : b.night;
          const bCfg = getFloorBossConfig(bFloor, bid);
          return `
              <button
                type="button"
                class="v5-codex-list-card is-pixel is-btn"
                data-boss-tier="${escapeHtml(b.tier)}"
                data-v5-action="open-boss-intel"
                data-boss-id="${escapeHtml(bid)}"
                data-floor="${bFloor}"
                data-focus-key="codex-boss-${escapeHtml(bid)}"
              >
                <span class="v5-codex-boss-frame is-pixel"><img class="v5-pixel-svg v5-codex-boss-svg" src="${escapeHtml(getBossSpriteUrl(bid))}" alt="${escapeHtml(b.name)}" decoding="async" draggable="false" /></span>
                <span class="v5-codex-list-copy">
                  <strong class="v5-codex-dev-title"><span>《${escapeHtml(b.name)}》</span><span class="v5-rule-pill is-pixel is-tier-pill" data-boss-tier="${escapeHtml(b.tier)}">${escapeHtml(bMeta.tierBadge)} · ${bCfg.maxHp} HP ⓘ</span></strong>
                  <span>${escapeHtml(b.passiveRule.replace(/[❄️💧]/gu, ''))}</span>
                </span>
              </button>
            `;
        }).join('')}
      </div>
    `;
  }

  return `
    <div class="v5-screen-layer v5-s5c-screen is-pixel is-${skin} ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_codex">
      <header class="v5-topbar v5-s5c-topbar">
        <button type="button" class="v5-pill-btn is-pixel" data-v5-action="go-home"><span class="v5-pill-btn-inner is-pixel">${renderBackArrowPixelIconSvg(skin)}<span>返回</span></span></button>
        <div class="v5-s5c-title">故事与演播间图鉴</div>
        <button type="button" class="v5-pill-btn is-pixel is-time" data-v5-action="open-settings" data-focus-key="codex-settings" aria-label="设置与22:00演播间"><span class="v5-pill-btn-inner is-pixel"><span>22:00</span>${renderMixerPixelIconSvg(skin)}</span></button>
      </header>

      <div class="v5-codex-hero-card is-pixel is-${skin}">
        <div class="v5-codex-hero-top">
          <span class="v5-rule-pill is-pixel">22:00 直播间回忆全集</span>
          <strong class="v5-codex-count">${encounteredSet.size} / ${allCardsCount}</strong>
        </div>
        <div class="v5-codex-hero-sub">实战已邂逅 ${encounteredSet.size} 张随机回忆卡（图鉴度 ${pct}%）</div>
        ${renderSegmentedPixelBarHtml(Math.max(0.08, encounteredSet.size / Math.max(1, allCardsCount)), 12, skin, 'gold')}
        <div class="v5-codex-hero-foot is-pixel"><span class="v5-codex-foot-item">${renderHeadsetPixelIconSvg(skin)}<span>演播间外设 ${ALL_DEVICE_IDS.length} / ${ALL_DEVICE_IDS.length} · 首领 ${ALL_BOSS_IDS.length}</span></span><span>·</span><span class="v5-codex-foot-item">${renderTrophyTowerPixelIconSvg()}<span>最高第 ${highestFloor} 层</span></span></div>
      </div>

      <div class="v5-codex-tabs is-pixel is-${skin}">
        <button type="button" class="v5-s4-tab-btn is-pixel ${codexTab === 'cards' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="cards">${renderCardDeckPixelIconSvg(skin)}<span>回忆 (${encounteredSet.size}/${allCardsCount})</span></button>
        <button type="button" class="v5-s4-tab-btn is-pixel ${codexTab === 'devices' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="devices">${renderHeadsetPixelIconSvg(skin)}<span>外设 (${ALL_DEVICE_IDS.length})</span></button>
        <button type="button" class="v5-s4-tab-btn is-pixel ${codexTab === 'bosses' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="bosses">${renderBossCrownPixelIconSvg()}<span>首领 (${ALL_BOSS_IDS.length})</span></button>
      </div>

      ${bodyHtml}
      <div class="v5-bottom-hint">全部故事原话均摘自公开直播录播 · 支持前往 B 站原片核对</div>
    </div>
  `;
}

export function renderSettingsDrawer(profile: V5ProfileState): string {
  const { settings } = profile;
  const fbLabel =
    settings.flashbackMode === 'highlight'
      ? '标准高光'
      : settings.flashbackMode === 'compact'
        ? '仅珍藏时刻'
        : '已关闭';
  const nextFbMode =
    settings.flashbackMode === 'highlight' ? 'compact' : settings.flashbackMode === 'compact' ? 'off' : 'highlight';

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet v5-settings-sheet is-pixel is-${settings.skin}" role="dialog" aria-modal="true" data-v5-settings-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">${renderMixerPixelIconSvg(settings.skin)}<span>演播间设置与作品说明</span></div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="close-modal" aria-label="关闭设置"><span class="v5-orb-inner">${renderClosePixelIconSvg(settings.skin)}</span></button>
        </div>

        <div class="v5-set-card is-pixel">
          <span class="v5-set-kicker">${renderPalettePixelIconSvg()}<span>演播间服装主题</span></span>
          <div class="v5-set-skin-grid">
            <button
              type="button"
              class="v5-set-skin-tile is-pixel ${settings.skin === 'library' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="library"
              aria-pressed="${settings.skin === 'library' ? 'true' : 'false'}"
            >
              <strong>${renderBookSkinPixelIconSvg()}<span>Library 深夜书房${settings.skin === 'library' ? ' ✓' : ''}</span></strong>
              <img class="v5-pixel-svg v5-set-portrait" src="${escapeHtml(getJoiSpriteUrl('library', 'bust_idle'))}" alt="Library 深夜书房" decoding="async" draggable="false" />
            </button>
            <button
              type="button"
              class="v5-set-skin-tile is-pixel ${settings.skin === 'flowers' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="flowers"
              aria-pressed="${settings.skin === 'flowers' ? 'true' : 'false'}"
            >
              <strong>${renderSakuraSkinPixelIconSvg()}<span>Flowers 花坊阁楼${settings.skin === 'flowers' ? ' ✓' : ''}</span></strong>
              <img class="v5-pixel-svg v5-set-portrait" src="${escapeHtml(getJoiSpriteUrl('flowers', 'bust_idle'))}" alt="Flowers 花坊阁楼" decoding="async" draggable="false" />
            </button>
          </div>
        </div>

        <div class="v5-set-card is-pixel">
          <span class="v5-set-kicker">${renderRoutePixelGlyphSvg('amp')}<span>画面与演出偏好</span></span>
          <div class="v5-set-toggle-row">
            <div>
              <strong>高帧率流畅动画</strong>
              <span>优先使用高刷新率镜头转场与战斗特效演出</span>
            </div>
            <button
              type="button"
              class="v5-switch-btn is-pixel ${settings.highRefresh ? 'is-on' : ''}"
              data-v5-action="toggle-high-refresh"
              aria-pressed="${settings.highRefresh ? 'true' : 'false'}"
              aria-label="切换高帧率流畅动画"
            ><span class="v5-switch-track is-pixel"><span class="v5-switch-thumb is-pixel"></span></span></button>
          </div>
          <div class="v5-set-toggle-row">
            <div>
              <strong>22:00 直播回忆闪回 · ${fbLabel}</strong>
              <span>在关键破局、强化爆发与珍藏回忆发动时浮现直播间片段</span>
            </div>
            <button
              type="button"
              class="v5-switch-btn is-pixel ${settings.flashbackMode !== 'off' ? 'is-on' : ''}"
              data-v5-action="set-flashback-mode"
              data-mode="${nextFbMode}"
              aria-pressed="${settings.flashbackMode !== 'off' ? 'true' : 'false'}"
              aria-label="切换回忆闪回模式"
            ><span class="v5-switch-track is-pixel"><span class="v5-switch-thumb is-pixel"></span></span></button>
          </div>
          <div class="v5-set-toggle-row">
            <div>
              <strong>减弱动态效果</strong>
              <span>关闭震屏与斜切快闪，适配晕动症与省电模式</span>
            </div>
            <button
              type="button"
              class="v5-switch-btn is-pixel ${settings.reducedMotion ? 'is-on' : ''}"
              data-v5-action="toggle-reduced-motion"
              aria-pressed="${settings.reducedMotion ? 'true' : 'false'}"
              aria-label="切换减弱动态效果"
            ><span class="v5-switch-track is-pixel"><span class="v5-switch-thumb is-pixel"></span></span></button>
          </div>
        </div>

        <div class="v5-set-card is-pixel">
          <span class="v5-set-kicker">${renderSpeakerPixelIconSvg(settings.muted)}<span>演播间音效与语音音量</span></span>
          <div class="v5-slider-block is-pixel">
            <div class="v5-slider-head"><span>背景音乐（深夜爵士 / 通勤氛围）</span><strong data-v5-bgm-val>${settings.bgmVolume}%</strong></div>
            <input type="range" min="0" max="100" value="${settings.bgmVolume}" data-v5-input="bgm-volume" aria-label="背景音乐音量" />
          </div>
          <div class="v5-slider-block is-pixel">
            <div class="v5-slider-head"><span>像素打击与弹幕连射音效</span><strong data-v5-sfx-val>${settings.sfxVolume}%</strong></div>
            <input type="range" min="0" max="100" value="${settings.sfxVolume}" data-v5-input="sfx-volume" aria-label="像素打击与弹幕连射音效音量" />
          </div>
        </div>

        <div class="v5-set-card is-pixel is-compliance">
          <span class="v5-set-kicker is-cyan">${renderPixelBottleShieldPipSvg()}<span>非官方免费同人作品说明</span></span>
          <div class="v5-compliance-list">
            <div>• 本作系轴伊 Joi 非官方免费二创游戏，不涉及商业盈利</div>
            <div>• 全部故事原话均摘自官方公开直播录播，支持前往 B 站原片核对</div>
            <div>• 已隐去观众个人昵称；${escapeHtml(BATTLE_DISCLAIMER_NOTE)}</div>
            <div>• 进度与全量图鉴仅保存于本机浏览器，不上传任何个人数据</div>
          </div>
          <div class="v5-set-dual-actions">
            <button type="button" class="v5-set-action-btn is-pixel" data-v5-action="toggle-mute">${renderSpeakerPixelIconSvg(!settings.muted)}<span>${settings.muted ? '恢复音频播放' : '静音 / 保留视觉'}</span></button>
            <button type="button" class="v5-set-action-btn is-pixel is-danger" data-v5-action="reset-profile">${renderTrashPixelIconSvg()}<span>重置本地存档</span></button>
          </div>
          <a
            class="v5-set-github-link is-pixel"
            href="https://github.com/tpmoonchefryan/Joi-Simulator"
            target="_blank"
            rel="noopener noreferrer"
            data-v5-github-link="true"
          >
            <span class="v5-set-github-lead">
              ${renderGithubPixelIconSvg(settings.skin)}
              <span class="v5-set-github-copy">
                <strong>GitHub 开源仓库 · Joi-Simulator</strong>
                <span>Code MIT · Original assets CC BY-NC-SA 4.0</span>
              </span>
            </span>
            <span class="v5-set-github-arrow">${renderForwardArrowPixelIconSvg(settings.skin)}</span>
          </a>
          <div class="v5-set-brand-foot">
            <strong>轴伊模拟器 · JOI SIMULATOR</strong>
            <span>每晚 22:00 · 直播间回忆充电企划</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderHowtoModal(skin: CardSkin = 'library'): string {
  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet v5-howto-sheet is-pixel is-${skin}" role="dialog" aria-modal="true" data-v5-howto-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">${renderBookSkinPixelIconSvg()}<span>玩法说明 · 22:00 充电迎战现实</span></div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="close-modal" aria-label="关闭玩法说明"><span class="v5-orb-inner">${renderClosePixelIconSvg(skin)}</span></button>
        </div>
        <div class="battle-sheet-block is-pixel">
          <span class="battle-sheet-kicker">1. 深夜直播充能 ⇄ 白天迎战现实困难</span>
          <div>在 22:00 演播间选定 6 张故事回忆与最多 2 件外设后出发；战斗由轴芯独自在现实场景迎战首领，关键爆发与珍藏时刻将浮现 22:00 直播间回忆闪回。</div>
        </div>
        <div class="battle-sheet-block is-pixel">
          <span class="battle-sheet-kicker">2. 自由换位与战后两步补给</span>
          <div>在工坊可通过拖拽或方向键调整 1→6 号位顺序，轻点卡牌查看原话出处与 B 站跳转核对；战败可零惩罚调序重战，或回到上一晚演播间重挑补给与外设。</div>
        </div>
      </div>
    </div>
  `;
}

export function renderCardDetailDrawer(params: {
  cardId: BattleCardId;
  upgradeCount: number;
  allowSwapSelect?: boolean;
  nextBossContext?: { bossId: BossId; floor: number } | null;
  skin?: CardSkin;
}): string {
  const card = BATTLE_CARD_BY_ID[params.cardId];
  if (!card) return '';
  const skin: CardSkin = params.skin || 'library';
  const jump = getBilibiliJumpInfo(card);
  const effDmg = card.baseDmg + params.upgradeCount * UPGRADE_DELTA;
  const bossPeek = params.nextBossContext ? BOSSES[params.nextBossContext.bossId] : null;
  const bossCfg = params.nextBossContext ? getFloorBossConfig(params.nextBossContext.floor, params.nextBossContext.bossId) : null;

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet-stack">
        ${
          bossPeek && bossCfg && params.nextBossContext
            ? `
              <div class="v5-s4-boss-peek-card is-pixel is-${skin}">
                <div class="v5-s4-boss-peek-top">
                  <img class="v5-pixel-svg v5-s4-peek-boss-svg" src="${escapeHtml(getBossSpriteUrl(params.nextBossContext.bossId))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
                  <span class="v5-rule-pill is-pixel is-blue">下场现实困难</span>
                  <strong>《${escapeHtml(bossPeek.name)}》</strong>
                  <span class="v5-s4-peek-hp">${bossCfg.maxHp} HP</span>
                </div>
                <div class="v5-s4-boss-peek-rule">${renderWarnPixelIconSvg()}<span>${escapeHtml(bossPeek.passiveTitle)}：${escapeHtml(bossPeek.prepHint)}</span></div>
              </div>
            `
            : ''
        }
        <div class="battle-sheet v5-detail-sheet is-pixel is-${skin}" role="dialog" aria-modal="true" data-battle-detail-sheet="true">
          <div class="battle-sheet-header">
            <div class="v5-detail-head-meta">
              <div class="v5-detail-title-row">
                <span class="battle-tag-badge is-pixel" data-route="${escapeHtml(card.archetype)}">${renderRoutePixelGlyphSvg(card.archetype)}<span>${escapeHtml(ARCH_BADGE_SHORT[card.archetype])}</span></span>
                <div class="battle-sheet-title">${escapeHtml(card.fullTitle)}</div>
              </div>
              <div class="v5-detail-sub-row">
                基础输出 ${effDmg}${params.upgradeCount > 0 ? ` (+${params.upgradeCount * UPGRADE_DELTA})` : ''} · 定位：${escapeHtml(card.roleLabel)} · 主题：${card.skin === 'flowers' ? 'Flowers 花坊阁楼' : 'Library 深夜书房'}
              </div>
            </div>
            <button type="button" class="v5-orb-btn is-pixel" data-v5-action="close-modal" aria-label="关闭详情"><span class="v5-orb-inner">${renderClosePixelIconSvg(skin)}</span></button>
          </div>

          <div class="v5-card-art-thumb is-pixel">
            <img class="v5-pixel-svg" src="${escapeHtml(getCardArtUrl(card.id))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
          </div>

          <div class="battle-sheet-block is-pixel is-quote">
            <span class="battle-sheet-kicker">✦ 直播片段 · 22:00 演播间回忆</span>
            <div>${escapeHtml(card.summary)}</div>
            <div class="battle-quote-bubble is-pixel">
              <div class="battle-quote-text">“${escapeHtml(card.verbatim_quote)}”</div>
            </div>
            <div class="battle-quote-footer">
              ${
                jump.allowed
                  ? `<a class="battle-jump-link is-pixel" href="${escapeHtml(jump.url)}" target="_blank" rel="noopener noreferrer">${renderClapperJumpPixelIconSvg()}<span>前往 B 站空降核对 (${escapeHtml(jump.hms)})</span></a>`
                  : ''
              }
              <span>${escapeHtml(card.episode_date)} · ${escapeHtml(BATTLE_DISCLAIMER_NOTE)}</span>
            </div>
          </div>

          <div class="battle-sheet-block is-pixel is-danmaku">
            <span class="battle-sheet-kicker is-cyan">${renderRoutePixelGlyphSvg('barrage')}<span>直播间近窗弹幕</span></span>
            ${card.danmaku
              .map((dm) => `<div>弹幕：「${escapeHtml(dm.text)}」 <span class="v5-dm-ts">(${escapeHtml(dm.timestampHms)})</span></div>`)
              .join('')}
          </div>

          <div class="battle-sheet-block is-pixel is-effect">
            <span class="battle-sheet-kicker">${renderPixelBottleShieldPipSvg()}<span>战斗效果与连携说明</span></span>
            <div>${escapeHtml(card.effectDetail)}</div>
          </div>

          ${
            params.allowSwapSelect
              ? `
                <div class="battle-cta-row is-dual is-pixel">
                  <button type="button" class="v5-cta-secondary is-pixel" data-v5-action="close-modal">返回</button>
                  <button type="button" class="v5-cta-primary is-pixel" data-v5-action="arm-swap-from-detail" data-card-id="${escapeHtml(card.id)}">设为待换入卡（点槽替换）</button>
                </div>
              `
              : `<button type="button" class="v5-cta-primary is-pixel" data-v5-action="close-modal">返回</button>`
          }
        </div>
      </div>
    </div>
  `;
}

export function renderDeviceDetailModal(params: {
  deviceId: DeviceId;
  equippedDevices?: readonly DeviceId[];
  skin?: CardSkin;
}): string {
  const dev = DEVICES[params.deviceId];
  if (!dev) return '';
  const skin: CardSkin = params.skin || 'library';
  const equippedDevices = params.equippedDevices || [];
  const tag = DEVICE_PIXEL_TAG[params.deviceId];
  const tagGlyph = tag.route ? renderRoutePixelGlyphSvg(tag.route) : renderMixerPixelIconSvg(skin);
  const slotNum = equippedDevices.indexOf(params.deviceId);

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet v5-device-sheet is-pixel is-${skin}" data-route="${escapeHtml(tag.route || 'hybrid')}" role="dialog" aria-modal="true" data-v5-device-sheet="true">
        <div class="battle-sheet-header">
          <div class="v5-device-modal-head">
            <div class="v5-device-modal-icon is-pixel">${renderDeviceSprite(params.deviceId, 'v5-device-modal-svg')}</div>
            <div class="v5-detail-head-meta">
              <div class="v5-detail-title-row">
                <div class="battle-sheet-title">${escapeHtml(dev.name)}</div>
              </div>
              <div class="v5-device-modal-badges">
                <span class="v5-codex-dev-badge is-pixel">${tagGlyph}<span>${escapeHtml(tag.text)}</span></span>
                ${slotNum >= 0 ? `<span class="v5-gold-pill is-pixel">✓ 已装备于外设槽 #${slotNum + 1}</span>` : ''}
              </div>
            </div>
          </div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="close-modal" aria-label="关闭外设详情"><span class="v5-orb-inner">${renderClosePixelIconSvg(skin)}</span></button>
        </div>

        <div class="battle-sheet-block is-pixel is-effect">
          <span class="battle-sheet-kicker">${renderMixerPixelIconSvg(skin)}<span>具体战斗效果</span></span>
          <div class="v5-device-rule-full">${escapeHtml(dev.ruleText)}</div>
        </div>

        <div class="battle-sheet-block is-pixel is-danmaku">
          <span class="battle-sheet-kicker is-cyan">${renderPixelBottleShieldPipSvg()}<span>排阵与流派配合提示</span></span>
          <div>${escapeHtml(DEVICE_SYNERGY_TIP[params.deviceId])}</div>
        </div>

        ${
          equippedDevices.length > 0
            ? `
              <div class="battle-sheet-block is-pixel is-equipped-compare">
                <span class="battle-sheet-kicker">✦ 当前已装备外设（${equippedDevices.length} / 2）</span>
                <div class="v5-device-compare-list">
                  ${equippedDevices
                    .map((eqId, idx) => {
                      const eq = DEVICES[eqId];
                      return `
                        <div class="v5-device-compare-row is-pixel ${eqId === params.deviceId ? 'is-same' : ''}">
                          ${renderDeviceSprite(eqId, 'v5-device-compare-svg')}
                          <div class="v5-device-compare-copy">
                            <strong>槽位 #${idx + 1} · ${escapeHtml(eq.name.replace(/（.*）/, ''))}${eqId === params.deviceId ? '（当前查看）' : ''}</strong>
                            <span>${escapeHtml(eq.ruleText)}</span>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
            : ''
        }

        <button type="button" class="v5-px-single-cta-btn" data-v5-action="close-modal">
          ${renderPixelArcadeSingleCtaSvg(skin)}
          <span class="v5-cta-copy-center">
            <strong>知道了 · 返回</strong>
            <span>CONFIRM DEVICE</span>
          </span>
        </button>
      </div>
    </div>
  `;
}

export function renderBossIntelModal(
  bossId: BossId,
  floor: number,
  formation?: readonly BattleCardId[],
  skin: CardSkin = 'library',
  devices: readonly DeviceId[] = []
): string {
  const boss = BOSSES[bossId];
  const bMeta = BOSS_STAGE_META[bossId];
  const cfg = getFloorBossConfig(floor, bossId);
  const counterOk = isBossCounterReady(bossId, formation, devices);

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet v5-boss-intel-modal is-pixel is-${skin}" data-boss-tier="${escapeHtml(boss.tier)}" role="dialog" aria-modal="true" data-v5-boss-sheet="true">
        <div class="battle-sheet-header">
          <div class="v5-boss-modal-head-left">
            <div class="battle-sheet-title">✴ 本场首领情报档案</div>
            <span class="v5-rule-pill is-pixel is-blue">现实爬塔 · 第 ${floor} 层</span>
          </div>
          <button type="button" class="v5-orb-btn is-pixel" data-v5-action="close-modal" aria-label="关闭首领档案"><span class="v5-orb-inner">${renderClosePixelIconSvg(skin)}</span></button>
        </div>

        <div class="v5-boss-starfield is-pixel is-${skin}">
          <img class="v5-pixel-svg v5-boss-modal-sprite" data-asset-slot="bossBannerSlot" src="${escapeHtml(getBossSpriteUrl(bossId))}" alt="${escapeHtml(boss.name)}" decoding="async" draggable="false" />
        </div>

        <div class="v5-boss-modal-name">${escapeHtml(boss.name)}</div>
        <div class="v5-boss-stat-pills">
          <span class="v5-boss-stat-chip is-pixel is-tier-pill" data-boss-tier="${escapeHtml(boss.tier)}">${escapeHtml(bMeta.tierBadge)}</span>
          <span class="v5-boss-stat-chip is-pixel is-blue">血量 ${cfg.maxHp}</span>
          <span class="v5-boss-stat-chip is-pixel is-purple">限制 2 轮</span>
          <span class="v5-boss-stat-chip is-pixel is-slate">护甲：${cfg.armorThreshold !== null ? `>${cfg.armorThreshold}` : '无'}</span>
        </div>

        <div class="v5-boss-warn-box is-pixel">
          <strong>▲ 专属机制：${escapeHtml(boss.passiveTitle)}</strong>
          <div>${escapeHtml(boss.passiveRule.replace(/[❄️💧]/gu, ''))}</div>
        </div>

        ${
          !formation || formation.length === 0
            ? `
        <div class="v5-boss-counter-box is-pixel is-ok">
          <strong>✦ 针对策略与破局建议</strong>
          <div>${escapeHtml(boss.prepHint.replace(/[❄️💧]/gu, ''))}</div>
        </div>
        `
            : `
        <div class="v5-boss-counter-box is-pixel ${counterOk ? 'is-ok' : 'is-warn'}">
          <strong>${counterOk ? '✓ 当前排阵已具备克制手段' : '⚠ 当前排阵尚缺针对组件'}</strong>
          <div>${escapeHtml(boss.prepHint.replace(/[❄️💧]/gu, ''))}</div>
        </div>
        `
        }

        ${
          devices.length > 0
            ? `
              <div class="battle-sheet-block is-pixel is-equipped-compare">
                <span class="battle-sheet-kicker">✦ 本场已携演播台外设</span>
                <div class="v5-device-compare-list">
                  ${devices
                    .map(
                      (did, idx) => `
                        <div class="v5-device-compare-row is-pixel">
                          ${renderDeviceSprite(did, 'v5-device-compare-svg')}
                          <div class="v5-device-compare-copy">
                            <strong>外设 #${idx + 1} · ${escapeHtml(DEVICES[did].name.replace(/（.*）/, ''))}</strong>
                            <span>${escapeHtml(DEVICES[did].ruleText)}</span>
                          </div>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              </div>
            `
            : ''
        }

        <button type="button" class="v5-px-single-cta-btn" data-v5-action="close-modal">
          ${renderPixelArcadeSingleCtaSvg(skin)}
          <span class="v5-cta-copy-center">
            <strong>知道了 · 返回${formation ? '当前界面' : ''}</strong>
            <span>CONFIRM INTEL</span>
          </span>
        </button>
      </div>
    </div>
  `;
}
