# 《困困夜行电台 zzZ》游戏设计文档（GDD v3.0 · 核心规则与数值基线冻结稿）

> **文档状态**：`FROZEN_RULE_AND_NUMERICAL_BASELINE`（2026-12-09 经 Round 24 独立终审签字与 Owner 拍板冻结）  
> **适用边界**：本文档冻结的是**垂直切片核心玩法规则、确定性引擎契约、经济与 27 卡数值基线及合规门禁**；**不等同于产品体验验收完成**——排阵因果可读性、台词情绪共鸣、加时体感与重开意愿留待 Stage 3 Web/PWA 原型**红线 #10 真人试玩**独立验收。  
> **参考权威源码与实证基线**：`sim/rng.mjs`、`sim/content_slice_v0.3.mjs`、`sim/engine.mjs`、`sim/engine.test.mjs`（`22/22 PASS`）、`docs/reports/sim_v0.3.2_report.md`、`docs/v3_gameplay_roundtable_with_flowmap_v0.2.4_round24_review.md`。  
> **仓库定位约束**：正式公开代码仓（`Code/Joi Simulator/`，预定推远端 GitHub）仅承接本文档、确定性核心引擎与**经校验脱敏后的 `v3.0` 公开内容包**；原始 102 期转写、弹幕、提问箱与 411 位大航海昵称永久隔离在私有素材仓，绝不进入公开代码仓或前端构建产物。

---

## 一、项目定位与 Owner 六条硬前提（O1–O6）

- **项目定位**：虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人游戏，手机竖屏优先（`390×844` 基准）文字像素深夜电台风格概率 Roguelike Web/PWA（纯静态前端、零后端、无广告无内购、存档码 + JSON 本地备份）。
- **不可违背前提（Owner 裁定 O1–O6）**：
  1. **O1 双核目标**：优先**肉鸽爽快**，同时保留与用户的**情感连接**。
  2. **O2 校对红线边界**：「严禁编造或润色轴伊台词」仅约束转录脚本校对，**不约束游戏内二创文案**。
  3. **O3 台词三档边界**：游戏台词分 `原话（verbatim）/ 改编（adapted，须标「取材自」）/ 二创（original）` 三档——真假题真选项仅用原话、干扰项仅用二创；卡面与图鉴原话优先、允许标「取材自」的改编版；**纯二创不上卡面、图鉴与战报海报**。
  4. **O4 玩家身份与叙事**：玩家**扮演主播轴伊**（非观众），周二～周六结算采用 **A′ 陪伴服回放**（轴芯回放周一录播对抗现实压力），清晰区分「局内虚构节目与回信 / 历史考据真假题 / 真实录播素材出处」三层叙事。
  5. **O5 裁剪唯一标尺**：系统留存或裁剪，**只看「少了它整个游戏还好不好玩」**，不以实现难易为由砍核心职能。
  6. **O6 原话质量闭环**：**不做人工音频复核**；所有标为「原话」的句子统一采用 4-Pass 精校转写 + 两项自动检查（对应时间段转写子序列校验 + 提问箱四态门禁）+ 前端固定展示 `*筛选由AI完成，可能存在不准确的情况` + **游戏内一键原话报错入口**（自动携带 `quote_id`、`pack_version`、展示文本及允许跳转时的 `bvid + timestamp`）。

---

## 二、核心循环与 12 步单局流程

### 2.1 四周主线全局流

```mermaid
flowchart TD
    S["开局：生成/输入 Seed → 抽出关底 Boss (+首版明牌标签) → 起手 4 卡 + 15🔥 + 100 HP"] --> W["进入第 W 周 (W = 1..4)"]
    W --> L["开播回信 (W2–W4：引用上周真实日志) + 本周预告 (压力 / 特殊场次 / Boss 规则)"]
    L --> M1["周一·段落 1：卡组段 (3选1 / 提问箱专场4选1 → 原槽换入或跳过 +3🔥)"]
    M1 --> M2["周一·段落 2：提问箱段 (先选构筑换卡或跳过 +3🔥；附可跳过历史原话真假题)"]
    M2 --> M3["周一·段落 3：读弹幕段 (选卡原槽换入或跳过 +3🔥)"]
    M3 --> OT["熬夜加时明牌二选一 (方案 A)：准点 +8🔥 vs 加播 2选1高稀有明牌 Lv0 + 本周压力 +8%"]
    OT --> WB["下播前自由顺序制作整理循环：单卡强化(12/20🔥) / 买换设备(10🔥返5🔥,本周≤1次) / 扩第5槽(24🔥,整局1次原子补位) / 无限重排"]
    WB -->|点击晚安下播| GN["晚安下播弹幕演出 (共识晚安弹幕)"]
    GN --> RP["周二～周六自动回放 (因果高亮 / 1× 2× 跳过 / 逐日复盘)"]
    RP --> END{"本周结算"}
    END -->|HP ≤ 0 或 W4 未清零| LOSE["败局片尾回信 → 战报 / 图鉴 / 报错入口 / 本地存档"]
    END -->|W4 清零| WIN["通关片尾回信 → 战报 / 图鉴 / 报错入口 / 本地存档"]
    END -->|W1–W3 清零或扣血后 HP > 0| NEXT["记录本周真实事件日志 + 发放热度 → 进入 W+1"]
    NEXT --> W
```

