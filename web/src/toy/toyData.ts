import type { ComplianceQuoteInput } from '../lib/quoteCompliance.ts';

export type ToyMode = 'toy_a' | 'toy_b';
export type RoomMood = 'quiet' | 'warm' | 'hyped';
export type ToyCardTag = 'icebreak' | 'setup' | 'echo' | 'punchline';
export type HostAction = 'ride_meme' | 'deadpan_save';
export type NightVerdict = 'god_stream' | 'smooth' | 'cold_end';

export interface ToyDanmaku {
  text: string;
  episodeId: string;
  timestampHms: string;
  timestampSec: number;
  danmakuSourceId: string;
  contextRelation: 'near_quote_window';
  semanticRelation: 'direct_context_reply';
}

export interface ToyStoryCard extends ComplianceQuoteInput {
  id: string;
  orderIndex: number;
  shortTitle: string;
  title: string;
  tag: ToyCardTag;
  tagLabel: string;
  baseA: number;
  baseB: number;
  poolHint: string;
  summary: string;
  verbatim_quote: string;
  quote_id: string;
  quote_tier: 'verbatim';
  askbox_state: 'streamer_self_statement';
  allow_bilibili_jump: true;
  episode_date: string;
  bvid: string;
  part: 'p1';
  clip_start_sec: number;
  clip_end_sec: number;
  hms: string;
  effectText: string;
  readTimingLabel: string;
  danmaku: [ToyDanmaku, ToyDanmaku, ToyDanmaku];
}

export const TOY_PACK_VERSION = 'v4.0-toy-rev3.1';
export const TOY_DISCLAIMER_NOTE = '*筛选由AI完成，可能存在不准确的情况';
export const TOY_GOODNIGHT_DANMAKU = [
  '晚安喜欢你',
  '晚安轴宝',
  '下班儿下班儿下班儿',
] as const;

export const INITIAL_HAND_IDS = ['story_01', 'story_02', 'story_04', 'story_06'] as const;
export const INITIAL_POOL_IDS = ['story_03', 'story_05', 'story_07'] as const;

