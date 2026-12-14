<div align="center">

<img src="./docs/assets/readme_hero_banner.svg" alt="轴伊模拟器 JOI SIMULATOR — 每晚 22:00 回忆充电企划" width="100%" />

<p>
  <strong>简体中文</strong> ·
  <a href="./docs/README.en.md">English</a> ·
  <a href="./docs/README.ja.md">日本語</a> ·
  <a href="./docs/README.ko.md">한국어</a> ·
  <a href="./docs/README.fr.md">Français</a>
</p>

<p>
  <a href="https://joi-simulator.tcrn-platform.com"><strong>▶ 立即试玩（v0.5.0-beta.1）</strong></a> ·
  <a href="#核心设计理念">设计理念</a> ·
  <a href="#像素舞台与角色画廊">像素画廊</a> ·
  <a href="#游戏流程与系统架构">系统机制</a> ·
  <a href="#10-场景-web-audio-合成声景">声景与架构</a> ·
  <a href="#本地开发与全量门禁">开发与自检</a> ·
  <a href="#许可与权利声明">开源许可</a>
</p>

<p>
  <code>v0.5.0-beta.1</code> ·
  <code>186 张回忆故事卡</code> ·
  <code>558 条同期真实弹幕</code> ·
  <code>12 位现实首领</code> ·
  <code>24 件演播台外设</code> ·
  <code>100% 纯 SVG 零外链图片</code> ·
  <code>纯 Web Audio 实时合成</code>
</p>

</div>

---

> **在线体验地址（Beta）**：**https://joi-simulator.tcrn-platform.com**
>
> 虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人策略游戏——纯静态前端、零后端、无广告、无内购，全量进度与图鉴仅保存于本机浏览器。

---

## 核心设计理念

《轴伊模拟器》（JOI SIMULATOR）不只是一套牌序数值模拟器，它围绕一条核心命题设计每一个画面、站位与转场细节：

> **「从虚拟主播的深夜陪伴中，汲取面对现实生活的能量。」**

| 设计支柱 | 我们为什么这样做 | 对应游戏实现 |
|---|---|---|
| **22:00 的能量补给站** | 陪伴发生在深夜开播时刻，困难发生在明早通勤与现实日常；游戏锚定 **22:00** 开播仪式感，而非全天候刷榜 | S0 演播间主舞台、S1 装入启程卡带、S4 回到 `22:00` 演播间收信补给与升级 |
| **宝可梦式现实站位** | 现实的难关终究要由观众自己去扛，主播不是常驻前线替玩家挡刀的工具角色 | S3 战斗采用 **45° 斜背迎战视角**：站在我方前线的是手握荧光棒的「**轴芯**」，**轴伊并不常驻战场** |
| **条件式 22:00 回忆闪回** | 回忆的力量珍贵而克制；每张牌都弹窗闪回只会制造视觉噪音，真正破局的一刻才值得想起那句话 | 单场严格限定 **0–3 次**（无保底、不补播），仅在高罕珍藏、高额爆发、水瓶盾反震、首次破甲或致死一击时触发 `22:00` 直播间闪回并压低背景音乐 |
| **两年录播全池随机爬塔** | 现实的挑战是随机涌现且层层加码的，故事卡与外设不应被锁死在某一场录播切片里 | 两年 100 场公开录播打散重组为 **186 卡随机记忆池**，随塔层推进动态校准 **12 位分层首领** 数值与防连重规则 |
| **一卡一画一特效的纯粹像素工艺** | 当卡池扩大到 186 张后，同一张立绘反复贴标签会让记忆瞬间扁平；每段回忆都有独立画面与攻击脾性 | 拒绝 AI 生成图片，**281+ 纯矢量 SVG** 手工精雕；186 张卡按事件剧情单独绘制卡面（轴伊与轴芯按语境作为可选元素登场），并映射 **10 类武器 × 6 类纹章** 专属特效 |
| **逐字原话与 O6 溯源边界** | 尊重真实直播语料与每一位投稿观众的隐私，绝不篡改原话、绝不擅自把提问箱文字标注成主播个人观点 | 全量采用未改写的连续 **逐字原话（`verbatim_quote`）** 与同期真实弹幕；实施 **O6 分级核对**——仅主播自述开放一键精确到秒跳转 B 站原片，411 个观众昵称全量隔离 |

---