### 2.2 关键流程细则
1. **周一三段逐段换卡**：每段即时结算原槽换入（展示断链/协同预览与 `Lv1` 继承提示）或选择不换领取 `+3🔥`；提问箱真假题可随时跳过，猜对仅发小额局内提示/小额奖励，不锁死构筑，答后揭晓真实出处与允许跳转时的双保险 B 站空降。
2. **扩第 5 槽原子规则**：制作整理循环内支付 `24🔥` 后，**立即弹出固定 3 选 1 候选（不受提问箱专场 4 选 1 影响）且必须选 1 张填满第 5 槽**，不可跳过/不换，完成后返回整理面板；整局仅限 1 次，消耗 `draft` 独立流。
3. **自由顺序制作整理循环**：单卡强化（每卡上限 `Lv2`）、设备买换（每周最多 1 次**成功**交易，余额不足/取消不耗次数）、扩第 5 槽（整局 1 次）、重排槽位（无限次）可按任意顺序交互操作，直至玩家点击【晚安！下播！】。
4. **晚安下播与自动回放**：播放真实高共识晚安弹幕（`晚安喜欢你 / 晚安轴宝 / 下班儿下班儿下班儿`）后直接进入周二～周六（手机版为 4 天）全自动因果高亮回放。

---

## 三、确定性引擎契约（前后端/模拟器唯一真值）

正式前端（Stage 3 Web/PWA）必须直接复用 `sim/rng.mjs` + `sim/engine.mjs`，严禁重写第二套战斗公式。

### 3.1 随机数隔离与事件级 Counter-based RNG
- **独立根流**：`createStreamRng(runSeed, streamName, subKey)` 使用 `fnv1a32("${runSeed}|${streamName}|${subKey}")` 驱动 `mulberry32`，严格隔离 4 条根流：`setup`（Boss / 标签 / 特殊场次序列）、`quiz`（真假题）、`draft`（三选一 / 加播明牌 / 扩槽补位 / 商店设备）、`battle`（战斗判定）。猜题或跳过消耗 `0` 战斗随机数。
- **战斗事件级 Counter-based RNG（零顺序串扰）**：战斗内每一次判定均由纯整数哈希独立派生，绝不共享顺序游标：
  - `battleRollUnit(seedInt, week, day, slotIdx, triggerIdx, eventType)` 将 `(seedInt, week+1, day+1, slotIdx+1, triggerIdx+1, evCode)` 依次经 5 次 `mix32` 混洗映射至 `[0, 1)`，`battleRoll100(...)` 返回 `1..100`；
  - `EVENT_TYPE_CODE`：`main_roll = 1`、`overflow_rem = 2`、`crit = 3`、`repeat_self = 4`、`reroll_left = 5`、`boss_check = 6`；
  - 保证槽位 `0` 额外发生自身复读、左邻重骰或溢出多段时，**绝不偏移**槽位 `1..N-1` 的主扫描或暴击结果。
- **商店设备抽样确定性门禁（Stage 3 公开挑战 Seed 前强制完成）**：商店每周期抽取 2 件设备须统一使用 `engine.mjs` 导出的**显式 Fisher–Yates 洗牌**（`drawShopDevices`），严禁使用 `.sort(() => rng.next() - 0.5)`，并附固定 Seed 顺序快照单测以保证跨浏览器完全一致。

### 3.2 六类独立计数器与读写边界

