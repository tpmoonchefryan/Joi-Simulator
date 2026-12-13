# 《轴伊模拟器》（JOI SIMULATOR）

虚拟主播 **轴伊 Joi（VirtuaReal）** 非官方免费同人 22:00 深夜演播间 × 现实随机爬塔策略游戏（纯静态前端、零后端、无广告、无内购，全屏纯 SVG 像素舞台，手机竖屏优先）。

## 目录结构

```text
.
├── data/curated/cards_186_v5.json         # 186 张真实直播回忆故事卡单一数据源
├── web/
│   ├── src/
│   │   ├── main.ts                        # 单入口路由归一化（/）与正式版挂载
│   │   └── battle/                        # 演播间舞台、战斗引擎、Web Audio 与单测
│   └── public/                            # PWA manifest、Service Worker 与图标
├── sim/                                   # 离线确定性数值推演引擎与单测
└── scripts/
    ├── check_public_hygiene.mjs           # 公开仓与构建产物脱敏/路径/黑名单自动门禁
    └── e2e_verify.mjs                     # 浏览器端到端、双视口布局与帧耗时回归门禁
```

## 快速启动与全量自检

```bash
# 启动本地开发预览
npm run dev

# 全量本地验收命令（build 需先于 test:e2e 执行）
npm run typecheck
npm run test:engine
npm run test:web
npm run build
npm run test:e2e

# 公开仓卫生检查
npm run check:hygiene
```

## 声明

1. **非商业同人声明**：本项目为粉丝向非官方免费同人游戏，与官方及所属社团无商业关联，严禁用于任何商业用途。
2. **AI 策展与原话声明**：游戏内原话与录播语料经自动化流程辅助筛选与校验，前端原话展示固定附注：`*筛选由AI完成，可能存在不准确的情况`，并提供 B 站原录播跳转核对入口。
3. **隐私与数据隔离**：原始录播转写、弹幕 XML、提问箱原始投稿及观众昵称均不进入本代码仓及任何前端构建产物。