## 像素舞台与角色画廊

全作坚持 **100% 纯 SVG 像素渲染**（零 `<image>` 位图嵌入、零外部图床请求）。官方两套皮肤 `Library 深夜书房` 与 `Flowers 花坊阁楼` 共用跨皮肤统一的真实主播级电容麦克风（AKG C214 像素版），在任意屏幕密度下均保持锐利像素边缘。

### 演播间角色、统一外设与 45° 迎战三态

<table>
  <tr>
    <td align="center" width="20%">
      <img src="./web/src/battle/assets/joi_library/joi_front_happy.svg" width="96" alt="Library 深夜书房 轴伊" /><br />
      <strong>轴伊 · Library</strong><br />
      <sub>深夜书房皮肤</sub>
    </td>
    <td align="center" width="20%">
      <img src="./web/src/battle/assets/joi_flowers/joi_flowers_front_happy.svg" width="96" alt="Flowers 花坊阁楼 轴伊" /><br />
      <strong>轴伊 · Flowers</strong><br />
      <sub>花坊阁楼皮肤</sub>
    </td>
    <td align="center" width="20%">
      <img src="./web/src/battle/assets/mic/studio_mic_akg_c214.svg" width="76" alt="统一主播电容麦" /><br />
      <strong>演播台电容麦</strong><br />
      <sub>双皮肤统一样式</sub>
    </td>
    <td align="center" width="20%">
      <img src="./web/src/battle/assets/zhouxin/zhouxin_call.svg" width="84" alt="轴芯应援态" /><br />
      <strong>轴芯 · 演播间</strong><br />
      <sub>22:00 应援打 Call</sub>
    </td>
    <td align="center" width="20%">
      <img src="./web/src/battle/assets/zhouxin/zhouxin_battle_guard.svg" width="84" alt="轴芯迎战水瓶盾态" /><br />
      <strong>轴芯 · 45° 迎战</strong><br />
      <sub>无缝围巾与水瓶护盾</sub>
    </td>
  </tr>
</table>

### 「一卡一画」故事卡面示例（节选自 186 张独立纯 SVG 卡面）

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/cards_186/art_story_01.svg" width="170" alt="脱口秀台下替人尴尬" /><br />
      <strong>脱口秀替人尴尬</strong><br />
      <sub>稳场盾反 · 聚光灯舞台</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/cards_186/art_story_02.svg" width="170" alt="聊八卦走神了" /><br />
      <strong>聊八卦走神了</strong><br />
      <sub>倍率蓄力 · 灵魂出窍捧哏</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/cards_186/art_story_08.svg" width="170" alt="冬季特卖买点啥" /><br />
      <strong>冬季特卖买点啥</strong><br />
      <sub>弹幕连射 · -75% 弹窗试探</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/cards_186/art_story_27.svg" width="170" alt="轴伊爱睡觉" /><br />
      <strong>轴伊爱睡觉</strong><br />
      <sub>弹幕连射 · Zzz 梦境弹幕群</sub>
    </td>
  </tr>
</table>

---

## 游戏流程与系统架构

```mermaid
flowchart LR
    S0["S0 · 22:00 演播间主舞台<br/>(双皮肤切换 / 全量随机图鉴)"] --> S1["S1 · 启程卡带三选一<br/>(4 流派随机派发 · 零预选)"]
    S1 -->|"斜切闸门转场"| S2["S2 · 备播大厅 & 专属排阵工坊<br/>(首领档案按需点阅 · 6 槽拖拽排序)"]
    S2 -->|"携回忆能量入场"| S3["S3 · 现实困难迎战<br/>(2 轮 × 6 槽 · 轴芯迎战 & 0–3 次闪回)"]
    S3 -->|"击破现实护甲 / 胜出"| S4["S4 · 22:00 演播间补给<br/>(3 选 1 换卡 · 1 阶升级 · 24 件外设)"]
    S4 -->|"爬升更高现实塔层"| S2
    S3 -->|"战败"| S5D["S5 · 因果复盘诊断<br/>(调阵再战 或 原子回退至上层补给)"]
    S5D -->|"保留 同池重选"| S4
```

### 交互体验的克制与打磨

