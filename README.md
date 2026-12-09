# 《困困夜行电台 zzZ》（Joi Simulator）

虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人文字像素深夜电台风格概率 Roguelike。

- **形态定位**：纯静态前端、零后端、无广告、无内购，采用手机竖屏优先（`390×844` 基准）与本地存档码 / JSON 备份。
- **权威规则文档**：详见 [`docs/GDD_v3.0.md`](docs/GDD_v3.0.md)（`v0.3.2` 冻结规则与数值基线）。

## 目录结构

```text
.
├── docs/
│   ├── GDD_v3.0.md                  # 冻结核心玩法规则与数值基线
│   └── reports/
│       └── sim_v0.3.2_addendum.md   # dev_03 估值修正、商店分布与 novice_policy 对照附表
├── sim/
│   ├── rng.mjs                      # 独立根流与战斗事件级 Counter-based RNG
│   ├── content_slice_v0.3.mjs       # 4 起手卡 + 27 路线卡 + 6 设备 + 6 场次 + 6 Boss × 6 Tag
│   ├── engine.mjs                   # 确定性战斗/选牌/商店/排阵引擎（含 drawShopDevices 与 recordEvents）
│   └── engine.test.mjs              # 规则一致性与确定性单元测试
└── scripts/
    ├── check_public_hygiene.mjs     # 公开仓与构建产物脱敏/路径/黑名单自动门禁
    └── run_v032_addendum.mjs        # v0.3.2 轻量复核附表生成脚本
```

## 快速自检

```bash
# 运行核心引擎确定性与规则边界测试
node --test sim/engine.test.mjs

# 运行公开仓卫生与脱敏检查
node scripts/check_public_hygiene.mjs

# 如需附带私有昵称文件扫描（本地校验用）
node scripts/check_public_hygiene.mjs --nicknames-file /path/to/fan_nicknames.json

# 重现 v0.3.2 附表（dev_03 自然商店分布与 novice_policy 对照）
node scripts/run_v032_addendum.mjs
```

## 声明

1. **非商业同人声明**：本项目为粉丝向非官方免费同人游戏，与官方及所属社团无商业关联，严禁用于任何商业用途。
2. **AI 策展与原话声明**：游戏内原话与录播语料经自动化流程辅助筛选与校验，前端原话展示固定附注：`*筛选由AI完成，可能存在不准确的情况`。
3. **隐私与数据隔离**：原始录播转写、弹幕、提问箱原始投稿及大航海粉丝昵称均严格隔离在私有素材仓，不进入本公开代码仓及任何前端构建产物。
