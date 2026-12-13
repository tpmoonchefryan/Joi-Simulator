# 《轴伊模拟器》（JOI SIMULATOR）

虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人 22:00 深夜演播间 × 现实随机爬塔单屏策略游戏（纯静态前端、零后端、无广告、无内购，全屏 `100dvh` 120fps GPU 动画与 100% 纯 SVG 美术，手机竖屏优先 `390×844` / `375×667`）。

- **当前主版本（v5.0 正式版 · 全量 186 卡声明式战斗与现实随机爬塔）**：默认入口 `/` 与 `/toy`（`npm run dev` 默认落地），源码隔离在 [`web/src/battle/`](web/src/battle/)；全量 186 张单一来源 O6 原话故事卡（[`data/curated/cards_186_v5.json`](data/curated/cards_186_v5.json)）、558 条唯一近窗 XML 弹幕、254 份纯 SVG（Library / Flowers 双皮肤、统一 AKG C214 电容麦、单轴芯演出态与 V4 45° 对角背影、3 大现实首领）、S0–S5 单屏零滚交互与键盘无障碍调序、条件式 `22:00` 回忆闪回 Cut-in、Floor 4+ 校准防连重爬塔与不可变防刷档回滚、Web Audio 背景与打击音效。
- **历史 Playable Toy（v4.0 归档保留）**：完整保留 v4.0 60 秒单屏 A/B 对比版在 `/toy-v40`（`/toy-v40/a`、`/toy-v40/b`），源码位于 [`web/src/toy/`](web/src/toy/)。
- **历史对照版本（v3.0 只读保留）**：完整保留旧版概率 Roguelike 原型在 `/legacy`（路由级动态分包，不进入 `/` 与 `/toy` 首屏包）；其冻结规则与引擎基线见 [`docs/GDD_v3.0.md`](docs/GDD_v3.0.md) 与只读 [`sim/`](sim/) 目录。

## 目录结构

```text
.
├── data/curated/cards_186_v5.json         # v5.0 全量 186 张 O6 故事卡单一来源
├── docs/
│   ├── GDD_v3.0.md                        # v3.0 历史对照冻结规则（/legacy）
│   └── reports/
│       ├── sim_v0.3.2_addendum.md         # v3.0 历史数值复核附表
│       └── v4_toy_blindtest_guide.md      # v4.0 60 秒 Playable Toy 盲测指引
├── web/
│   ├── src/
│   │   ├── main.ts                        # 路由级动态分包入口（/、/toy、/toy-v40、/legacy）
│   │   ├── battle/                        # v5.0 全屏 120fps 纯 SVG 舞台、186 声明式引擎、Web Audio 与全量单测
│   │   ├── toy/                           # v4.0 Playable Toy 归档（/toy-v40）
│   │   └── legacyApp.ts                   # v3.0 只读历史对照入口（/legacy，按需懒加载）
│   └── public/                            # PWA manifest、Service Worker 与图标
├── sim/                                   # v3.0 只读概率引擎与确定性单测（不用于 v5.0 战斗结算）
└── scripts/
    ├── check_public_hygiene.mjs           # 公开仓与构建产物脱敏/路径/黑名单自动门禁
    ├── e2e_verify.mjs                     # v5.0 V-GATE-1..7 18态双视口/CDP帧耗与 /toy-v40 /legacy 回归门禁
    └── run_v032_addendum.mjs              # v3.0 历史附表生成脚本
```

## 快速启动与全量自检

```bash
# 启动本地开发预览（默认进入 /toy，可切换 /toy-v40 与 /legacy）
npm run dev

# 全量本地验收命令（build 需先于 test:e2e 执行）
npm run typecheck
npm run test:engine
npm run test:battle
npm run test:toy
npm run test:web
npm run build
npm run test:e2e

# 公开仓卫生检查（本地核验大航海昵称时可附加私有路径）
npm run check:hygiene
node scripts/check_public_hygiene.mjs --nicknames-file /path/to/fan_nicknames.json
```

## 声明

1. **非商业同人声明**：本项目为粉丝向非官方免费同人游戏，与官方及所属社团无商业关联，严禁用于任何商业用途。
2. **AI 策展与原话声明**：游戏内原话与录播语料经自动化流程辅助筛选与校验，前端原话展示固定附注：`*筛选由AI完成，可能存在不准确的情况`，并提供一键结构化报错与 B 站原录播空降核对入口。
3. **隐私与数据隔离**：原始录播转写、弹幕 XML、提问箱原始投稿及 411 大航海粉丝昵称均严格隔离在私有素材仓，不进入本代码仓及任何前端构建产物。