- **空间解耦与零预选**：S1 启程与 S4 补给默认保持 **0 预选**，轻点卡带才展开详卡预览；S2 将「备播大厅总览」与「专属排阵工坊」拆分为两屏——排阵时不常驻庞大 Boss 挤占空间，需要侦察时点击左上角首领牌随时弹出完整情报；工坊上方支持大卡划屏/键盘翻阅，下方支持指针拖拽与无障碍键盘跨槽互换。
- **居中铭牌斜切闸门与双阶段特效**：每次切屏由居中状态铭牌合拢双色斜切闸门完成过渡；战斗动画区分 **L1 流派基准弹道** 与 **L2 单卡专属构造体**，并对高光时刻拉长闪回停顿，让观众原话与弹幕雨完整可读。
- **战败因果诊断与原子快照回退**：战败后不直接清空爬塔成果，而是给出具体断档槽位诊断；除立即调序重战外，支持**无损回滚至上一层 22:00 补给点**（锁死同 Seed 与同组 3 选 1 候选池，杜绝反复回滚刷卡）。

---

## 四大流派与 24 件演播台外设

186 张回忆卡在 `Library`（93 张）与 `Flowers`（93 张）两套皮肤间保持 **流派 × 罕贵度 × 皮肤** 完全对称平衡（普通 110 / 稀有 52 / 高罕 24），配合 **24 件演播台外设**（4 流派专精各 4 件 + 8 件跨流派双流协同外设，实战上限 2 槽，满槽可替换）：

| 流派 | 卡池数量 | 核心机制与出牌节奏 | 代表外设（均配纯 SVG 像素图标） |
|---|---|---|---|
| **弹幕连射**（Barrage） | `47` 张 | 高频追加 **无视护甲的真实伤害弹幕**，配合开场「破冰」快速堆高累计弹幕数并逐档拉升直播间气氛（`1.0×` 起步递增） | <img src="./web/src/battle/assets/device_icons/dev_01.svg" width="20" /> 直连麦（无降噪） · <img src="./web/src/battle/assets/device_icons/dev_07.svg" width="20" /> 机械青轴小键盘 · <img src="./web/src/battle/assets/device_icons/dev_08.svg" width="20" /> 双屏弹幕提词器 |
| **复读回响**（Echo） | `47` 张 | 二次触发前位、末位或特定槽位核心回忆，复制主体攻击与破甲收益而不空耗自身计数 | <img src="./web/src/battle/assets/device_icons/dev_02.svg" width="20" /> 回声混响器 · <img src="./web/src/battle/assets/device_icons/dev_10.svg" width="20" /> 双卡座复录磁带机 · <img src="./web/src/battle/assets/device_icons/dev_11.svg" width="20" /> 金色星光书签夹 |
| **倍率蓄力**（Amp） | `46` 张 | 前置槽位积攒心理倍率与蓄力伤害池，喂给高罕收尾卡打出翻倍暴击与破甲一击 | <img src="./web/src/battle/assets/device_icons/dev_03.svg" width="20" /> 提词器备忘录 · <img src="./web/src/battle/assets/device_icons/dev_13.svg" width="20" /> 暖橘小夜灯 · <img src="./web/src/battle/assets/device_icons/dev_15.svg" width="20" /> 演播室场记板 |
| **稳场盾反**（Guard） | `46` 张 | 叠攒水瓶护盾抵挡首领干扰惩罚，触发穿甲反震并保护气氛倍率与蓄力池不掉档 | <img src="./web/src/battle/assets/device_icons/dev_04.svg" width="20" /> 罐头笑声按钮 · <img src="./web/src/battle/assets/device_icons/dev_16.svg" width="20" /> 大号保温吨吨桶 · <img src="./web/src/battle/assets/device_icons/dev_17.svg" width="20" /> 轴芯橘子抱枕 |
| **跨流派协同**（Hybrid） | `8` 件外设 | 打通「首尾共振」「弹幕×回响」「蓄力×盾反」「4+2 双流派编队」等高阶配装路线 | <img src="./web/src/battle/assets/device_icons/dev_05.svg" width="20" /> 备用电池 · <img src="./web/src/battle/assets/device_icons/dev_06.svg" width="20" /> 静音弹幕池 · <img src="./web/src/battle/assets/device_icons/dev_19.svg" width="20" /> 22:00 霓虹灯牌 |

---

## 12 位三阶现实困难首领

