#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const CARDS_JSON_PATH = path.join(REPO_ROOT, 'data', 'curated', 'cards_186_v5.json');
const OUT_TS_PATH = path.join(REPO_ROOT, 'web', 'src', 'battle', 'v5CardVfxCatalog.ts');

const ALL_PROPS = [
  'shopping_cart',
  'folding_fan',
  'unicycle_alarm',
  'gear_notebook',
  'hourglass_wave',
  'ed_filmstrip',
  'glow_wardrobe',
  'layer_moon',
  'frost_badge',
  'laugh_button',
  'stage_spotlight',
  'aqua_bottle',
  'barber_scissors',
  'sleep_cloud',
  'mosaic_block',
  'delivery_box',
  'elevator_door',
  'plush_pile',
  'heart_popup',
  'cut_404_frame',
  'wax_contract',
  'suitcase_tag',
  'spider_alert',
  'polaroid_album',
  'soup_dove',
  'cactus_glove',
  'red_flag_sweat',
  'walkie_talkie',
  'devil_mic',
  'volt_mic',
  'spire_cards',
  'magnifier_lens',
  'topaz_gem',
  'empty_cartridge',
  'bedside_phone',
  'thermo_map',
  'gravity_boot',
  'zero_stamp',
  'cape_mask',
  'sealed_ballot',
  'carrot_track',
  'torn_calendar',
  'headphone_wave',
  'pedometer_shoe',
  'yogurt_lid',
  'streetlamp_bm',
  'spicy_latiao',
  'bow_badge',
  'price_chart',
  'vintage_radio',
  'fryer_takeout',
  'bass_podium',
  'hotel_keycard',
  'quill_mask',
  'sauce_jar',
  'ban_sign',
  'coin_mountain',
  'shield_check',
  'feather_scroll',
  'tarot_stars',
  'dumpling_dip',
  'blue_keycaps',
  'alchemy_pot',
  'beef_greatsword',
  'hotpot_cart',
  'd20_dice',
  'lotus_alien',
  'puffed_chips',
  'stone_tower',
  'steamer_bun',
  'egg_tart',
  'hk_taxi',
  'twin_bell_clock',
  'green_owl',
  'rotary_phone',
  'opera_masks',
  'rainbow_voice_mic',
  'coffee_cup',
  'firework_burst',
  'game_pad',
  'danmaku_cloud',
];