| 计数器 | 定义 | 允许读取方 | 禁止混淆 |
|---|---|---|---|
| `round_trigger_events` | 本回合全部真实成功触发事件（主触发 + 成功自身复读 + 成功左邻重骰） | `boss_05` 反震、`ON_NTH_TRIGGER_ECHO`、`combo_repeat`、`dev_03` 充能判定、战报真实统计 | 不含 `dev_06` 镜像、不含回响与弹幕 |
| `round_trigger_score` | 路线 3 终局计分 = `round_trigger_events + dev_06 计分镜像` | 路线 3 终局卡 `rp_09 轴芯造月` | 不得触发任何事件型效果、Combo 或反震 |
| `round_cold_slots` | 主扫描阶段最终 0 次主触发的槽位数（单槽单回合最多 `+1`） | 路线 2 终局卡 `cd_09`、`SCALE_BY_COLD`、`combo_cold`、`dev_03` 充能 | 左邻重骰命中不追溯删除原槽冷场记录 |
| `consecutive_success_slots` | 从 `slot[0]` 起连续主扫描成功的槽位数（遇首个冷场槽即锁定停止） | 路线 1 终局卡 `ov_09`、`SCALE_BY_CONSECUTIVE`、`dev_04` | 单槽溢出触发多次仍计 `1` 槽 |
| `round_echoes` | `ON_NTH_TRIGGER_ECHO` 当日触发次数（每日上限 `3`） | 战报 / 限制器 | 不计入真实触发事件与弹幕 |
| `round_barrage_events` / `round_barrage_score` | `events` 计全部真实弹幕（含卡牌、设备、暴击、Combo）；`score` 仅计卡牌主动/冷场弹幕 | `events` 供穿甲结算与 `tag_barrage_dampen`；`score` 供首版路线 4 读 | 设备/暴击/Combo 弹幕不进路线 4 计分 |

### 3.3 触发率公式（F2）、规则替换与触发上限
1. **唯一有效触发率公式**：  
   `P_eff = clamp(P_base + ΔP_upgrade + min(ΔP_right_buff_family, +90) + ΔP_all_prob + ΔP_device + ΔP_edition + ΔP_boss + ΔP_tag, 5, 350)`
   - `BUFF_RIGHT_PROB` 家族累加封顶 `+90%`；`BUFF_ALL_PROB` 与设备/场次/Boss/标签在族上限之外；最终单次裁切至 `[5%, 350%]`（`5%` 下限适用全部负面修正）。
2. **规则替换与上限优先级**：先执行设备规则替换（如 `dev_02` 在 `P_eff > 100%` 时将多段溢出压缩为 `1` 次 `min(P_eff/100%, 2.0)` 倍主触发并抑制本槽派生），再执行次数上限且取最严 `min()`。
3. **`ed_03 感冒了`**：`all_trigger_cap = 2`（按目标槽位统计：主触发 + 自身复读 + 左邻重骰命中该槽合计当日最多 `2` 次真实触发；`dev_06` 镜像与回响不占此上限；与 `dev_02` 叠加时先改写为 `1` 次再与 `2` 取 `min()`，确定为 `1` 次）。

### 3.4 派生边界、强化边界、`boss_05` 时序与回合末 6 步
- **派生边界**：自身复读（单槽每回合最多 `2` 次）与左邻重骰（全轨每回合最多 `4` 次）均不传递右邻概率，左邻重骰不再二次触发重骰；基础暴击率 `8%`（上限 `60%`）、暴击倍率 `×2.0`、暴击附带 `1` 条 `+6` 穿甲弹幕（独立伤害包）。
- **强化边界（严格锁定）**：单卡最多强化 `2` 次（`+1: 12🔥`、`+2: 20🔥`），`upgrade_mode` 为卡面固定属性：
  - `standard`：每级 `base_prob + 15%`、`base_relief × 1.35^lv`；
  - `cold_safe`：保持 `base_prob` 不变，每级 `base_relief × 1.50^lv`；
  - **副效果不膨胀红线**：强化仅作用于上述基础字段，**`ON_COLD_PROC` 等副效果固定数值严格不随 `upgrade_level` 乘算放大**；未来若需可成长副效果，必须新增独立显式效果类型，不得暗中复用强化等级乘区。
