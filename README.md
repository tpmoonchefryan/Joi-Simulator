# 《困困夜行电台 zzZ》（Joi Simulator）

虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人深夜电台单屏策略游戏（纯静态前端、零后端、无广告、无内购，手机竖屏优先 `390×844` / `375×667`）。

- **当前主版本（v4.1 · 2 夜备播排阵 × 轴芯自动连携战斗）**：默认入口 `/` 与 `/toy`（`npm run dev` 默认落地），源码隔离在 [`web/src/battle/`](web/src/battle/)；4 槽点选调序 + 相邻连携预览 + 2 轮自动战斗 + 战后 2 选 1 补给（4+3 互斥替换 OR 单卡 +6 进阶挑战 + 败后原子回滚）。
- **历史 Playable Toy（v4.0 归档保留）**：完整保留 v4.0 60 秒单屏 A/B 对比版在 `/toy-v40`（`/toy-v40/a`、`/toy-v40/b`），源码位于 [`web/src/toy/`](web/src/toy/)。
- **历史对照版本（v3.0 只读保留）**：完整保留旧版概率 Roguelike 原型在 `/legacy`（路由级动态分包，不进入 `/toy` 首屏包）；其冻结规则与引擎基线见 [`docs/GDD_v3.0.md`](docs/GDD_v3.0.md) 与只读 [`sim/`](sim/) 目录。

## 目录结构

```text
.
├── docs/
│   ├── GDD_v3.0.md                        # v3.0 历史对照冻结规则（/legacy）
│   └── reports/
│       ├── sim_v0.3.2_addendum.md         # v3.0 历史数值复核附表
│       └── v4_toy_blindtest_guide.md      # v4.0 60 秒 Playable Toy 盲测指引
├── web/
│   ├── src/
│   │   ├── main.ts                        # 路由级动态分包入口（/toy、/toy-v40、/legacy）
│   │   ├── battle/                        # v4.1 双夜自动连携战斗（7 卡、双 Boss 状态机、纯 CSS/SVG 演出、Web Audio 与全量单测）
│   │   ├── toy/                           # v4.0 Playable Toy 归档（/toy-v40）
│   │   └── legacyApp.ts                   # v3.0 只读历史对照入口（/legacy，按需懒加载）
│   └── public/                            # PWA manifest、Service Worker 与图标
├── sim/                                   # v3.0 只读概率引擎与确定性单测（不用于 v4.1 战斗结算）
└── scripts/
    ├── check_public_hygiene.mjs           # 公开仓与构建产物脱敏/路径/黑名单自动门禁
    ├── e2e_verify.mjs                     # 双视口双夜 v4.1 E2E、文本零裁剪与 /toy-v40 /legacy 回归门禁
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