const PROP_MATCHERS = [
  { test: /牛肉干|青铜大剑/, prop: 'beef_greatsword', tag: '青铜肉干斩' },
  { test: /香港的士|的士|出租车/, prop: 'hk_taxi', tag: '港风飞驰' },
  { test: /猫头鹰|多邻国/, prop: 'green_owl', tag: '连胜焰击' },
  { test: /一黑一白|戏曲面具|变脸|变色/, prop: 'opera_masks', tag: '双面戏曲' },
  { test: /特卖|购物车|拍卖|五百价牌/, prop: 'shopping_cart', tag: '折扣暴击' },
  { test: /独轮车|警报/, prop: 'unicycle_alarm', tag: '独轮警报' },
  { test: /404|时间轴|剪辑|幻灯片/, prop: 'cut_404_frame', tag: '高光切帧' },
  { test: /罐头笑声|红钮|红色大按钮/, prop: 'laugh_button', tag: '爆笑红钮' },
  { test: /垂丝|蜘蛛|惊魂/, prop: 'spider_alert', tag: '垂丝惊魂' },
  { test: /辣椒|辣条|炸鸡|烤肠|薄炸豆皮/, prop: 'spicy_latiao', tag: '香辣连击' },
  { test: /水饺|饺子/, prop: 'dumpling_dip', tag: '双料汤击' },
  { test: /青轴|键帽|快捷键/, prop: 'blue_keycaps', tag: '青轴连敲' },
  { test: /炼金|坩埚|兑换码/, prop: 'alchemy_pot', tag: '炼金沸腾' },
  { test: /鸳鸯火锅|火锅/, prop: 'hotpot_cart', tag: '沸锅滚烫' },
  { test: /骰子|桌游/, prop: 'd20_dice', tag: '幸运投掷' },
  { test: /莲藕|外星/, prop: 'lotus_alien', tag: '奇思天降' },
  { test: /薯片|膨胀/, prop: 'puffed_chips', tag: '高压膨爆' },
  { test: /石阶微缩高塔|爬塔|高塔/, prop: 'stone_tower', tag: '登塔破境' },
  { test: /竹蒸笼|花卷/, prop: 'steamer_bun', tag: '热气破阵' },
  { test: /蛋挞|草莓小蛋糕/, prop: 'egg_tart', tag: '甜品暴击' },
  { test: /螺旋线座机|座机/, prop: 'rotary_phone', tag: '回拨专线' },
  { test: /变声器|仙乐/, prop: 'rainbow_voice_mic', tag: '彩虹声浪' },
  { test: /赛马场|大萝卜|马娘/, prop: 'carrot_track', tag: '萝卜奔袭' },
  { test: /折扇|吐槽扇|相声|装傻/, prop: 'folding_fan', tag: '折扇拆台' },
  { test: /笔记本|齿轮|手账|账本/, prop: 'gear_notebook', tag: '齿轮手账' },
  { test: /沙漏|加载|停顿/, prop: 'hourglass_wave', tag: '倍速沙漏' },
  { test: /ED|胶片|字幕|录像带/, prop: 'ed_filmstrip', tag: '片尾胶片' },
  { test: /衣柜|新衣|换装|衣袖/, prop: 'glow_wardrobe', tag: '衣橱闪光' },
  { test: /图层|圆月|月饼|月亮|混合模式|中秋/, prop: 'layer_moon', tag: '图层月辉' },
  { test: /冷面|冰霜|空调|降温|早八/, prop: 'frost_badge', tag: '冷气凝霜' },
  { test: /脱口秀|聚光|舞台|探照灯|幕布/, prop: 'stage_spotlight', tag: '聚光灯束' },
  { test: /水瓶|矿泉|花洒|洗衣桶|洗涤/, prop: 'aqua_bottle', tag: '拧瓶共鸣' },
  { test: /剪刀|理发|裁剪|小票/, prop: 'barber_scissors', tag: '双刃裁剪' },
  { test: /睡帽|云朵|被窝|枕头|棉被/, prop: 'sleep_cloud', tag: '软绵云梦' },
  { test: /马赛克|高糊/, prop: 'mosaic_block', tag: '像素糊屏' },
  { test: /外卖保温箱|快递纸箱|纸箱/, prop: 'delivery_box', tag: '快递空投' },
  { test: /电梯|楼梯/, prop: 'elevator_door', tag: '楼层跃迁' },
  { test: /毛绒|玩偶|团子|猫耳|幼年/, prop: 'plush_pile', tag: '团子护卫' },
  { test: /爱心|心动|小礼盒|表白/, prop: 'heart_popup', tag: '心动弹窗' },
  { test: /封蜡|合同|羊皮|准考证/, prop: 'wax_contract', tag: '火漆契约' },
  { test: /机场|拉杆箱|演唱会门票|高铁票/, prop: 'suitcase_tag', tag: '远行箱包' },
  { test: /相册|拍立得|相框/, prop: 'polaroid_album', tag: '记忆显影' },
  { test: /汤碗|白鸽|疙瘩汤|沙拉|饭碗/, prop: 'soup_dove', tag: '热汤迷音' },
  { test: /仙人掌|拳套|沙包/, prop: 'cactus_glove', tag: '重拳出击' },
  { test: /小红旗|冒汗|找补/, prop: 'red_flag_sweat', tag: '急忙找补' },
  { test: /语音条|对讲机|传声|高音喇叭/, prop: 'walkie_talkie', tag: '频段传声' },
  { test: /恶魔角|坏笑|吐槽麦/, prop: 'devil_mic', tag: '毒舌声波' },
  { test: /电弧|闪电|充电线|电闸/, prop: 'volt_mic', tag: '高压电弧' },
  { test: /塔罗|卡牌|卡垫|球星卡/, prop: 'spire_cards', tag: '命运飞牌' },
  { test: /放大镜|侦探|验货|参考文献/, prop: 'magnifier_lens', tag: '锐利聚焦' },
  { test: /托帕石|宝石/, prop: 'topaz_gem', tag: '琥珀折射' },
  { test: /游戏卡|收纳盒|卡带/, prop: 'empty_cartridge', tag: '遗失卡带' },
  { test: /手机|微信|群聊|气泡|二维码|自介/, prop: 'bedside_phone', tag: '屏幕闪回' },
  { test: /温度计|气象|感冒|湿度/, prop: 'thermo_map', tag: '温差冲击' },
  { test: /脚印|重力|跑鞋|人字拖/, prop: 'gravity_boot', tag: '踏步重击' },
  { test: /薪资|归零|印章|红签/, prop: 'zero_stamp', tag: '盖章定音' },
  { test: /披风|面具/, prop: 'cape_mask', tag: '双面幻影' },
  { test: /意见箱|封条|贴吧/, prop: 'sealed_ballot', tag: '封条回弹' },
  { test: /日历|截止|周表|排班|倒计时/, prop: 'torn_calendar', tag: '撕页破局' },
  { test: /耳机|波形|音符|调音|鉴声/, prop: 'headphone_wave', tag: '声纹律动' },
  { test: /计步|鞋|平移|沙坑/, prop: 'pedometer_shoe', tag: '步频连踏' },
  { test: /酸奶|旋盖|鲜橙|水蜜桃/, prop: 'yogurt_lid', tag: '旋盖溅射' },
  { test: /路灯|书签|时间轴/, prop: 'streetlamp_bm', tag: '夜灯坐标' },
  { test: /蝴蝶结|吧唧|徽章|痛包/, prop: 'bow_badge', tag: '痛包徽章' },
  { test: /折线图|涨价|经济学/, prop: 'price_chart', tag: '行情飙升' },
  { test: /收音机|故事书|复古电视/, prop: 'vintage_radio', tag: '夜播电波' },
  { test: /空气炸锅|外卖袋|早餐盘/, prop: 'fryer_takeout', tag: '深夜热餐' },
  { test: /贝斯|吉他|领奖台/, prop: 'bass_podium', tag: '低音轰鸣' },
  { test: /房卡|钥匙/, prop: 'hotel_keycard', tag: '房卡刷盾' },
  { test: /试卷|课本|作业|涂鸦/, prop: 'quill_mask', tag: '考卷飞刃' },
  { test: /香菇酱|腐乳|蘸料/, prop: 'sauce_jar', tag: '下饭绝招' },
  { test: /禁止|禁行|路牌/, prop: 'ban_sign', tag: '禁行反制' },
  { test: /硬币|美元|五百/, prop: 'coin_mountain', tag: '金雨倾泻' },
  { test: /盾|安全|满勤/, prop: 'shield_check', tag: '铁壁守望' },
  { test: /羽毛笔|书信/, prop: 'feather_scroll', tag: '锐评落笔' },
  { test: /闹钟|时钟|挂钟|秒表/, prop: 'twin_bell_clock', tag: '整点鸣钟' },
  { test: /奶茶|咖啡|柚子茶|冰块/, prop: 'coffee_cup', tag: '提神续杯' },
  { test: /烟花|星光|闪烁|绽放/, prop: 'firework_burst', tag: '夜空烟花' },
  { test: /手柄|掌机|游戏/, prop: 'game_pad', tag: '连招破防' },
  { test: /弹幕|名牌|问号|哈哈/, prop: 'danmaku_cloud', tag: '满屏弹雨' },
];

const WEAPON_KINDS = [
  'rapid_rail_stream',
  'fan_card_barrage',
  'helix_echo_ribbons',
  'resonance_mandala_arc',
  'prism_hyper_lance',
  'orbital_comet_drop',
  'zig_volt_lightning',
  'scissor_x_cleave',
  'glacial_spear_counter',
  'supernova_crystal_burst',
];

const IMPACT_KINDS = [
  'starburst_8',
  'hex_shatter',
  'sonic_ripples',
  'cross_slash_x',
  'danmaku_firework',
  'crown_nova',
];

const TRAJECTORIES = ['high_arc', 'twin_helix', 'low_skimmer', 'zig_bolt', 'spiral_converge'];