现实塔采用 **浅层（1–2 层）→ 深层首领守关（第 3 层 / 第 7+ 层）→ 中层护甲（4–6 层）→ 无限爬塔曲线**，内置 **同层流派分化防连重** 机制，确保每次夜晚都会遭遇契合当前构筑考题的现实烦恼：

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/bosses/boss1_monday8am_cold_air.svg" width="68" alt="周一早八冷气压" /><br />
      <strong>周一早八冷气压</strong><br />
      <sub>浅层 · 冰封首槽抗性</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/bosses/boss2_3am_sleep_god.svg" width="68" alt="凌晨三点睡神" /><br />
      <strong>凌晨三点睡神</strong><br />
      <sub>浅层 · 盾消反震催眠检定</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/bosses/boss_6.svg" width="68" alt="连环消息红点怪" /><br />
      <strong>连环消息红点怪</strong><br />
      <sub>中层 · 65% 现实护甲</sub>
    </td>
    <td align="center" width="25%">
      <img src="./web/src/battle/assets/bosses/boss3_thesis_golem.svg" width="68" alt="论文预答辩魔像" /><br />
      <strong>论文预答辩魔像</strong><br />
      <sub>深层 · 护甲全穿甲检定</sub>
    </td>
  </tr>
</table>

| 塔层阶位 | 首领名单 | 核心机制考题 |
|---|---|---|
| **浅层（第 1–2 层）** | `周一早八冷气压` · `凌晨三点睡神` · `早高峰挤铁沙丁怪` · `暴雨没带伞水洼兽` | 考验首槽破冰暖场、盾反护航与第 1 轮弹幕铺垫 |
| **中层（第 4–6 层）** | `连环消息红点怪` · `周五临下班改稿魔` · `月底账单巨鳄` · `断网转圈加载幽灵` | 全员配备 **65% 现实护甲线**，惩罚无盾硬吃与拖沓断档 |
| **深层（第 3 层 / 第 7+ 层）** | `论文预答辩魔像` · `社恐聚餐圆桌魅影` · `周日夜晚焦虑漩涡` · `年终考核KPI巨塔` | 高压护甲减伤 + 跨流派/序位惩罚，检验构筑上限与外设联动 |

---

## 10 场景 Web Audio 合成声景

为了践行**零外部媒体依赖**与即开即玩体验，全游戏不加载任何 `.mp3` / `.wav` / `.ogg` 音频文件，完全使用浏览器原生 **Web Audio API** 构建多声部芯片音序器与合成器矩阵：

- **10 套分场景多声部 BGM（`BattleAudioSynth`）**：自动跟随 `[data-v5-bgm-scene]` 无缝切换——涵盖 `Library 深夜电音爵士`、`Flowers 花坊华尔兹`、备播鼓点律动、浅/中/深三阶递增战斗曲、`22:00` 补给小调、图鉴档案室、胜后余晖与战败复盘；触发 22:00 回忆闪回时自动压低 BGM 音量。
- **10 类武器 × 6 类纹章 × 186 卡差异化音效**：依据每张卡的独立视觉构造（轨道脉冲、扇面弹雨、螺旋缎带、共振曼陀罗、棱镜激光、陨星下砸、雷电锯齿、交叉裂斩、冰矛反震、超新星爆发）与基于卡牌 ID 哈希的五声音阶音高，实时合成施放、打击、护甲碎裂、水瓶破盾与 3 阶首领告警音。

---

## 现代前端与工程特性

- **容器相对排版（Container Queries `cqi`）**：以 `.battle-shell`（最大 `430px` 居中手机比例舞台）建立 `inline-size` 容器与三档竖向高度密度 Token（`<=750px` / `<=860px` / `>860px`），结合 `scrollbar-gutter: stable` 与双区域内容栈，适配从 `375×667` 小屏手机、`729×1024` 平板窗到 `1280×760` 短屏桌面的零裁切体验。
- **120fps 零布局抖动渲染**：战斗阶段采用缓存 DOM 引用局部更新与纯 `transform` / `opacity` 合成动画，在 120Hz 高负荷回归帧追踪中保持 `forcedSyncLayouts = 0`。
- **双端同构确定性引擎**：核心构筑、洗牌与结算全程由可验证种子（`Mulberry32`）驱动，静态数值与模拟工具（`sim/`）同 Web 战斗运行时严格一致。
- **可离线 PWA & Cloudflare Workers**：单入口 `/` 自动归一化所有历史路径，支持安装至主屏幕并搭配 `network-first` Service Worker，保证版本更新即时送达。