- **`boss_05` 反震时序与定位（正式定义为「软反制」）**：每次真实成功触发先分配 `event_id` 并使 `round_trigger_events += 1` → 若 `≥ 7`，立即扣 **`4 HP`** 并令该次主解压与穿甲加成 **`×0.5`** → 完成本事件伤害包后检查 `HP ≤ 0`（归零立即中止当日后续派生、剩余槽位与后续日期，直接进败局）。设计定位为**对高频构筑施加可观测压力并在部分局面改变排阵与胜负的软反制**，而非令复读流不可胜的硬克制。
- **每日回合末 6 步**：
  1. 完成本日全部槽位主扫描与派生触发（若持有上回合 `dev_03` 充能，在当日首个主扫描成功卡的首段消耗释放）；
  2. `dev_03` 原子刷新：先无条件清除未消耗的旧充能 → 若当日未清零且满足 `round_cold_slots ≥ 1 && round_trigger_events ≤ 4`，生成 `1` 格仅供紧邻下一回合使用的新充能；
  3. 结算三组纯战斗 Combo（见 3.5）；
  4. 更新本日累计进度；
  5. 若为 Day 3 且 Boss 为 `boss_02`，以结算完 Day 3 后的累计进度检查 `< 55%` → 若成立，按本周**原始目标压力**增加 `+20%`；
  6. 检查 `progress ≥ target` → 达成则提前清零本周（提前清零奖 `(total_days - clear_day) × 3🔥`）；未清零则进下一天。周末仍未清零：末周直接败局；非末周按 `clamp(ceil(45 × (target - progress) / target), 8, 65)` 扣血，扣血后 `HP > 0` 发固定保底 `8🔥`，`HP ≤ 0` 立即败局。

### 3.5 三组纯战斗 Combo（含 `combo_cold` 双门槛精确事件口径）

| Combo | 冻结触发条件 | 结算效果 | 计数与边界口径 |
|---|---|---|---|
| **`combo_overflow`** | `round_cold_slots === 0 && hadOverflowToday` | 当日总解压追加 **`+15%`** | `hadOverflowToday` 在任意槽发生真实多段溢出（`mainCount ≥ 2`）或 `dev_02` 压缩溢出时置真 |
| **`combo_cold`** | **`round_cold_slots >= 2 && coldCardTriggersToday >= 2`** | 发射 **`2×8`** 穿甲弹幕（不计路线 4 弹幕分）+ 次日冷场体系（`ON_COLD_PROC` / `SCALE_BY_COLD` / `ENDGAME_COLD_BURST`）获得 **`×1.32`** 倍率 | `coldCardTriggersToday` **按事件次数**累计以下 3 类响应：① 主扫描冷场触发 `ON_COLD_PROC`（每次 `+1`）；② 真实触发结算 `SCALE_BY_COLD` 且此时 `round_cold_slots > 0`（每次 `+1`）；③ 真实触发结算 `ENDGAME_COLD_BURST` 且此时 `round_cold_slots > 0`（每次 `+1`）。同一槽位多段触发 ②/③ 可累计；**派生触发绝不递归产生新的 `ON_COLD_PROC`** |
| **`combo_repeat`** | `round_trigger_events >= (nSlots >= 5 ? 8 : 7)` 且本周未触发过 | 固定追加 **`+50`** 解压（每周限 1 次） | 仅读取真实触发事件数 `round_trigger_events`，不读 `dev_06` 镜像 |

### 3.6 抽卡唯一性、W2 终局保底与槽位 `Lv1` 强化继承边界
1. **节目单唯一性（`drawDraftOptions`）**：
   - 按稳定 `card_id` 判定，仅排除**当前已装备槽位**与本轮已抽出的同批选项；单次普通三选一中同一路线最多出现 `2` 张；
   - 被替换离场的卡自动回归候选池，且再次抽出时强制重置为 `Lv0`（正常选卡）；
   - 终局卡保底、公共桥梁卡与加播候选均严格遵守唯一性合法检查；
   - 池耗尽采用三层确定性回退（放宽单批路线限制 → 放宽稀有度 → 按 `card_id` 字典序回退未装备起手卡），绝不无限重抽、绝不污染战斗流。
2. **W2 终局卡定向可见保底（`resolveRouteCommitment`）**：
   - 仅依据当前可见阵容判定：当某路线已装备卡数 **`≥ 2`** 时建立路线承诺（平票按最左槽位出现顺序确定性决胜）；
   - 在保底尚未触发前，若玩家主动转型且新路线已装备卡数**严格超过**原承诺路线，允许至多 **`1` 次改绑**；保底触发后禁止再次改绑；
   - 自 **W2 第 2 段**起，若对应终局卡（`ov_09 / cd_09 / rp_09`）本局从未见过且未装备，则保底将其注入该段候选（**仅保证可见，绝不强制选择**，玩家可放弃换其他卡或领 `+3🔥`）。
3. **槽位 `Lv1` 强化投资继承（`applySlotSwap`，一次性沉没成本保护）**：
   - 仅限**同一槽位直接替换**生效；旧卡 `upgrade_level ≥ 1` 时新卡至多继承 **`1` 级**（最终等级 `min(2, max(incomingLv, 1))`）；
   - 离场旧卡强化立即清零（`Lv0`），严禁换出再换回复制强化；
   - **严禁继承**旧卡的 `upgrade_mode`、蓄力或任何特殊状态；保底换入执行完全相同规则，不额外赠送强化。

