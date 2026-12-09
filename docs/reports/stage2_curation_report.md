# Stage 2 真实素材策展与 v3.0 校验报告（`stage2_curation_report`）

> **产出日期**：2026-12-09  
> **适用基线**：`docs/GDD_v3.0.md`、`sim/content_slice_v0.3.mjs`（`FROZEN_BASELINE_V0_3_2`）  
> **脱敏产物**：`data/curated/quotes_pool_v3.0.json`（`99` 条净句）、`data/curated/content_pack_v3.0.json`（`4` 起手 + `27` 切片卡 + `6` 设备 + `6` 特殊场次 + `6` Boss × `6` Tag + `72` 真假题 + `4` 情绪回信模板 + 共识演出/晚安弹幕 + 战报海报）

---

## 1. 全量语料期数与月份分布（102 期 / 121 分 P / 24 个月）

从 `data/catalog/episodes_index.json` 统计，全量私有语料覆盖 **2024-12 至 2026-11 共 24 个连续自然月、102 期直播回放（121 个分 P）**。本次 v3.0 策展共沉淀 **`99` 条** 经 O6 子序列与提问箱四态门禁校验的 `streamer_self_statement` 原话（覆盖 **`75` 期独立录播、全部 `24` 个月**），其中 **`72` 道真假原话题精准覆盖 `72` 期不同录播（每月稳定 `3` 题）**。

| 年月 | 语料总期数 | 本次入选真假题数 | 本次入选总原话数 | 年月 | 语料总期数 | 本次入选真假题数 | 本次入选总原话数 |
|---|---:|---:|---:|---|---:|---:|---:|
| `2024-12` | 5 | 3 | 8 | `2025-12` | 5 | 3 | 4 |
| `2025-01` | 4 | 3 | 5 | `2026-01` | 4 | 3 | 3 |
| `2025-02` | 3 | 3 | 4 | `2026-02` | 3 | 3 | 4 |
| `2025-03` | 6 | 3 | 3 | `2026-03` | 5 | 3 | 4 |
| `2025-04` | 3 | 3 | 4 | `2026-04` | 3 | 3 | 5 |
| `2025-05` | 4 | 3 | 3 | `2026-05` | 4 | 3 | 4 |
| `2025-06` | 5 | 3 | 3 | `2026-06` | 5 | 3 | 3 |
| `2025-07` | 4 | 3 | 3 | `2026-07` | 5 | 3 | 3 |
| `2025-08` | 4 | 3 | 3 | `2026-08` | 4 | 3 | 3 |
| `2025-09` | 5 | 3 | 3 | `2026-09` | 4 | 3 | 5 |
| `2025-10` | 4 | 3 | 3 | `2026-10` | 4 | 3 | 4 |
| `2025-11` | 4 | 3 | 4 | `2026-11` | 5 | 3 | 9 |
| **小计** | **51** | **36** | **46** | **小计** | **51** | **36** | **53** |

---

## 2. 提问箱四态门禁与拦截统计

基于 `data/askbox/episodes_askbox_index.json` 与 `data/askbox/by_episode/*.json`（全部 102 期均具备分期索引）执行自动门禁：

- **全库投稿与命中基线**：
  - 时间窗内总投稿记录：`5,583` 条（覆盖 `102 / 102` 期）；
  - 直播期间归档：`2,676` 条；推测本期实读：`2,787` 条（覆盖 `100 / 102` 期，含 `2,736` 条独立提问）；
  - 转写精确命中念投稿段（`matched_in_transcript=true`）：**`1,741` 段**（覆盖 `97 / 102` 期，`matched_segment_idx` 解析错误率 **`0`**）；
  - 实名投稿记录（`is_real_name=true`）：`96` 条窗口记录（`68` 条独立投稿），已随念投稿段与关键词清洗全量隔离。
- **四态门禁策略与校验结果**：
  1. `submission_reading`（念投稿段）与 `pending_review`（念投稿后 `90s` 窗/未定位未归类）：**硬拦（`exit 1`）**；本次策展入库 **`0` 条**。
  2. 念投稿命中段重叠与 `[seg_start - 5s, seg_end + 95s]` 保护窗：选材阶段主动避开全部 `1,741` 个命中段及念后 `95s` 保护窗（入库重叠 **`0` 条**）。
  3. `submission_response`（对投稿回应）：校验器强制拦截 `allow_bilibili_jump=true`、真假题真选项与原投稿复述；本次垂直切片入库 **`0` 条**（全部 `99` 条均取自纯净非投稿期）。
  4. `streamer_self_statement`（主播纯自述）：入库 **`99 / 99` 条**（`100%`），全部通过 O6 4-Pass ASR 连续子序列校验并开放 `allow_bilibili_jump=true`。