const ARCH_SWATCHES = {
  barrage: [
    ['#67E8F9', '#22D3EE'],
    ['#7DD3FC', '#38BDF8'],
    ['#5EEAD4', '#2DD4BF'],
    ['#A5F3FC', '#F472B6'],
  ],
  echo: [
    ['#D8B4FE', '#A855F7'],
    ['#C4B5FD', '#8B5CF6'],
    ['#F0ABFC', '#C084FC'],
    ['#E9D5FF', '#60A5FA'],
  ],
  amp: [
    ['#FDE047', '#F59E0B'],
    ['#FED7AA', '#FB923C'],
    ['#FEF08A', '#F472B6'],
    ['#FDBA74', '#EF4444'],
  ],
  guard: [
    ['#93C5FD', '#3B82F6'],
    ['#A5F3FC', '#0EA5E9'],
    ['#BAE6FD', '#818CF8'],
    ['#E0F2FE', '#22D3EE'],
  ],
};

function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function preferredWeaponsForCard(card) {
  const m = card.mechanics || {};
  if (m.barrageEffect?.finisherShots) return ['fan_card_barrage', 'supernova_crystal_burst', 'rapid_rail_stream', 'zig_volt_lightning'];
  if (card.archetype === 'barrage' || m.barrageEffect?.shots) return ['rapid_rail_stream', 'fan_card_barrage', 'zig_volt_lightning', 'scissor_x_cleave'];
  if (m.echoEffect?.finisherPerEcho) return ['resonance_mandala_arc', 'supernova_crystal_burst', 'helix_echo_ribbons', 'prism_hyper_lance'];
  if (card.archetype === 'echo' || m.echoEffect?.target) return ['helix_echo_ribbons', 'resonance_mandala_arc', 'scissor_x_cleave', 'fan_card_barrage'];
  if (m.onMain?.highlightMult || card.rarity === 'high') {
    return card.archetype === 'guard'
      ? ['glacial_spear_counter', 'supernova_crystal_burst', 'prism_hyper_lance', 'scissor_x_cleave']
      : ['prism_hyper_lance', 'orbital_comet_drop', 'supernova_crystal_burst', 'zig_volt_lightning'];
  }
  if (card.archetype === 'amp') return ['orbital_comet_drop', 'prism_hyper_lance', 'zig_volt_lightning', 'resonance_mandala_arc'];
  if (m.guardEffect?.burstConsume || m.guardEffect?.passiveReflectOnBossBlock) {
    return ['glacial_spear_counter', 'scissor_x_cleave', 'supernova_crystal_burst', 'resonance_mandala_arc'];
  }
  return ['glacial_spear_counter', 'scissor_x_cleave', 'orbital_comet_drop', 'helix_echo_ribbons'];
}

function defaultArchSecondaryProp(archetype, hash) {
  const pool =
    archetype === 'barrage'
      ? ['danmaku_cloud', 'folding_fan', 'headphone_wave', 'game_pad', 'frost_badge', 'firework_burst']
      : archetype === 'echo'
        ? ['hourglass_wave', 'ed_filmstrip', 'gear_notebook', 'headphone_wave', 'topaz_gem', 'polaroid_album']
        : archetype === 'amp'
          ? ['topaz_gem', 'volt_mic', 'stage_spotlight', 'firework_burst', 'coin_mountain', 'twin_bell_clock']
          : ['shield_check', 'aqua_bottle', 'frost_badge', 'hotel_keycard', 'ban_sign', 'plush_pile'];
  return pool[hash % pool.length];
}

function buildCatalog() {
  const raw = JSON.parse(fs.readFileSync(CARDS_JSON_PATH, 'utf8'));
  const cards = raw.cards;
  const usedVisualTuples = new Set();
  const entries = {};

  for (const card of cards) {
    const corpus = `${card.scenePropHint || ''} ${card.shortName || ''} ${card.fullTitle || ''}`;
    const matches = [];
    for (const r of PROP_MATCHERS) {
      if (r.test.test(corpus)) matches.push(r);
    }

    const hash = fnv1a(`${card.shortName}|${card.scenePropHint}|${card.archetype}`);
    const primaryMatch = matches[0] || {
      prop: ALL_PROPS[hash % ALL_PROPS.length],
      tag: card.roleLabel || '回忆共鸣',
    };
    const primaryProp = primaryMatch.prop;
    const baseSecondaryProp =
      matches.find((m) => m.prop !== primaryProp)?.prop || defaultArchSecondaryProp(card.archetype, hash);
    const calloutTag = `${card.isIcebreak ? '❄' : '✦'}${primaryMatch.tag}`;

    const weaponsPref = preferredWeaponsForCard(card);
    const swatches = ARCH_SWATCHES[card.archetype];
    const baseWeaponIdx = hash % weaponsPref.length;
    const baseImpactIdx = (hash >>> 3) % IMPACT_KINDS.length;
    const baseTrajIdx = (hash >>> 6) % TRAJECTORIES.length;
    const baseSwatchIdx = ((hash >>> 9) + (card.skin === 'flowers' ? 1 : 0)) % swatches.length;

    let chosen = null;
    // Deterministically explore unique pure visual combinations WITHOUT using card.id anywhere in tuple key
    outer: for (let sAttempt = 0; sAttempt < ALL_PROPS.length; sAttempt++) {
      const secondaryProp = sAttempt === 0 ? baseSecondaryProp : ALL_PROPS[(hash + sAttempt * 7) % ALL_PROPS.length];
      if (secondaryProp === primaryProp && ALL_PROPS.length > 1) continue;
      for (let wOff = 0; wOff < weaponsPref.length; wOff++) {
        const weaponSvgKind = weaponsPref[(baseWeaponIdx + wOff) % weaponsPref.length];
        for (let iOff = 0; iOff < IMPACT_KINDS.length; iOff++) {
          const impactCrestKind = IMPACT_KINDS[(baseImpactIdx + iOff) % IMPACT_KINDS.length];
          for (let tOff = 0; tOff < TRAJECTORIES.length; tOff++) {
            const trajectory = TRAJECTORIES[(baseTrajIdx + tOff) % TRAJECTORIES.length];
            for (let cOff = 0; cOff < swatches.length; cOff++) {
              const [primaryHex, secondaryHex] = swatches[(baseSwatchIdx + cOff) % swatches.length];
              const visualTuple = `${primaryProp}|${secondaryProp}|${weaponSvgKind}|${impactCrestKind}|${trajectory}|${primaryHex}`;
              if (!usedVisualTuples.has(visualTuple)) {
                usedVisualTuples.add(visualTuple);
                const hasScreenFlare = Boolean(
                  card.rarity === 'high' ||
                    card.mechanics?.onMain?.highlightMult ||
                    card.mechanics?.barrageEffect?.finisherShots ||
                    card.mechanics?.echoEffect?.finisherPerEcho ||
                    card.mechanics?.guardEffect?.burstConsume
                );
                const showMode = hasScreenFlare
                  ? 'signature_drop'
                  : card.archetype === 'amp'
                    ? 'amp_empower'
                    : card.archetype === 'guard'
                      ? 'guard_aegis'
                      : card.archetype === 'echo'
                        ? 'echo_rewind'
                        : 'barrage_stream';
                chosen = {
                  primaryProp,
                  secondaryProp,
                  weaponSvgKind,
                  impactCrestKind,
                  trajectory,
                  showMode,
                  primaryHex,
                  secondaryHex,
                  calloutTag,
                  projectileCount:
                    weaponSvgKind === 'fan_card_barrage'
                      ? 6
                      : weaponSvgKind === 'rapid_rail_stream'
                        ? Math.max(4, (card.mechanics?.barrageEffect?.shots || 2) + 2)
                        : weaponSvgKind === 'supernova_crystal_burst'
                          ? 5
                          : 3 + (hash % 3),
                  spinDeg: ((hash % 2 === 0 ? 1 : -1) * (110 + (hash % 220))),
                  arcBendPx: ((hash & 1) === 0 ? -1 : 1) * (20 + (hash % 34)),
                  hasScreenFlare,
                };
                break outer;
              }
            }
          }
        }
      }
    }

    if (!chosen) {
      throw new Error(`Unable to allocate unique pure visual VFX tuple for ${card.id}`);
    }
    entries[card.id] = chosen;
  }

  return { entries, total: cards.length, uniqueVisualTuples: usedVisualTuples.size };
}