---

## 四、经济与四周节奏冻结基线

| 项目 | 冻结参数 | 说明与依据 |
|---|---|---|
| **主线长度** | **4 周** | 契合「一个月四个周一」叙事结构与三路线完整发育空间，并与 `v0.3.2` 基线共同成立（不声称非等难度 3 周对照构成唯一数学最优证明） |
| **每周目标压力** | **`[180, 440, 860, 1440]`** | W4 / W1 = `8.0×` 真实肉鸽增幅 |
| **初始热度 / 不换补偿 / 利息** | **`15🔥` / `+3🔥` / 无默认利息** | `always_pass = 0.0%`；周一 12 段中健康策略约 `5–6` 段保留旧阵换热度 |
| **通关与失败热度** | 清零：`11 + 2×week + overflow(0..4)` + 提前清零 `3🔥/天`；非末周失败（扣血后 `HP>0`）：固定 `8🔥` | 与扩槽（`24🔥`）、设备（`10🔥`）、强化（`12 / 20🔥`）形成真实预算取舍 |
| **设备经济** | **`10🔥` 购入 / 换购返 `5🔥`**（单槽、每周限 `1` 次成功交易） | 保持局内换装活性，同时对强化产生真实机会成本（`-0.29 ~ -0.46` 次强化） |
| **熬夜加时（方案 A）** | 准点 **`+8🔥`** vs 加播 **2 选 1 高稀有明牌（`Lv0`）+ 本周目标 `+8%`** | `v0.3.2` 实测 `adaptive_exec 78.8% > always_ontime 76.2% >> always_overtime 42.1%`，零强度膨胀 |
| **随机下限 vs 新手基线区分** | 区分纯随机下限（`random = 0.15%`：全程随机换卡/弃牌/买装/加时且零排阵）与弱新手基线（`novice_policy`） | Stage 3 前在 `sim_v0.3.2_addendum.md` 补录 `novice_policy` 轻量对照，不把纯随机低胜率误判为新手不可玩 |

---

## 五、冻结内容数值总表（垂直切片 4 起手 + 27 卡 + 6 设备 + 6 场次 + 6 Boss × 6 Tag）

> Stage 2 素材策展必须严格 1:1 绑定下表 `id / route / rarity / upgrade_mode / base_prob / base_relief / effects`，**不得自行修改机制或数值**；若真实原话语义与某卡机制不匹配，应更换素材而非扭曲数值。

### 5.1 4 张起手卡（`STARTER_CARDS`）

| ID | 占位名 | 主持动作 | 语义角色 | 强化模式 | 基础概率 | 基础解压 | 效果 |
|---|---|---|---|---|---:|---:|---|
| `st_01` | 晚上好，新的一周辛苦了 | 垫话 | `transition` | `standard` | `65%` | `14` | `BUFF_RIGHT_PROB +10` |
| `st_02` | 先喝口水再慢慢聊 | 暖场 | `transition` | `standard` | `60%` | `12` | `HEAL_HP +2` |
| `st_03` | 今晚稍微摸会儿鱼 | 闲聊 | `transition` | `standard` | `70%` | `16` | 无 |
| `st_04` | 弹幕先刷起来！ | 互动 | `audience_callout` | `standard` | `55%` | `10` | `SPAWN_BARRAGE 1×6` |

### 5.2 27 张切片路线卡（`SLICE_CARDS`，与 `sim/content_slice_v0.3.mjs` 100% 一致）