---

## 3. 4 起手卡 + 27 切片路线卡完整语义映射表（1:1 绑定冻结数值）

全部 `4` 张起手卡与 `27` 张切片卡均通过 Node.js 导入 `sim/content_slice_v0.3.mjs` 的 100% 数值一致性比对（`id / route / rarity / upgrade_mode / base_prob / base_relief / effects / hosting_move / semantic_role` 零差异）。按 D5 口径，起手卡采用 `GDD_v3.0.md §5.1` 固定主持开场辞（`adapted`），将高辨识度原话集中保留给 27 张切片卡与 72 道真假题：

| `card_id` | `hosting_move` | `semantic_role` | `quote_tier` | `quote_id` | `bvid` |
|---|---|---|---|---|---|
| `st_01` | 垫话 | `transition` | `adapted` | `—` | `—` |
| `st_02` | 暖场 | `transition` | `adapted` | `—` | `—` |
| `st_03` | 闲聊 | `transition` | `adapted` | `—` | `—` |
| `st_04` | 互动 | `audience_callout` | `adapted` | `—` | `—` |
| `ov_01` | 垫话 | `transition` | `verbatim` | `q_c01` | `BV1WsqTY8Efu` |
| `ov_02` | 垫话 | `transition` | `verbatim` | `q_c02` | `BV1BkNzeLEus` |
| `ov_03` | 垫话 | `transition` | `verbatim` | `q_c03` | `BV11DCLYKEKt` |
| `ov_04` | 接梗 | `transition` | `verbatim` | `q_c04` | `BV1uXDFByEkV` |
| `ov_05` | 垫话 | `transition` | `verbatim` | `q_c05` | `BV199yQzAEM9` |
| `ov_06` | 接梗 | `transition` | `verbatim` | `q_c06` | `BV16LU1BSEpn` |
| `ov_07` | 垫话 | `transition` | `verbatim` | `q_c07` | `BV1gpo1BsEnU` |
| `ov_08` | 接梗 | `transition` | `verbatim` | `q_c08` | `BV1JxkVYQEoy` |
| `ov_09` | 收尾 | `transition` | `verbatim` | `q_c09` | `BV1NR5yzsETJ` |
| `cd_01` | 冷场 | `recover_from_silence` | `verbatim` | `q_c10` | `BV11DCLYKEKt` |
| `cd_02` | 冷场 | `recover_from_silence` | `verbatim` | `q_c11` | `BV1HShz6cEDA` |
| `cd_03` | 救场 | `recover_from_silence` | `verbatim` | `q_c12` | `BV1HShz6cEDA` |
| `cd_04` | 冷场 | `recover_from_silence` | `verbatim` | `q_c13` | `BV1TvqAB2EMm` |
| `cd_05` | 救场 | `recover_from_silence` | `verbatim` | `q_c14` | `BV1T2sP6REpw` |
| `cd_06` | 冷场 | `recover_from_silence` | `verbatim` | `q_c15` | `BV14gwWe3ERW` |
| `cd_07` | 冷场 | `recover_from_silence` | `verbatim` | `q_c16` | `BV1T2sP6REpw` |
| `cd_08` | 救场 | `recover_from_silence` | `verbatim` | `q_c17` | `BV1JdryYBEgi` |
| `cd_09` | 收尾 | `recover_from_silence` | `verbatim` | `q_c18` | `BV1T2sP6REpw` |
| `rp_01` | 复读 | `intentional_repetition` | `verbatim` | `q_c19` | `BV16G1RzQEwa` |
| `rp_02` | 复读 | `intentional_repetition` | `verbatim` | `q_c20` | `BV1WsqTY8Efu` |
| `rp_03` | 互动 | `audience_callout` | `verbatim` | `q_c21` | `BV1xFfrB6EcQ` |
| `rp_04` | 复读 | `intentional_repetition` | `verbatim` | `q_c22` | `BV1R15A6uEEn` |
| `rp_05` | 复读 | `intentional_repetition` | `verbatim` | `q_c23` | `BV1uTQfB5E3E` |
| `rp_06` | 接梗 | `audience_callout` | `verbatim` | `q_c24` | `BV16G1RzQEwa` |
| `rp_07` | 复读 | `intentional_repetition` | `verbatim` | `q_c25` | `BV1KNB4BEEZ8` |
| `rp_08` | 接梗 | `audience_callout` | `verbatim` | `q_c26` | `BV1EPpP6iE6o` |
| `rp_09` | 收尾 | `audience_callout` | `verbatim` | `q_c27` | `BV199yQzAEM9` |