function renderCatalogTs(entries) {
  return `// AUTO-GENERATED BY scripts/build_v5_card_vfx_catalog.mjs — DO NOT HAND-EDIT MAPPING TABLE.
// Note: Does NOT import v5Assets.ts so Node native battleEngine tests run without Vite import.meta.glob.

export type VfxPropId =
${ALL_PROPS.map((p) => `  | '${p}'`).join('\n')};

export type WeaponSvgKind =
${WEAPON_KINDS.map((w) => `  | '${w}'`).join('\n')};

export type ImpactCrestKind =
${IMPACT_KINDS.map((k) => `  | '${k}'`).join('\n')};

export type VfxTrajectoryKind = 'high_arc' | 'twin_helix' | 'low_skimmer' | 'zig_bolt' | 'spiral_converge';

export type VfxShowMode = 'amp_empower' | 'guard_aegis' | 'echo_rewind' | 'signature_drop' | 'barrage_stream';

export interface CardSpecificVfxSpec {
  primaryProp: VfxPropId;
  secondaryProp: VfxPropId;
  weaponSvgKind: WeaponSvgKind;
  impactCrestKind: ImpactCrestKind;
  trajectory: VfxTrajectoryKind;
  showMode: VfxShowMode;
  primaryHex: string;
  secondaryHex: string;
  calloutTag: string;
  projectileCount: number;
  spinDeg: number;
  arcBendPx: number;
  hasScreenFlare: boolean;
}

export const CARD_VFX_CATALOG: Readonly<Record<string, CardSpecificVfxSpec>> = ${JSON.stringify(entries, null, 2)} as const;

export function getCardVisualTupleKey(spec: CardSpecificVfxSpec): string {
  return \`\${spec.primaryProp}|\${spec.secondaryProp}|\${spec.weaponSvgKind}|\${spec.impactCrestKind}|\${spec.trajectory}|\${spec.primaryHex}\`;
}

export function renderVfxPropSvg(propId: VfxPropId, c1: string, c2: string): string {
  switch (propId) {
    case 'shopping_cart':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M4 6h3l2.4 10h11l2.6-7H8.5" fill="none" stroke="#FFF9E6" stroke-width="1.8" stroke-linejoin="round"/><rect x="10.5" y="10" width="9" height="4.5" rx="1" fill="\${c2}" stroke="\${c1}" stroke-width="1"/><circle cx="11" cy="20.5" r="2" fill="#FDE047"/><circle cx="19" cy="20.5" r="2" fill="#FDE047"/></svg>\`;
    case 'folding_fan':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 21L4 10A14 14 0 0 1 24 10Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M14 21L9 8M14 21V6M14 21L19 8" stroke="\${c1}" stroke-width="1.2"/></svg>\`;
    case 'unicycle_alarm':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="18" r="6.2" fill="none" stroke="\${c1}" stroke-width="2"/><path d="M14 18V7M10 7h8" stroke="#FFF9E6" stroke-width="1.8" stroke-linecap="round"/><polygon points="22,4 25,8 21,9" fill="#FB7185"/></svg>\`;
    case 'gear_notebook':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="4" width="13" height="19" rx="2" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.4"/><line x1="8" y1="9" x2="15" y2="9" stroke="#FFF9E6" stroke-width="1.3"/><circle cx="20" cy="19" r="4" fill="\${c1}" stroke="#0B1124" stroke-width="1.3"/></svg>\`;
    case 'hourglass_wave':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M7 4h14M7 24h14M8.5 4l5.5 9 5.5-9M8.5 24l5.5-9 5.5 9" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5" stroke-linejoin="round"/><circle cx="14" cy="19" r="2" fill="\${c1}"/></svg>\`;
    case 'ed_filmstrip':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="3" y="6" width="22" height="16" rx="2" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M7 9v2M7 17v2M21 9v2M21 17v2" stroke="#0B1124" stroke-width="2"/><polygon points="12,11 18,14 12,17" fill="\${c1}"/></svg>\`;
    case 'glow_wardrobe':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="3" width="18" height="22" rx="2" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><line x1="14" y1="3" x2="14" y2="25" stroke="#FFF9E6" stroke-width="1.2"/><circle cx="11.5" cy="14" r="1.2" fill="#FDE047"/><circle cx="16.5" cy="14" r="1.2" fill="#FDE047"/></svg>\`;
    case 'layer_moon':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M19 4.5A8.8 8.8 0 1 0 22.8 19A7.2 7.2 0 0 1 19 4.5Z" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.4"/><polygon points="20,6 21.5,9 24,9.5 21.5,11 20,14 18.5,11 16,9.5 18.5,9" fill="#FDE047"/></svg>\`;
    case 'frost_badge':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 2V26M3.8 8L24.2 20M24.2 8L3.8 20" stroke="\${c1}" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="14" r="3.4" fill="#FFF9E6" stroke="\${c2}" stroke-width="1.4"/></svg>\`;
    case 'laugh_button':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="4" y="16" width="20" height="7" rx="2" fill="#334155" stroke="#FFF9E6" stroke-width="1.3"/><path d="M7 16V10a7 7 0 0 1 14 0v6Z" fill="#EF4444" stroke="#FFF9E6" stroke-width="1.4"/><path d="M10 11h8" stroke="#FEE2E2" stroke-width="1.5" stroke-linecap="round"/></svg>\`;
    case 'stage_spotlight':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="14,4 25,23 3,23" fill="\${c1}" fill-opacity="0.34" stroke="\${c1}" stroke-width="1.5"/><circle cx="14" cy="5.5" r="3.2" fill="#FFF9E6" stroke="\${c2}" stroke-width="1.3"/></svg>\`;
    case 'aqua_bottle':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="11" y="2.5" width="6" height="3" rx="1" fill="#FFF9E6"/><path d="M9 8L11.5 6H16.5L19 8V22.5A2 2 0 0 1 17 24.5H11A2 2 0 0 1 9 22.5Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.4"/><line x1="9.5" y1="14" x2="18.5" y2="14" stroke="\${c1}" stroke-width="1.8"/></svg>\`;
    case 'barber_scissors':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><line x1="6" y1="6" x2="21" y2="21" stroke="#FFF9E6" stroke-width="2" stroke-linecap="round"/><line x1="22" y1="6" x2="7" y2="21" stroke="\${c1}" stroke-width="2" stroke-linecap="round"/><circle cx="7.5" cy="21" r="2.8" fill="none" stroke="\${c2}" stroke-width="1.5"/><circle cx="20.5" cy="21" r="2.8" fill="none" stroke="\${c2}" stroke-width="1.5"/></svg>\`;
    case 'sleep_cloud':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M7 20h14a4 4 0 0 0 .5-7.9A5.5 5.5 0 0 0 11 9.5 4.2 4.2 0 0 0 7 20Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.4"/><path d="M16 5h5l-4.5 4.5H22" fill="none" stroke="#FDE047" stroke-width="1.6" stroke-linecap="round"/></svg>\`;
    case 'mosaic_block':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="4" y="4" width="9" height="9" fill="\${c1}"/><rect x="15" y="4" width="9" height="9" fill="\${c2}"/><rect x="4" y="15" width="9" height="9" fill="#FFF9E6" fill-opacity="0.8"/><rect x="15" y="15" width="9" height="9" fill="\${c1}" fill-opacity="0.7"/></svg>\`;
    case 'delivery_box':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="4" y="7" width="20" height="16" rx="2" fill="#F59E0B" stroke="#FFF9E6" stroke-width="1.5"/><path d="M4 12h20M11 7v5h6V7" fill="none" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'elevator_door':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="4" width="18" height="20" rx="2" fill="#1E293B" stroke="#FFF9E6" stroke-width="1.4"/><line x1="14" y1="9" x2="14" y2="24" stroke="\${c1}" stroke-width="1.5"/><circle cx="14" cy="6.5" r="1.4" fill="#EF4444"/></svg>\`;
    case 'plush_pile':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="15" r="8.5" fill="#FEF08A" stroke="#78350F" stroke-width="1.5"/><rect x="6" y="15" width="16" height="4.5" rx="2" fill="#EA580C"/><circle cx="19" cy="6.5" r="2.8" fill="#F97316"/><path d="M21 5l2.5-1.5" stroke="#22C55E" stroke-width="1.8" stroke-linecap="round"/></svg>\`;
    case 'heart_popup':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 23.5S4.5 17.5 4.5 10.6A5 5 0 0 1 14 7.5a5 5 0 0 1 9.5 3.1C23.5 17.5 14 23.5 14 23.5Z" fill="#FB7185" stroke="#FFF9E6" stroke-width="1.5"/></svg>\`;
    case 'cut_404_frame':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="3" y="6" width="22" height="16" rx="2" fill="#1E1B4B" stroke="\${c1}" stroke-width="1.6"/><line x1="7" y1="10" x2="21" y2="18" stroke="#F43F5E" stroke-width="2"/><line x1="21" y1="10" x2="7" y2="18" stroke="#FDE047" stroke-width="2"/></svg>\`;
    case 'wax_contract':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="6" y="4" width="16" height="20" rx="2" fill="#FEF3C7" stroke="#B45309" stroke-width="1.5"/><line x1="9" y1="9" x2="19" y2="9" stroke="#78350F" stroke-width="1.4"/><circle cx="17" cy="18" r="3.4" fill="#DC2626" stroke="#FDE047" stroke-width="1"/></svg>\`;
    case 'suitcase_tag':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="6" y="8" width="16" height="15" rx="2.5" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M10 8V5h8v3" fill="none" stroke="#FFF9E6" stroke-width="1.5"/><circle cx="10" cy="24" r="1.5" fill="\${c1}"/><circle cx="18" cy="24" r="1.5" fill="\${c1}"/></svg>\`;
    case 'spider_alert':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><line x1="14" y1="1" x2="14" y2="10" stroke="#FFF9E6" stroke-width="1.2"/><circle cx="14" cy="13" r="4" fill="#1E1B4B" stroke="\${c1}" stroke-width="1.4"/><path d="M10 12L5 9M10 14L4 15M18 12L23 9M18 14L24 15" stroke="\${c1}" stroke-width="1.4"/><circle cx="22" cy="5.5" r="2.2" fill="#FACC15"/></svg>\`;
    case 'polaroid_album':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="4" width="18" height="20" rx="1.5" fill="#FFFBEB" stroke="\${c2}" stroke-width="1.5"/><rect x="7.5" y="6.5" width="13" height="11" fill="\${c2}"/><circle cx="14" cy="12" r="2.6" fill="#FDE047"/></svg>\`;
    case 'soup_dove':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M5 14h18a8 8 0 0 1-16 0Z" fill="#FFF9E6" stroke="\${c2}" stroke-width="1.4"/><path d="M10 10c0-2 2-2 2-4M14 10c0-2 2-2 2-4M18 10c0-2 2-2 2-4" fill="none" stroke="\${c1}" stroke-width="1.5" stroke-linecap="round"/></svg>\`;
    case 'cactus_glove':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="11" y="5" width="6" height="18" rx="3" fill="#22C55E" stroke="#FFF9E6" stroke-width="1.3"/><path d="M11 13H7V9M17 11h4V8" fill="none" stroke="#22C55E" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="7" r="2.6" fill="#EF4444"/></svg>\`;
    case 'red_flag_sweat':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><line x1="7" y1="4" x2="7" y2="24" stroke="#FFF9E6" stroke-width="2" stroke-linecap="round"/><polygon points="8,5 23,9 8,14" fill="#EF4444" stroke="#FFF9E6" stroke-width="1.2"/></svg>\`;
    case 'walkie_talkie':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="8" y="9" width="12" height="15" rx="2.5" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><line x1="17" y1="3" x2="17" y2="9" stroke="#FFF9E6" stroke-width="2"/><rect x="10.5" y="12" width="7" height="4" fill="\${c1}"/></svg>\`;
    case 'devil_mic':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="10" y="7" width="8" height="11" rx="4" fill="#F43F5E" stroke="#FFF9E6" stroke-width="1.4"/><polygon points="9,8 6,3 11,6" fill="#FDE047"/><polygon points="19,8 22,3 17,6" fill="#FDE047"/><path d="M14 18v6M10 24h8" stroke="#FFF9E6" stroke-width="1.6"/></svg>\`;
    case 'volt_mic':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="15,2 6,15 13,15 11,26 22,12 14,12" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.4" stroke-linejoin="round"/></svg>\`;
    case 'spire_cards':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="6" width="11" height="16" rx="2" transform="rotate(-14 10 14)" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.3"/><rect x="12" y="6" width="11" height="16" rx="2" transform="rotate(12 17 14)" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.3"/></svg>\`;
    case 'magnifier_lens':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="12" cy="12" r="6.5" fill="\${c1}" fill-opacity="0.28" stroke="#FFF9E6" stroke-width="1.8"/><line x1="17" y1="17" x2="24" y2="24" stroke="\${c2}" stroke-width="2.6" stroke-linecap="round"/></svg>\`;
    case 'topaz_gem':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="14,3 24,11 19,24 9,24 4,11" fill="#F59E0B" stroke="#FFF9E6" stroke-width="1.5"/><polygon points="14,7 20,12 14,20 8,12" fill="#FEF08A"/></svg>\`;
    case 'empty_cartridge':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M6 5h14l2 2v16H6Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><rect x="9" y="10" width="10" height="8" rx="1" fill="#0B1124" stroke="\${c1}" stroke-width="1"/></svg>\`;
    case 'bedside_phone':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="7" y="3" width="14" height="22" rx="2.5" fill="#1E293B" stroke="#FFF9E6" stroke-width="1.5"/><rect x="9.5" y="6" width="9" height="14" fill="\${c1}" fill-opacity="0.72"/><circle cx="14" cy="22.5" r="1.2" fill="#FFF9E6"/></svg>\`;
    case 'thermo_map':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="11" y="3" width="6" height="15" rx="3" fill="#0F172A" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="14" cy="20" r="4.5" fill="#EF4444" stroke="#FFF9E6" stroke-width="1.4"/><line x1="14" y1="8" x2="14" y2="20" stroke="#F87171" stroke-width="2.2"/></svg>\`;
    case 'gravity_boot':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 4v14M8 13l6 6 6-6M5 23h18" fill="none" stroke="\${c1}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>\`;
    case 'zero_stamp':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="14" r="9" fill="#450A0A" stroke="#F87171" stroke-width="1.8" stroke-dasharray="3 2"/><text x="14" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="#FCA5A5">0</text></svg>\`;
    case 'cape_mask':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M4 9c5 3 15 3 20 0l-2 9c-4 2-12 2-16 0Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.4"/><ellipse cx="10" cy="13" rx="2.5" ry="1.5" fill="#FFF9E6"/><ellipse cx="18" cy="13" rx="2.5" ry="1.5" fill="#FFF9E6"/></svg>\`;
    case 'sealed_ballot':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="9" width="18" height="14" rx="2" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><rect x="9" y="5" width="10" height="4" fill="#FFF9E6"/><line x1="5" y1="16" x2="23" y2="16" stroke="#EF4444" stroke-width="2"/></svg>\`;
    case 'carrot_track':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="8,10 21,6 15,23" fill="#FB923C" stroke="#FFF9E6" stroke-width="1.4"/><path d="M21 6l3-3M21 6l4 1" stroke="#22C55E" stroke-width="1.8" stroke-linecap="round"/></svg>\`;
    case 'torn_calendar':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="5" width="18" height="18" rx="2" fill="#FFFBEB" stroke="\${c2}" stroke-width="1.5"/><rect x="5" y="5" width="18" height="5" fill="#EF4444"/><path d="M9 14l4 4 6-6" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round"/></svg>\`;
    case 'headphone_wave':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M6 16v-2a8 8 0 0 1 16 0v2" fill="none" stroke="#FFF9E6" stroke-width="2"/><rect x="4" y="15" width="4.5" height="7" rx="2" fill="\${c1}"/><rect x="19.5" y="15" width="4.5" height="7" rx="2" fill="\${c2}"/></svg>\`;
    case 'pedometer_shoe':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M5 17l4-7 5 3 8 2a2.5 2.5 0 0 1 2 2.5V20H5Z" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.5"/></svg>\`;
    case 'yogurt_lid':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><ellipse cx="14" cy="10" rx="9" ry="4" fill="#FFF9E6" stroke="\${c1}" stroke-width="1.5"/><path d="M6 11l2 12h12l2-12" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'streetlamp_bm':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><line x1="14" y1="8" x2="14" y2="25" stroke="#CBD5E1" stroke-width="2"/><circle cx="14" cy="6.5" r="4" fill="#FDE047" stroke="#FFF9E6" stroke-width="1.3"/></svg>\`;
    case 'spicy_latiao':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="6" y="6" width="5" height="17" rx="2" transform="rotate(-10 8 14)" fill="#EF4444" stroke="#FDE047" stroke-width="1.2"/><rect x="15" y="5" width="5" height="17" rx="2" transform="rotate(14 17 14)" fill="#DC2626" stroke="#FFF9E6" stroke-width="1.2"/></svg>\`;
    case 'bow_badge':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="4,8 14,14 4,20" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.3"/><polygon points="24,8 14,14 24,20" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.3"/><circle cx="14" cy="14" r="3" fill="#FFF9E6"/></svg>\`;
    case 'price_chart':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polyline points="4,22 10,15 16,17 23,6" fill="none" stroke="#FB7185" stroke-width="2.4" stroke-linecap="round"/><polyline points="18,6 23,6 23,11" fill="none" stroke="#FDE047" stroke-width="2"/></svg>\`;
    case 'vintage_radio':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="4" y="8" width="20" height="15" rx="2.5" fill="#78350F" stroke="#FDE68A" stroke-width="1.5"/><circle cx="10" cy="16" r="3.5" fill="#FDE047"/><line x1="16" y1="13" x2="21" y2="13" stroke="#FFF9E6" stroke-width="1.5"/><line x1="8" y1="8" x2="19" y2="3" stroke="#FFF9E6" stroke-width="1.5"/></svg>\`;
    case 'fryer_takeout':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M7 9h14l2 14H5Z" fill="#FBBF24" stroke="#FFF9E6" stroke-width="1.5"/><path d="M10 9V6h8v3" fill="none" stroke="#FFF9E6" stroke-width="1.5"/><circle cx="14" cy="16" r="2.8" fill="#EF4444"/></svg>\`;
    case 'bass_podium':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><line x1="9" y1="22" x2="20" y2="5" stroke="#FFF9E6" stroke-width="2"/><ellipse cx="9" cy="20" rx="4.5" ry="3.5" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.3"/></svg>\`;
    case 'hotel_keycard':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="3" y="7" width="22" height="14" rx="2" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.5"/><rect x="3" y="10" width="22" height="3.5" fill="#0F172A"/><rect x="6" y="16" width="6" height="2.5" fill="#FDE047"/></svg>\`;
    case 'quill_mask':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M22 4C14 5 8 12 6 23l3-3c3-2 9-4 13-16Z" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'sauce_jar':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="8" y="4" width="12" height="3.5" rx="1" fill="#FDE047"/><rect x="7" y="8" width="14" height="15" rx="3" fill="#B91C1C" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'ban_sign':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="14" r="9.5" fill="#450A0A" stroke="#EF4444" stroke-width="2"/><line x1="7.5" y1="7.5" x2="20.5" y2="20.5" stroke="#EF4444" stroke-width="2.4"/></svg>\`;
    case 'coin_mountain':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="10" cy="18" r="5" fill="#FACC15" stroke="#FFF9E6" stroke-width="1.3"/><circle cx="18" cy="18" r="5" fill="#F59E0B" stroke="#FFF9E6" stroke-width="1.3"/><circle cx="14" cy="10" r="5" fill="#FDE047" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'shield_check':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 3L23 7V14C23 20 14 25 14 25C14 25 5 20 5 14V7Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><polyline points="10,14 13,17 19,11" fill="none" stroke="#FFF9E6" stroke-width="2" stroke-linecap="round"/></svg>\`;
    case 'feather_scroll':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="6" y="4" width="14" height="19" rx="2" fill="#FEF3C7" stroke="\${c2}" stroke-width="1.4"/><line x1="21" y1="6" x2="13" y2="17" stroke="\${c1}" stroke-width="2" stroke-linecap="round"/></svg>\`;
    case 'tarot_stars':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="7" y="3" width="14" height="22" rx="2" fill="#1E1B4B" stroke="#FDE047" stroke-width="1.5"/><polygon points="14,8 15.8,12.5 20.5,13 17,16 18,20.5 14,18 10,20.5 11,16 7.5,13 12.2,12.5" fill="#FDE047"/></svg>\`;
    case 'dumpling_dip':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M6 17a8 8 0 0 1 16 0Z" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.4"/><circle cx="9" cy="21" r="2.5" fill="#1E293B"/><circle cx="19" cy="21" r="2.5" fill="#EF4444"/></svg>\`;
    case 'blue_keycaps':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="4" y="6" width="20" height="16" rx="3" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><rect x="8" y="9" width="12" height="8" rx="1.5" fill="\${c1}"/></svg>\`;
    case 'alchemy_pot':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="17" r="7.5" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><rect x="10" y="7" width="8" height="3" rx="1" fill="#FFF9E6"/><circle cx="12" cy="4.5" r="1.5" fill="\${c1}"/><circle cx="17" cy="5.5" r="1.8" fill="#FDE047"/></svg>\`;
    case 'beef_greatsword':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="23,4 19,14 9,20 7,18 13,8" fill="#92400E" stroke="#FDE047" stroke-width="1.5"/><line x1="6" y1="16" x2="12" y2="22" stroke="#FFF9E6" stroke-width="2.2"/><line x1="4" y1="24" x2="9" y2="19" stroke="#FDE047" stroke-width="2.2"/></svg>\`;
    case 'hotpot_cart':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="14" r="9.5" fill="#1E293B" stroke="#FFF9E6" stroke-width="1.5"/><path d="M14 4.5A9.5 9.5 0 0 1 14 23.5Z" fill="#EF4444"/><path d="M14 4.5A9.5 9.5 0 0 0 14 23.5Z" fill="#FEF3C7"/></svg>\`;
    case 'd20_dice':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><polygon points="14,3 24,9 24,19 14,25 4,19 4,9" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><polygon points="14,5 21,18 7,18" fill="none" stroke="\${c1}" stroke-width="1.3"/></svg>\`;
    case 'lotus_alien':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="14" r="7.5" fill="#A7F3D0" stroke="#059669" stroke-width="1.5"/><circle cx="11" cy="12.5" r="1.4" fill="#064E3B"/><circle cx="17" cy="12.5" r="1.4" fill="#064E3B"/><circle cx="14" cy="17" r="1.4" fill="#064E3B"/></svg>\`;
    case 'puffed_chips':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M7 5c5 2 9 2 14 0l1 18c-5-2-11-2-16 0Z" fill="#FB923C" stroke="#FFF9E6" stroke-width="1.5"/><circle cx="14" cy="14" r="3.5" fill="#FDE047"/></svg>\`;
    case 'stone_tower':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="9" y="5" width="10" height="5" fill="#64748B" stroke="#FFF9E6" stroke-width="1.2"/><rect x="7" y="11" width="14" height="5" fill="#475569" stroke="#FFF9E6" stroke-width="1.2"/><rect x="5" y="17" width="18" height="6" fill="#334155" stroke="#FFF9E6" stroke-width="1.2"/></svg>\`;
    case 'steamer_bun':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="5" y="14" width="18" height="9" rx="2" fill="#D97706" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="14" cy="11" r="5" fill="#FFFBEB" stroke="#FDE68A" stroke-width="1.2"/></svg>\`;
    case 'egg_tart':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><ellipse cx="14" cy="15" rx="9.5" ry="6" fill="#D97706" stroke="#FFF9E6" stroke-width="1.4"/><ellipse cx="14" cy="14" rx="6.5" ry="3.8" fill="#FDE047"/></svg>\`;
    case 'hk_taxi':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M4 15l3-5h12l4 5v5H4Z" fill="#DC2626" stroke="#FFF9E6" stroke-width="1.4"/><rect x="11" y="7" width="5" height="3" fill="#FFF9E6"/><circle cx="9" cy="21" r="2.2" fill="#0F172A" stroke="#FFF9E6" stroke-width="1.1"/><circle cx="19" cy="21" r="2.2" fill="#0F172A" stroke="#FFF9E6" stroke-width="1.1"/></svg>\`;
    case 'twin_bell_clock':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="15" r="8" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M14 10v5l3 2M6 6l3 2.5M22 6l-3 2.5" fill="none" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/></svg>\`;
    case 'green_owl':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="14" cy="15" r="8.5" fill="#22C55E" stroke="#FFF9E6" stroke-width="1.4"/><circle cx="10.5" cy="13" r="2.4" fill="#FFF"/><circle cx="17.5" cy="13" r="2.4" fill="#FFF"/><circle cx="10.5" cy="13" r="1" fill="#0F172A"/><circle cx="17.5" cy="13" r="1" fill="#0F172A"/><polygon points="14,15 16,17.5 12,17.5" fill="#FACC15"/></svg>\`;
    case 'rotary_phone':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M6 10c4-4 12-4 16 0" fill="none" stroke="#FEF3C7" stroke-width="3.2" stroke-linecap="round"/><rect x="7" y="13" width="14" height="10" rx="2.5" fill="#FDE68A" stroke="#B45309" stroke-width="1.4"/><circle cx="14" cy="18" r="2.8" fill="#FFF"/></svg>\`;
    case 'opera_masks':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><circle cx="10" cy="14" r="6" fill="#F8FAFC" stroke="#0F172A" stroke-width="1.4"/><circle cx="18" cy="14" r="6" fill="#0F172A" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'rainbow_voice_mic':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="10" y="4" width="8" height="12" rx="4" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M6 12a8 8 0 0 0 16 0M14 20v5" fill="none" stroke="#FDE047" stroke-width="1.8" stroke-linecap="round"/></svg>\`;
    case 'coffee_cup':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="6" y="10" width="12" height="12" rx="2.2" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M18 12h3a2.2 2.2 0 0 1 0 4.5h-3" fill="none" stroke="#FFF9E6" stroke-width="1.5"/></svg>\`;
    case 'firework_burst':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M14 2L16.8 11.2L26 14L16.8 16.8L14 26L11.2 16.8L2 14L11.2 11.2Z" fill="\${c1}" stroke="#FFF9E6" stroke-width="1.4"/></svg>\`;
    case 'game_pad':
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><rect x="3" y="8" width="22" height="12" rx="6" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><path d="M9 11v6M6 14h6" stroke="#FFF9E6" stroke-width="1.8"/><circle cx="19" cy="13" r="1.4" fill="#FDE047"/><circle cx="21" cy="16" r="1.4" fill="\${c1}"/></svg>\`;
    case 'danmaku_cloud':
    default:
      return \`<svg viewBox="0 0 28 28" class="v5-vfx-motif-svg" shape-rendering="crispEdges"><path d="M4 7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H11l-5 4v-4H7a3 3 0 0 1-3-3Z" fill="\${c2}" stroke="#FFF9E6" stroke-width="1.5"/><line x1="8" y1="10" x2="20" y2="10" stroke="#FFF9E6" stroke-width="1.6" stroke-linecap="round"/><line x1="8" y1="14" x2="15" y2="14" stroke="\${c1}" stroke-width="1.6" stroke-linecap="round"/></svg>\`;
  }
}
`;
}

function main() {
  const verifyOnly = process.argv.includes('--verify');
  const { entries, total, uniqueVisualTuples } = buildCatalog();
  if (total !== 186 || uniqueVisualTuples !== 186) {
    console.error(`FAIL: expected 186/186 unique visual tuples, got ${uniqueVisualTuples}/${total}`);
    process.exit(1);
  }
  const tsContent = renderCatalogTs(entries);
  if (verifyOnly) {
    const current = fs.existsSync(OUT_TS_PATH) ? fs.readFileSync(OUT_TS_PATH, 'utf8') : '';
    if (current !== tsContent) {
      console.error('FAIL: v5CardVfxCatalog.ts is out of sync with cards_186_v5.json. Run build_v5_card_vfx_catalog.mjs');
      process.exit(1);
    }
    console.log(`VERIFIED v5CardVfxCatalog.ts: ${total} cards, ${uniqueVisualTuples}/${total} unique pure visual tuples (without card.id).`);
    return;
  }
  fs.writeFileSync(OUT_TS_PATH, tsContent, 'utf8');
  console.log(`Generated ${OUT_TS_PATH}: ${total} cards, ${uniqueVisualTuples}/${total} unique pure visual tuples.`);
}

main();