| ID | 路线 | 稀有度 | 主持动作 | 语义角色 | 强化模式 | 概率 | 解压 | 冻结效果参数 |
|---|---|---|---|---|---|---:|---:|---|
| `ov_01` | `overflow` | `common` | 垫话 | `transition` | `standard` | `65%` | `14` | `BUFF_RIGHT_PROB +14` |
| `ov_02` | `overflow` | `common` | 垫话 | `transition` | `standard` | `64%` | `14` | `BUFF_RIGHT_PROB +15` |
| `ov_03` | `overflow` | `common` | 垫话 | `transition` | `standard` | `66%` | `13` | `BUFF_ALL_PROB +6` |
| `ov_04` | `overflow` | `rare` | 接梗 | `transition` | `standard` | `68%` | `15` | `BUFF_RIGHT_PROB +20` |
| `ov_05` | `overflow` | `rare` | 垫话 | `transition` | `standard` | `66%` | `15` | `BUFF_ALL_PROB +9` |
| `ov_06` | `overflow` | `rare` | 接梗 | `transition` | `standard` | `70%` | `15` | `BUFF_RIGHT_PROB +16`；`SCALE_BY_CONSECUTIVE +4/槽` |
| `ov_07` | `overflow` | `epic` | 垫话 | `transition` | `standard` | `70%` | `16` | `BUFF_RIGHT_PROB +26`；`BUFF_ALL_PROB +9` |
| `ov_08` | `overflow` | `epic` | 接梗 | `transition` | `standard` | `72%` | `16` | `SCALE_BY_CONSECUTIVE +6/槽` |
| `ov_09` | `overflow` | `epic` *(终局)* | 收尾 | `transition` | `standard` | `74%` | `16` | `ENDGAME_OVERFLOW_STREAK [0, 8, 18, 32, 50, 72]` |
| `cd_01` | `cold` | `common` | 冷场 | `recover_from_silence` | `cold_safe` | `32%` | `10` | `ON_COLD_PROC relief:12` |
| `cd_02` | `cold` | `common` | 冷场 | `recover_from_silence` | `cold_safe` | `28%` | `11` | `ON_COLD_PROC relief:14` |
| `cd_03` | `cold` | `common` | 救场 | `recover_from_silence` | `standard` | `64%` | `13` | `SCALE_BY_COLD +9/冷场` |
| `cd_04` | `cold` | `rare` | 冷场 | `recover_from_silence` | `cold_safe` | `26%` | `11` | `ON_COLD_PROC relief:16, heal_hp:3` |
| `cd_05` | `cold` | `rare` | 救场 | `recover_from_silence` | `standard` | `68%` | `14` | `SCALE_BY_COLD +13/冷场` |
| `cd_06` | `cold` | `rare` | 冷场 | `recover_from_silence` | `cold_safe` | `32%` | `11` | `ON_COLD_PROC relief:10, barrage:2×5` |
| `cd_07` | `cold` | `epic` | 冷场 | `recover_from_silence` | `cold_safe` | `25%` | `13` | `ON_COLD_PROC relief:15, barrage:2×7` |
| `cd_08` | `cold` | `epic` | 救场 | `recover_from_silence` | `standard` | `72%` | `16` | `SCALE_BY_COLD +18/冷场`；`HEAL_HP +4` |
| `cd_09` | `cold` | `epic` *(终局)* | 收尾 | `recover_from_silence` | `standard` | `74%` | `16` | `ENDGAME_COLD_BURST per_cold:37 (piercing)`；`HEAL_HP +4` |
| `rp_01` | `repeat` | `common` | 复读 | `intentional_repetition` | `standard` | `64%` | `12` | `REPEAT_SELF_CHANCE 48%` |
| `rp_02` | `repeat` | `common` | 复读 | `intentional_repetition` | `standard` | `66%` | `12` | `TRIGGER_LEFT_CHANCE 52%` |
| `rp_03` | `repeat` | `common` | 互动 | `audience_callout` | `standard` | `66%` | `12` | `SPAWN_BARRAGE 2×7` |
| `rp_04` | `repeat` | `rare` | 复读 | `intentional_repetition` | `standard` | `68%` | `13` | `REPEAT_SELF_CHANCE 58%` |
| `rp_05` | `repeat` | `rare` | 复读 | `intentional_repetition` | `standard` | `70%` | `13` | `TRIGGER_LEFT_CHANCE 62%` |
| `rp_06` | `repeat` | `rare` | 接梗 | `audience_callout` | `standard` | `68%` | `13` | `ON_NTH_TRIGGER_ECHO nth:3, dmg:16`；`SPAWN_BARRAGE 2×6` |
| `rp_07` | `repeat` | `epic` | 复读 | `intentional_repetition` | `standard` | `70%` | `14` | `REPEAT_SELF_CHANCE 62%`；`SPAWN_BARRAGE 2×6` |
| `rp_08` | `repeat` | `epic` | 接梗 | `audience_callout` | `standard` | `72%` | `14` | `TRIGGER_LEFT_CHANCE 64%`；`ON_NTH_TRIGGER_ECHO nth:2, dmg:14` |
| `rp_09` | `repeat` | `epic` *(终局)* | 收尾 | `audience_callout` | `standard` | `74%` | `16` | `ENDGAME_TRIGGER_SCORE t1(1..5):12, t2(6..8):6, cap:92` |

### 5.3 6 件设备（统一 `10🔥` 购入 / 换购返 `5🔥`）