---

## 4. `verbatim_quiz` 题库与选项字数均衡统计

- **总题量**：**`72` 道**（严格满足 `60–80` 区间，覆盖 24 个月 × 72 期独立录播）。
- **真假配比与 O3 档位**：每题严格 **`1` 真（`verbatim` + `streamer_self_statement`）+ `2` 假（`original` 二创仿写干扰项）**；真选项索引均匀分布于 `{0: 24, 1: 24, 2: 24}`。
- **字数预算控制（手机竖屏单屏快读）**：
  - 真选项字数：`13 ~ 26` 字（平均 **`20.43`** 字，全量 `<= 28` 字）；
  - 整题总字数（题干 + 三选项）：`56 ~ 90` 字（平均 **`78.12`** 字，全量 `<= 90` 字）；
  - 三选项字数极差（`max - min`）：`0 ~ 3` 字（平均 **`0.74`** 字；分布 `{0字差: 31题, 1字差: 31题, 2字差: 8题, 3字差: 2题}`），远优于 `<= 6` 字警戒线，**`0` 条警告**。

---

## 5. 411 粉丝昵称、他社真人 VTuber 与敏感词脱敏扫描结果

- **411 大航海粉丝昵称扫描**（对照 `data/reference/fan_nicknames.json` 共 411 条）：
  - 仅显式豁免 `<=2` 字普通中文词白名单 `['估读', '和乐', '松涛', '牙医']`；
  - `quotes_pool_v3.0.json` 与 `content_pack_v3.0.json` 全文 JSON 命中数：**`0 / 411`**；
  - 本报告及标准输出均不转储任何原始昵称列表。
- **其他真人 VTuber 名称扫描**（对照 `data/reference/vtuber_names_glossary.json` 649 名单及 `asr_lore_lexicon.json`，排除轴伊本人别名）：命中数 **`0`**。
- **隐私红线词 & 废弃机制术语扫描**（`FORBIDDEN_PRIVACY_TERMS` / `FORBIDDEN_LEGACY_TERMS`）：命中数 **`0`**。
- **扩展内容合规检查**：
  - `letter_templates`：完整覆盖 `轻松 / 感谢 / 遗憾 / 重新振作` 4 类情绪，每条均显式声明 `event_log_slots` 与 `fictional_framing_note`（局内虚构听众回信，不暗示出自真实录播）；
  - `consensus_danmaku`：从 102 期弹幕 XML 筛选高频共识短语（均出现 `>= 20` 次且跨 `>= 10` 期），涵盖开场弹幕、演出弹幕及核心晚安弹幕（含 `晚安喜欢你 / 晚安轴宝 / 下班儿下班儿下班儿`）；
  - `disclaimer_note`：严格保留 `*筛选由AI完成，可能存在不准确的情况`。

---

## 6. 只读基线与校验输出确认

- **只读基线完整留存**：`data/curated/mvp_pilot_curated.json`、`data/curated/quotes_pool_v0.2.json`、`data/curated/content_pack_v0.2.json` 与 `sim/`（含 `sim/snapshots/`）均原样未改。
- **三项校验门禁实测全部通过（`exit 0`）**：
  1. `python3 scripts/validate_content_pack.py`（v0.2 向后兼容）：`ALL VALIDATION CHECKS PASSED 100%!`
  2. `python3 scripts/validate_content_pack.py --self-test`（15 组正/负例红线夹具）：`ALL SELF-TESTS PASSED 100%!`
  3. `python3 scripts/validate_content_pack.py data/curated/quotes_pool_v3.0.json data/curated/content_pack_v3.0.json`（v3.0 六大类全检）：**`0 errors`、`0 warnings`**，`ALL VALIDATION CHECKS PASSED 100%!`