### 目录结构

```text
.
├── README.md                              # 简体中文主说明（本文件）
├── LICENSE                                # 代码、配置与文档许可：MIT License
├── LICENSE-ASSETS.md                      # 原创视觉资产许可：CC BY-NC-SA 4.0
├── THIRD_PARTY_NOTICES.md                 # 第三方角色、品牌、录播语料与资料权利边界
├── package.json                           # 包脚本与开源元数据（MIT）
├── docs/
│   ├── README.{en,ja,ko,fr}.md            # 英 / 日 / 韩 / 法四语同步说明
│   ├── assets/readme_hero_banner.svg      # 纯矢量 SVG 演播间视觉头图
│   └── GDD_v3.0.md & reports/             # 数值基线设计与阶段核验报告
├── data/curated/cards_186_v5.json         # 186 张回忆卡 + 558 条弹幕单一数据源
├── sim/                                   # 离线确定性数值模拟引擎与 26 项单测
├── web/
│   ├── public/                            # PWA manifest、Service Worker 与桌面图标
│   └── src/
│       ├── main.ts                        # 单入口路由归一化（/）
│       └── battle/                        # 120fps 演播间五屏 UI、281+ 纯 SVG、Web Audio 与 30 项单测
└── scripts/
    ├── check_public_hygiene.mjs           # 公开仓与构建产物脱敏 / 绝对路径 / 词表门禁
    └── e2e_verify.mjs                     # 跨 7 视口 Playwright 回归与 120fps 帧耗时验证
```

---

## 本地开发与全量门禁

前置依赖：**Node.js 22+**（含内置 `--test` 运行器）。

```bash
# 1. 安装依赖并启动本地热更新预览
npm ci
npm run dev

# 2. 执行完整本地构建与四重门禁检验（build 须在 E2E 之前执行）
npm run typecheck
npm run test:engine
npm run test:web
npm run build
npm run test:e2e

# 3. 公开仓隐私与合规扫描
npm run check:hygiene
```

---

## 非商业同人、语料与隐私声明

1. **非官方免费二创声明**：《轴伊模拟器》（JOI SIMULATOR）为面向虚拟主播 **轴伊 Joi（VirtuaReal）** 观众与社区的非官方免费同人作品，与官方及所属社团无任何商业关联；无广告、无内购、严禁任何形式的商业化分发或盈利行为。
2. **AI 辅助策展与原话核对声明**：游戏内 186 张故事卡原话与 558 条弹幕语料均摘自公开直播录播，由自动化流水线辅助筛选校验——`*筛选由AI完成，可能存在不准确的情况`。对于主播本人自述语境的卡片，原话弹窗提供精确到秒的 **B 站原录播跳转核对入口**，最终语义以原直播实况为准。
3. **观众隐私保护**：原始录播转写全文、弹幕 XML 原文件、提问箱原始投稿与全体观众个人昵称均在离线预处理阶段完成严格脱敏隔离，**绝不进入本代码仓、前端源码或构建产物**。

---

## 许可与权利声明

本仓库采用分类授权（与 `dsh-joi-channel-theme` 保持一致）：

- 源代码、确定性战斗与 Web Audio 逻辑、项目原创配置与文档文字采用 [MIT License](./LICENSE)；
- `web/src/battle/assets/` 与 `docs/assets/` 中由项目作者创作且依法有权许可的原创视觉贡献（100% 纯矢量像素 SVG：双皮肤立绘、轴芯模型、统一麦克风、186 张独立事件卡面、12 位首领、24 件外设图标、卡框与头图）采用 [CC BY-NC-SA 4.0](./LICENSE-ASSETS.md)，要求署名、非商业性使用及相同方式共享。

> [!WARNING]
> 两份许可证均只覆盖项目维护者或贡献者依法有权许可的原创部分，不授予轴伊Joi 的姓名、角色形象、设定、直播音视频与原话内容，以及 VirtuaReal、哔哩哔哩或其他第三方名称、商标、素材和参考资料的任何权利。

角色、品牌、语料边界与资料来源的完整说明见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)。

---

<p align="center">
  <sub>Unofficial fan project · Code MIT · Original assets CC BY-NC-SA 4.0 · 🍊</sub>
</p>