| ID | 名称 | 定位 | 冻结规则 |
|---|---|---|---|
| `dev_01` | 直连麦（无降噪） | 跨路线概率修补 | 某槽主扫描冷场时，赋予右邻独立设备概率 `+25%`（在右邻族 `+90%` 上限之外） |
| `dev_02` | 静音弹幕池 (`V2`) | 溢出/防反震转换 | 任意槽 `P_eff > 100%` 时先于上限压缩为 `1` 次主触发，基础解压 `× min(P_eff/100%, 2.0)`，抑制该槽多段派生与多段右邻传递，**零固定弹幕** |
| `dev_03` | 备用电池 (`T2`) | 跨路线蓄力节奏 | 回合末先清旧充能；若未清零且 `round_cold_slots ≥ 1 && round_trigger_events ≤ 4`，生成 `1` 格次日充能，使次日首张主扫描成功卡基础解压 **`×1.50`**，**零固定弹幕** |
| `dev_04` | 提词器备忘录 | 溢出连胜放大 | 从 `slot[1]` 起，只要当前保持零冷场连胜，获得概率 **`+10%`** 与基础解压 **`×1.16`** |
| `dev_05` | 罐头笑声按钮 (`B`) | 冷场乘区与暴击标记 | 冷场卡返还与冷场加成 **`×1.20`**；每次冷场生成笑声标记（每日最多 3 次），令下次触发暴击率 **`+20%`** 且暴击倍率 **`+0.20×`**，**零固定弹幕** |
| `dev_06` | 回声混响器 | 复读衍生引擎 | 派生触发（自身复读 / 左邻重骰）基础解压 **`×1.18`**；每次成功派生额外授予 `1` 点 `round_trigger_score` 计分镜像并发射 `1` 条 **`7`** 伤弹幕（每日上限 **`2`** 次）；镜像绝不计入真实触发事件 |

### 5.4 6 个真实特殊场次（中间周 W2–W3 不重复抽取，关底 Boss 周不叠加）

| ID | 名称 | 真实录播日期 | 冻结规则 |
|---|---|---|---|
| `ed_01` | 手机版 | `2025-03-31` | 本周仅 `4` 回合（周二～周五），提前清零奖按 `4 - clear_day` 算 |
| `ed_02` | 微早版 | `2026-02-23` | 本周熬夜加播压力代价减半（`+8% → +4%`） |
| `ed_03` | 感冒了 | `2025-05-05` | 单槽每回合真实触发总数上限 `all_trigger_cap = 2` |
| `ed_04` | 真的困 | `2025-03-24` | Day 1–2 全轨触发率 `-15%`（受 `5%` 下限约束） |
| `ed_05` | 提问箱专场 | `2026-07-22` | 周一三段选牌变为 `4` 选 `1` 且冷场卡权重 `×1.35`（扩第 5 槽仍固定 `3` 选 `1`） |
| `ed_06` | LIVE 后 | `2026-07-21` | 跳过本周提问箱真假题，商店设备售价 `-4🔥`（`10🔥 → 6🔥`） |

### 5.5 6 个 Boss（切片默认池 `boss_02 / boss_03 / boss_05`）与 6×6 标签黑名单
- **Boss 机制**：
  - `boss_01 周一 N 班幽灵`：Day 2 & Day 4 全轨触发率 `-12%`；
  - `boss_02 起飞的冬季电费账单` *(切片)*：Day 3 解压结算后累计进度 `<55%`，则按原始目标压力 `+20%`；
  - `boss_03 论文预答辩魔像` *(切片)*：前 `30%` 压力条对普通主解压减伤 `35%`（弹幕与暴击独立无视）；
  - `boss_04 红叉判官（词条审稿）`：每回合由事件 RNG 选中 `1` 个中间槽（`slot[1..N-2]`），禁右邻传递与派生复读/重骰，但主扫描基础解压 `+30%`；
  - `boss_05 越自然越刻意之走廊` *(切片，软反制)*：每回合第 `7` 次及以后真实成功触发立即扣 `4 HP` 且该次主解压/穿甲加成减半；
  - `boss_06 AI 逆向复制体`：每回合随机选中 `1` 个普通/稀有槽，触发率 `-25%`。
- **6 个随机标签（仅关底 Boss 周生效，Week 1 明牌）**：`tag_early_eight`（1 号槽 `-15%`）、`tag_light_armor`（前 15% 减伤 25%）、`tag_first_crit_block`（每日首暴倍率抵消，弹幕照发）、`tag_day1_chill`（Day 1 全轨 `-12%`，Day 4–5 主解压 `+10%`）、`tag_barrage_dampen`（第 5 条起弹幕伤害 `-2`，最低 2）、`tag_slot_tax`（尾槽主解压 `-15%`，前置槽 `+8%`）。
- **冻结黑名单（`BOSS_TAG_BLACKLIST`，过滤兼容子集后再抽签，零重抽污染）**：
  - `boss_01`: `tag_day1_chill`
  - `boss_02`: `tag_light_armor`、`tag_day1_chill`
  - `boss_03`: `tag_light_armor`、`tag_barrage_dampen`
  - `boss_04`: `tag_slot_tax`
  - `boss_05`: `tag_first_crit_block`
  - `boss_06`: `tag_early_eight`