export const TOY_CARDS: ToyStoryCard[] = [
  {
    id: 'story_01',
    orderIndex: 1,
    shortTitle: '脱口秀',
    title: '《脱口秀台下替人尴尬》',
    tag: 'icebreak',
    tagLabel: '🧊 破冰',
    baseA: 20,
    baseB: 11,
    poolHint: '安静开场+14直接破冰',
    summary: '去看脱口秀，第三位演员讲得很认真却没逗笑全场，坐台下纠结要不要硬笑捧场。',
    quote_id: 'q_c13',
    verbatim_quote: '没有人笑，他会不会很尴尬？',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2026-01-06',
    bvid: 'BV1TvqAB2EMm',
    part: 'p1',
    clip_start_sec: 4739.43,
    clip_end_sec: 4765.19,
    hms: '01:18:59',
    readTimingLabel: '看开场前气氛',
    effectText: '安静开场额外 +14（双卡模式 +8），把冷掉的直播间拉到「暖场」（配淡定自嘲直冲「刷屏中」）。',
    danmaku: [
      {
        text: '好贴心的主播',
        episodeId: 'BV1TvqAB2EMm_p1',
        timestampHms: '01:19:02',
        timestampSec: 4742.8,
        danmakuSourceId: '2018514333318992640',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '笑不出来的话鼓掌就行了',
        episodeId: 'BV1TvqAB2EMm_p1',
        timestampHms: '01:19:20',
        timestampSec: 4760.3,
        danmakuSourceId: '2018514339350502400',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '我都替他尴尬',
        episodeId: 'BV1TvqAB2EMm_p1',
        timestampHms: '01:19:33',
        timestampSec: 4773.6,
        danmakuSourceId: '2018514349626504704',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_02',
    orderIndex: 2,
    shortTitle: '走神了',
    title: '《聊网游八卦走神了》',
    tag: 'setup',
    tagLabel: '🔥 铺垫',
    baseA: 18,
    baseB: 10,
    poolHint: '下段基础+12顺滑话茬',
    summary: '朋友兴致勃勃讲没玩过的网游副本八卦，听着走神了，回过神靠上下文硬接住话茬。',
    quote_id: 'q_c02',
    verbatim_quote: '溜号了也不影响话题进行下去。',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2025-02-11',
    bvid: 'BV1BkNzeLEus',
    part: 'p1',
    clip_start_sec: 3383.23,
    clip_end_sec: 3408.39,
    hms: '00:56:23',
    readTimingLabel: '留给下一段',
    effectText: '留下「顺滑话茬」：下一段基础气氛额外 +12（双卡模式 +7），仅生效一次。',
    danmaku: [
      {
        text: '轴宝：豁，可不是么，没听说过',
        episodeId: 'BV1BkNzeLEus_p1',
        timestampHms: '00:56:39',
        timestampSec: 3399.9,
        danmakuSourceId: '1780058707972185088',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '变成AOA机器',
        episodeId: 'BV1BkNzeLEus_p1',
        timestampHms: '00:56:54',
        timestampSec: 3414.6,
        danmakuSourceId: '1780058708584324608',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '一直觉得主播好擅长倾听',
        episodeId: 'BV1BkNzeLEus_p1',
        timestampHms: '00:57:03',
        timestampSec: 3423.6,
        danmakuSourceId: '1780058709263723520',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_03',
    orderIndex: 3,
    shortTitle: '拧瓶盖',
    title: '《拧瓶盖当逗号使》',
    tag: 'icebreak',
    tagLabel: '🧊 破冰',
    baseA: 18,
    baseB: 10,
    poolHint: '水瓶缓冲免开场/高潮遇冷',
    summary: '被弹幕吐槽喝水老拧瓶盖，坦白没话接时靠反复拧开又拧上制造动静、顺便拖点思考时间。',
    quote_id: 'q_c11',
    verbatim_quote: '没话说的时候就在这里呃拧一下瓶盖，让直播间里好像在发生一点什么事情',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2026-09-21',
    bvid: 'BV1HShz6cEDA',
    part: 'p1',
    clip_start_sec: 4495.73,
    clip_end_sec: 4519.45,
    hms: '01:14:55',
    readTimingLabel: '防冷场缓冲',
    effectText: '安静时转入「暖场」，并获得 1 层「水瓶缓冲」：下次开场或高潮泼冷水遇冷时，免掉基础减半与 -20 扣分，稳回「暖场」且连击只降半档。',
    danmaku: [
      {
        text: '起到一个逗号的作用',
        episodeId: 'BV1HShz6cEDA_p1',
        timestampHms: '01:14:59',
        timestampSec: 4499.0,
        danmakuSourceId: '2205500779870249216',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '喝口水当逗号使',
        episodeId: 'BV1HShz6cEDA_p1',
        timestampHms: '01:15:03',
        timestampSec: 4503.8,
        danmakuSourceId: '2205500781690424832',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '直播妙妙工具',
        episodeId: 'BV1HShz6cEDA_p1',
        timestampHms: '01:15:04',
        timestampSec: 4505.0,
        danmakuSourceId: '2205500782177134592',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_04',
    orderIndex: 4,
    shortTitle: '再说遍',
    title: '《没人听见就再说一遍》',
    tag: 'echo',
    tagLabel: '🔁 回响',
    baseA: 14,
    baseB: 8,
    poolHint: '复制前卡基础不耗次数',
    summary: '自曝平时说话别人没听见时，会先假装自己没开口，等过一会儿再若无其事重讲一遍。',
    quote_id: 'q_c20',
    verbatim_quote: '然后等过一会儿再若无其事的把刚才我说的话再说一遍',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2024-12-09',
    bvid: 'BV1WsqTY8Efu',
    part: 'p1',
    clip_start_sec: 5144.95,
    clip_end_sec: 5174.8,
    hms: '01:25:44',
    readTimingLabel: '仅复制基础分',
    effectText: '只复制上一段故事的基础气氛（主持模式上限 +22，双卡开场上限 +14；放接棒位则复制同段开场卡上限 +14），不消耗对方次数。',
    danmaku: [
      {
        text: '我也是',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '01:25:44',
        timestampSec: 5145.0,
        danmakuSourceId: '1733682050390643712',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '+1www',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '01:25:45',
        timestampSec: 5145.6,
        danmakuSourceId: '1733682050759710720',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '主播没看见我就再发一遍',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '01:26:26',
        timestampSec: 5186.8,
        danmakuSourceId: '1733682052319991808',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_05',
    orderIndex: 5,
    shortTitle: '3D假笑',
    title: '《3D排练板着脸假笑》',
    tag: 'setup',
    tagLabel: '🔥 铺垫',
    baseA: 20,
    baseB: 11,
    poolHint: '暖场以上连击额外+0.5×',
    summary: '回忆首次 3D 彩排跳舞只顾记动作忘了表情管理，被老师一路提醒“笑一下”才开始硬挤假笑。',
    quote_id: 'q_c17',
    verbatim_quote: '三D老师一直提醒我说笑一下，笑一下，不要板个板个脸跳舞，然后就开始假笑。',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2025-01-06',
    bvid: 'BV1JdryYBEgi',
    part: 'p1',
    clip_start_sec: 551.97,
    clip_end_sec: 571.27,
    hms: '00:09:11',
    readTimingLabel: '看开场前气氛',
    effectText: '严格看开场前直播间气氛：只有开场前已处「暖场」或「刷屏中」时，才额外使连击 +0.5×（安静时开场不触发）。',
    danmaku: [
      {
        text: '突然想起表情管理',
        episodeId: 'BV1JdryYBEgi_p1',
        timestampHms: '00:09:21',
        timestampSec: 561.9,
        danmakuSourceId: '1753985786400824320',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '半自动微笑',
        episodeId: 'BV1JdryYBEgi_p1',
        timestampHms: '00:09:36',
        timestampSec: 576.2,
        danmakuSourceId: '1753985786778389760',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '假笑真不行吧',
        episodeId: 'BV1JdryYBEgi_p1',
        timestampHms: '00:09:47',
        timestampSec: 587.9,
        danmakuSourceId: '1753985787726464256',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_06',
    orderIndex: 6,
    shortTitle: '高光没',
    title: '《高光切片功能没了》',
    tag: 'punchline',
    tagLabel: '⚡ 爆点',
    baseA: 22,
    baseB: 12,
    poolHint: '刷屏≥×1.5第2/3段×2',
    summary: '直播里吐槽自己常用的高光片段功能没了，以前下播看一眼密集弹幕切两刀就能发切片，现在只剩打招呼、再见和打喷嚏。',
    quote_id: 'q_c08',
    verbatim_quote: '很幽默小轴每次我都直播完之后看一眼高光弹幕，弹幕密集时刻什么，然后直接从里面下下来放剪映里切两刀',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2024-12-16',
    bvid: 'BV1JxkVYQEoy',
    part: 'p1',
    clip_start_sec: 2956.95,
    clip_end_sec: 2978.17,
    hms: '00:49:16',
    readTimingLabel: '压轴高光终结',
    effectText: '高光终结技：若本段连线后处「刷屏中」、连击 ≥×1.5、处于第 2/3 段且未遇冷，本段总气氛直接 ×2！',
    danmaku: [
      {
        text: '幽默小轴遭遇生涯滑铁卢了',
        episodeId: 'BV1JxkVYQEoy_p1',
        timestampHms: '00:49:15',
        timestampSec: 2955.1,
        danmakuSourceId: '1738758503645943552',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '幽默小轴能不能有点自己的主见！',
        episodeId: 'BV1JxkVYQEoy_p1',
        timestampHms: '00:49:23',
        timestampSec: 2963.7,
        danmakuSourceId: '1738758504619022080',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '只知道靠系统，这个切片员当的真不行啊',
        episodeId: 'BV1JxkVYQEoy_p1',
        timestampHms: '00:49:46',
        timestampSec: 2986.7,
        danmakuSourceId: '1738758507169096960',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
  {
    id: 'story_07',
    orderIndex: 7,
    shortTitle: '捡弹幕',
    title: '《讲完卡组捡弹幕》',
    tag: 'punchline',
    tagLabel: '⚡ 爆点',
    baseA: 20,
    baseB: 11,
    poolHint: '暖场推上刷屏并再加分',
    summary: '聊到自己不像能独自一直聊不停的主播，没弹幕就快聊不下去，通常先讲完几个卡组再逐条捡弹幕互动。',
    quote_id: 'q_c01',
    verbatim_quote: '除非我有几个卡组，然后讲完之后就开始开始逐条读弹幕，开始捡一下',
    quote_tier: 'verbatim',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
    episode_date: '2024-12-09',
    bvid: 'BV1WsqTY8Efu',
    part: 'p1',
    clip_start_sec: 1300.62,
    clip_end_sec: 1321.97,
    hms: '00:21:40',
    readTimingLabel: '看开场前气氛',
    effectText: '严格看开场前气氛：开场前「暖场」则推上「刷屏中」并额外 +10（双卡 +6）；开场前已「刷屏中」额外 +12（双卡 +7）。',
    danmaku: [
      {
        text: '主播捡我一下',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '00:21:54',
        timestampSec: 1314.6,
        danmakuSourceId: '1733681929670142720',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '和大家聊天也是直播的一环',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '00:22:04',
        timestampSec: 1324.7,
        danmakuSourceId: '1733681929393281280',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
      {
        text: '捡弹幕互动性强一点，各有各的好处',
        episodeId: 'BV1WsqTY8Efu_p1',
        timestampHms: '00:22:06',
        timestampSec: 1326.1,
        danmakuSourceId: '1733681930056033024',
        contextRelation: 'near_quote_window',
        semanticRelation: 'direct_context_reply',
      },
    ],
  },
];

export const TOY_CARD_BY_ID: Record<string, ToyStoryCard> = Object.fromEntries(
  TOY_CARDS.map((card) => [card.id, card])
);