---

## 六、素材策展、三层叙事与合规红线

1. **真假题规范**：切片产出 `60–80` 道，每题严格 `1` 真 `2` 假；真选项必须是 `askbox_state == "streamer_self_statement"` 的逐字原话（`≤28` 字），2 个干扰项为贴合轴伊口癖的纯二创（整题 `≤90` 字，三选项字数相近防长度猜题）。
2. **提问箱四态门禁（由 `validate_content_pack.py` 自动执行）**：
   - `submission_reading`（念投稿段）：**硬拦，严禁入库**；
   - `pending_review`（念投稿后 `90` 秒窗或未精确定位区间未人工归类）：**硬拦**；
   - `submission_response`（对投稿回应）：允许入非跳转参考语料，但**强制 `allow_bilibili_jump = false`**，**禁入真假题真选项**，**禁止在题干复述原投稿**（保护含 68 条实名投稿在内的投稿人隐私）；
   - `streamer_self_statement`（主播纯自述）：唯一可进真假题真选项并开放双保险 B 站空降跳转的状态。
3. **脱敏与人物边界**：
   - 411 位大航海粉丝昵称（`data/reference/fan_nicknames.json`）及敏感隐私词绝不进入任何公开内容包或前端构建产物；
   - 垂直切片原型暂不出现其他真人主播名字（首版 v1.0 再按 5 条件放极少数友好且离不开名字的真实原话）；
   - 局内跨周回信与片尾回信仅引用本局真实事件日志，严禁暗示其出自真实录播；
   - 原话图鉴与卡牌详情固定展示 `*筛选由AI完成，可能存在不准确的情况`，并内置 O6 结构化一键报错入口。

---

## 七、Stage 3 工程门禁、红线 #10 真人试玩验收单与首版演进

### 7.1 Round 24 指定的正式代码仓工程收口项（走 Einzbern 工单，不重调冻结数值）
1. 在正式代码仓将商店抽样统一改为**显式 Fisher–Yates 洗牌**并补固定 Seed 顺序快照测试（公开挑战 Seed 上线前必过）；
2. 扩展 `engine.test.mjs`：覆盖 `combo_cold` 双门槛与派生不递归 `ON_COLD_PROC` 边界，并扩展 Test 3 覆盖 `reroll_left / overflow / crit / boss_check` 跨事件隔离；
3. 修正 `_scoreOrderFast` 中 `dev_03` 估值偏差并补 `novice_policy` 轻量附表核对；
4. 升级 `validate_content_pack.py`（v3.0 Schema、冻结数值一致、逐字子序列、411 昵称、提问箱四态门禁），公开前端构建增加自动化脱敏产物扫描。

### 7.2 红线 #10 真人试玩独立验收单（Round 24 §7 观察项 + 非阻塞残余观察项）
1. 玩家在不看规则文档的情况下，能否理解三条路线的差别；
2. 玩家能否从 Boss 预告理解为何需要调排阵或换设备（尤其对 `boss_05` 软反制的压迫感）；
3. 玩家能否解释自己为什么选择准点（`+8🔥`）或熬夜加播（`Lv0` 明牌 + `+8%`）；
4. 玩家对 W2 终局卡保底的体感是「帮我完成构筑」还是「系统替我决定构筑」；
5. 玩家败局后是否知道下一局可以尝试什么不同策略；
6. 玩家是否愿意继续读轴芯回信，以及回信是否准确引用本局真实事件；
7. 顺带观察 3 项非阻塞残余信号：冷场终局卡 `cd_09` 单卡集中度（`46.7%`）、早期冷场单卡是否让人感觉每局必先抓冷场白值、`dev_03` 在真人手里的真实实用度。

### 7.3 首版（v1.0）扩展路线（切片通过真人试玩后启动）
- 流派从 3 条扩至 **5 流派**（新增路线 4「弹幕洪流」读 `round_barrage_score` + 路线 5A「低频蓄力单发」读独立跨回合蓄力资源；每局启用「3 条主路线 + 公共桥梁池」且开局玩家至少自选 1 条）；
- Boss 从切片 3 个扩至 **6–8 个具名 Boss**，全面启用 6 个开局明牌随机标签与黑名单，设备扩至 10–12 件。
