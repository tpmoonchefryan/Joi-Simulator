import { escapeHtml } from '../assets/assetRegistry.ts';
import {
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
  BattleCardId,
  BossId,
  CardSkin,
  DeviceId,
  StarterPackId,
} from './battleTypes.ts';
import {
  getBossSpriteUrl,
  getCardArtUrl,
  getCardTemplateUrl,
  getDeviceIconUrl,
  getJoiIdleFrames,
  getJoiSpriteUrl,
  getStudioMicUrl,
  getZhouxinUrl,
} from './v5Assets.ts';
import type { V5ProfileState } from './v5Storage.ts';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import { BATTLE_PACK_VERSION } from './battleData.ts';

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

export function renderSingleZhouxin(pose: 'idle' | 'happy' | 'call' | 'back' | 'battle_idle' | 'battle_cast' | 'battle_guard', className: string): string {
  return `<img class="v5-pixel-svg ${className}" data-v5-character="zhouxin" data-v5-zhouxin-pose="${escapeHtml(pose)}" data-asset-slot="avatarSlot" src="${escapeHtml(getZhouxinUrl(pose))}" alt="轴芯" decoding="async" draggable="false" />`;
}

export function renderS0Screen(profile: V5ProfileState, hasResume: boolean, isEntering: boolean): string {
  const { settings, highestFloor, encounteredCardIds } = profile;
  const skin = settings.skin;
  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s0">
      <header class="v5-topbar">
        <div class="v5-onair-pill">
          <span class="v5-onair-dot" aria-hidden="true"></span>
          <span>ON AIR · 22:00</span>
        </div>
        <div class="v5-top-actions">
          <div class="v5-skin-switch" role="group" aria-label="主播皮肤切换">
            <button
              type="button"
              class="v5-skin-opt ${skin === 'library' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="library"
              aria-pressed="${skin === 'library' ? 'true' : 'false'}"
            >Library</button>
            <button
              type="button"
              class="v5-skin-opt ${skin === 'flowers' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="flowers"
              aria-pressed="${skin === 'flowers' ? 'true' : 'false'}"
            >Flowers</button>
          </div>
          <button
            type="button"
            class="v5-icon-btn"
            data-v5-action="open-settings"
            data-focus-key="s0-settings"
            aria-label="演播间设置与合规"
          >⚙️</button>
        </div>
      </header>

      <div class="v5-s0-studio">
        <div class="v5-studio-window-glow" aria-hidden="true"></div>
        <div class="v5-studio-desk" aria-hidden="true"></div>
        <div class="v5-studio-actors">
          ${renderJoiIdleSprite(skin, 'v5-joi-stage-slot')}
          ${renderUnifiedMic('v5-mic-stage-slot')}
          ${renderSingleZhouxin('idle', 'v5-zhouxin-desk-slot')}
        </div>
      </div>

      <div class="v5-s0-title-card">
        <h1 class="v5-s0-logo" style="margin:0;">轴伊模拟器</h1>
        <div class="v5-s0-eng">JOI SIMULATOR</div>
        <div class="v5-s0-sub">每晚 22:00 · 看完直播迎战现实</div>
      </div>

      <div class="v5-s0-status-card" data-v5-tower-summary="true">
        <span>🏔️ 现实爬塔 · 最高第 <strong>${highestFloor}</strong> 层</span>
        <span>🃏 已邂逅回忆 <strong>${encounteredCardIds.length}</strong>/186</span>
      </div>

      <button type="button" class="v5-cta-primary" data-v5-action="start-stream">
        🎙️ 开始今晚直播
      </button>

      ${
        hasResume
          ? `<button type="button" class="v5-cta-secondary" data-v5-action="resume-run">▶ 继续当前爬塔存档</button>`
          : ''
      }

      <div class="v5-s0-footer-links">
        <button type="button" class="v5-icon-btn" data-v5-action="open-codex" data-focus-key="s0-codex">📖 回忆图鉴</button>
        <button type="button" class="v5-icon-btn" data-v5-action="open-howto" data-focus-key="s0-howto">📜 玩法说明</button>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" data-focus-key="s0-compliance">🛡️ 合规说明</button>
      </div>

      <div class="v5-s0-footer-note">轴伊非官二创 · 22:00 回忆充电企划</div>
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
  const { skin, packOffers, selectedStarterPackId, runNumber, isEntering } = params;

  const packsHtml = packOffers
    .map((pid) => {
      const pack = STARTER_PACKS[pid];
      const meta = ARCHETYPE_META[pack.archetype];
      const isSel = selectedStarterPackId === pid;
      const cardsHtml = pack.addCards
        .map((cid) => {
          const card = BATTLE_CARD_BY_ID[cid];
          return `
            <div class="v5-starter-preview-row">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
              <div style="min-width:0;flex:1;">
                <div style="font-size:11px;font-weight:800;color:#f8fafc;">${escapeHtml(card.shortName)}</div>
                <div style="font-size:10px;color:#94a3b8;">基础 ${card.baseDmg}</div>
              </div>
              <button
                type="button"
                class="v5-icon-btn"
                style="min-width:44px;min-height:44px;border-radius:10px;"
                data-v5-action="open-detail"
                data-card-id="${escapeHtml(cid)}"
                data-focus-key="s1-info-${escapeHtml(cid)}"
                aria-label="查看${escapeHtml(card.shortName)}详情"
              >ⓘ</button>
            </div>
          `;
        })
        .join('');

      return `
        <div
          class="v5-starter-card ${isSel ? 'is-selected' : ''}"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(pack.archetype)}"
        >
          <button
            type="button"
            class="v5-starter-pick-btn"
            data-v5-action="pick-starter"
            data-battle-starter="${escapeHtml(pid)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            <div class="v5-row-between">
              <strong style="font-size:13px;color:#fef3c7;">${escapeHtml(pack.name)}</strong>
              <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(pack.archetype)}">${escapeHtml(meta.label)}</span>
            </div>
            <div style="font-size:11px;color:#cbd5e1;line-height:1.3;">${escapeHtml(pack.mechanicHint)}</div>
          </button>
          <div class="v5-starter-mini-cards">${cardsHtml}</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s1" data-battle-start-draft="true">
      <header class="v5-topbar">
        <button type="button" class="v5-icon-btn" data-v5-action="go-home" aria-label="返回首页">← 首页</button>
        <div class="v5-onair-pill">22:00 启程 · 备战第 1 层</div>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" data-focus-key="s1-settings" aria-label="设置">⚙️</button>
      </header>

      <div class="v5-mini-studio-banner">
        <div class="v5-mini-cast">
          <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'happy'))}" alt="轴伊" decoding="async" draggable="false" />
          ${renderUnifiedMic('v5-mini-mic')}
          ${renderSingleZhouxin('happy', 'v5-mini-zx')}
        </div>
        <div style="flex:1;min-width:0;font-size:11.5px;color:#fde68a;line-height:1.35;">
          <div><strong>挑选今晚启程卡带</strong>（3 选 1）</div>
          <div style="font-size:10.5px;color:#cbd5e1;">＋ 附带 4 张初始底卡 · 本局编号 #${runNumber}</div>
        </div>
      </div>

      <div class="v5-starter-list">${packsHtml}</div>

      <div class="battle-cta-row">
        <button
          type="button"
          class="v5-cta-primary"
          data-v5-action="confirm-starter"
          ${selectedStarterPackId ? '' : 'disabled'}
        >🎙️ 选定卡带 · 进入第 1 层备播</button>
      </div>
    </div>
  `;
}

export function renderSettingsDrawer(profile: V5ProfileState): string {
  const { settings } = profile;
  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet" role="dialog" aria-modal="true" data-v5-settings-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">⚙️ 演播间设置与合规说明</div>
          <button type="button" class="v5-icon-btn" data-v5-action="close-modal">✕</button>
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">🎨 演播间主播皮肤（麦克风统一样式不变）</span>
          <div class="v5-seg-group">
            <button
              type="button"
              class="v5-seg-btn ${settings.skin === 'library' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="library"
              aria-pressed="${settings.skin === 'library' ? 'true' : 'false'}"
            >📚 Library 经典</button>
            <button
              type="button"
              class="v5-seg-btn ${settings.skin === 'flowers' ? 'is-active' : ''}"
              data-v5-action="set-skin"
              data-v5-skin-val="flowers"
              aria-pressed="${settings.skin === 'flowers' ? 'true' : 'false'}"
            >🌸 Flowers 官设</button>
          </div>
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">⚡ 画面帧率与 22:00 回忆闪回控制</span>
          <div class="v5-seg-group">
            <button
              type="button"
              class="v5-seg-btn ${settings.highRefresh ? 'is-active' : ''}"
              data-v5-action="toggle-high-refresh"
              aria-pressed="${settings.highRefresh ? 'true' : 'false'}"
            >${settings.highRefresh ? '✓ 120fps 高帧优先' : '60fps 标准节电'}</button>
            <button
              type="button"
              class="v5-seg-btn ${settings.reducedMotion ? 'is-active' : ''}"
              data-v5-action="toggle-reduced-motion"
              aria-pressed="${settings.reducedMotion ? 'true' : 'false'}"
            >${settings.reducedMotion ? '✓ 已减弱动态' : '减弱动态效果'}</button>
          </div>
          <div class="v5-seg-group" style="margin-top:4px;">
            <button
              type="button"
              class="v5-seg-btn ${settings.flashbackMode === 'highlight' ? 'is-active' : ''}"
              data-v5-action="set-flashback-mode"
              data-mode="highlight"
            >高光闪回（0–3次）</button>
            <button
              type="button"
              class="v5-seg-btn ${settings.flashbackMode === 'compact' ? 'is-active' : ''}"
              data-v5-action="set-flashback-mode"
              data-mode="compact"
            >精简仅高罕</button>
            <button
              type="button"
              class="v5-seg-btn ${settings.flashbackMode === 'off' ? 'is-active' : ''}"
              data-v5-action="set-flashback-mode"
              data-mode="off"
            >关闭闪回</button>
          </div>
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">🔊 演播间音效与音量</span>
          <div class="v5-slider-row">
            <span style="min-width:58px;">背景音量</span>
            <input type="range" min="0" max="100" value="${settings.bgmVolume}" data-v5-input="bgm-volume" aria-label="背景音量" />
            <span style="min-width:34px;text-align:right;">${settings.bgmVolume}%</span>
          </div>
          <div class="v5-slider-row">
            <span style="min-width:58px;">打击音效</span>
            <input type="range" min="0" max="100" value="${settings.sfxVolume}" data-v5-input="sfx-volume" aria-label="打击音效音量" />
            <span style="min-width:34px;text-align:right;">${settings.sfxVolume}%</span>
          </div>
          <button type="button" class="v5-cta-secondary" data-v5-action="toggle-mute">
            ${settings.muted ? '🔇 当前静音（点击恢复）' : '🔊 声音已开启（点击静音）'}
          </button>
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">🛡️ 非官方免费同人声明与 O1–O6 / 411 合规门禁</span>
          <div>• 本作系虚拟主播轴伊 Joi 非官方免费二创游戏，零商业用途。</div>
          <div>• 全量 186 卡原话逐字溯源至公开录播，${escapeHtml(BATTLE_DISCLAIMER_NOTE)}。</div>
          <div>• 411 大航海昵称零露出，所有存档仅保存在本机浏览器。</div>
        </div>

        <div class="v5-row-dual">
          <a class="battle-jump-link" href="/toy-v40">🧪 v4.0 原型对照</a>
          <a class="battle-jump-link" href="/legacy">📻 v3.0 历史原型</a>
        </div>

        <button type="button" class="v5-cta-secondary" data-v5-action="reset-profile">
          🗑️ 重置本机图鉴与进度存档
        </button>
      </div>
    </div>
  `;
}

export function renderHowtoModal(): string {
  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet" role="dialog" aria-modal="true" data-v5-howto-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">📜 玩法说明 · 22:00 充电迎战现实</div>
          <button type="button" class="v5-icon-btn" data-v5-action="close-modal">✕</button>
        </div>
        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">1. 深夜直播充能 ⇄ 白天迎战现实困难</span>
          <div>在 22:00 演播间选定 6 张故事回忆与最多 2 件外设后出发；战斗由轴芯独自在现实场景迎战首领，仅在高光/高罕/★+8/破甲/反震时刻触发 0–3 次 22:00 回忆闪回。</div>
        </div>
        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">2. 自由换位与战后两步补给</span>
          <div>在工坊可通过拖拽或键盘方向键调整 1→6 号位顺序，轻点卡牌仅查看原话详情与 B 站空降核对；战败可零惩罚调序重战，或原子回滚至上一层战后重挑补给。</div>
        </div>
      </div>
    </div>
  `;
}

export function renderCardDetailDrawer(params: {
  cardId: BattleCardId;
  upgradeCount: number;
  allowSwapSelect?: boolean;
}): string {
  const card = BATTLE_CARD_BY_ID[params.cardId];
  if (!card) return '';
  const meta = ARCHETYPE_META[card.archetype];
  const jump = getBilibiliJumpInfo(card);
  const effDmg = card.baseDmg + params.upgradeCount * UPGRADE_DELTA;

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-detail-sheet="true">
        <div class="battle-sheet-header">
          <div>
            <div class="battle-sheet-title">${escapeHtml(card.fullTitle)}</div>
            <div style="font-size:11.5px;color:#93c5fd;margin-top:2px;">
              <span class="battle-tag-badge" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.label)}</span>
              <span style="margin-left:6px;">基础 ${effDmg}${params.upgradeCount > 0 ? ` (+${params.upgradeCount * UPGRADE_DELTA})` : ''} · ${card.rarity === 'high' ? '★高罕' : card.rarity === 'rare' ? '稀有' : '常规'}</span>
            </div>
          </div>
          <button type="button" class="v5-icon-btn" data-v5-action="close-modal">✕</button>
        </div>

        <div class="v5-card-art-thumb">
          <img class="v5-pixel-svg" src="${escapeHtml(getCardArtUrl(card.id))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">✦ 直播片段 · 22:00 演播间回忆</span>
          <div>${escapeHtml(card.summary)}</div>
        </div>

        <div class="battle-quote-bubble">
          <div class="battle-quote-text">“${escapeHtml(card.verbatim_quote)}”</div>
          <div class="battle-quote-footer">
            <span>${escapeHtml(card.episode_date)} · ${escapeHtml(card.hms)}</span>
            <span>${escapeHtml(BATTLE_DISCLAIMER_NOTE)}</span>
          </div>
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">💬 直播间近窗弹幕来源</span>
          ${card.danmaku
            .map((dm) => `<div>弹幕：「${escapeHtml(dm.text)}」 <span style="color:#94a3b8;font-size:10.5px;">(${escapeHtml(dm.timestampHms)})</span></div>`)
            .join('')}
        </div>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">战斗效果</span>
          <div>${escapeHtml(card.effectDetail)}</div>
        </div>

        ${
          jump.allowed
            ? `
              <a class="battle-jump-link" href="${escapeHtml(jump.url)}" target="_blank" rel="noopener noreferrer">
                🎬 前往 B 站空降核对 (${escapeHtml(jump.hms)})
              </a>
            `
            : ''
        }

        <button
          type="button"
          class="v5-cta-secondary"
          data-v5-action="open-error-report"
          data-card-id="${escapeHtml(card.id)}"
        >⚠️ 一键原话报错</button>
      </div>
    </div>
  `;
}

export function renderErrorReportDrawer(params: {
  cardId: BattleCardId;
  errorNote: string;
  copyState: 'idle' | 'copied' | 'failed';
}): string {
  const card = BATTLE_CARD_BY_ID[params.cardId];
  if (!card) return '';
  const payload = buildQuoteErrorReport({
    quote: card,
    packVersion: BATTLE_PACK_VERSION,
    displayedText: card.verbatim_quote,
    userNote: params.errorNote,
  });

  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-error-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">⚠️ 结构化原话报错单</div>
          <button type="button" class="v5-icon-btn" data-v5-action="close-modal">✕</button>
        </div>
        <div style="font-size:11px;color:#cbd5e1;">${escapeHtml(BATTLE_DISCLAIMER_NOTE)}</div>
        <label style="font-size:12px;color:#cbd5e1;">
          补充说明（可选）
          <textarea
            id="battle-error-note"
            rows="2"
            style="width:100%;margin-top:4px;border-radius:8px;padding:6px;background:#090d1a;border:1px solid #354364;color:#f8fafc;"
            placeholder="例如：时间点偏差或断句建议..."
          >${escapeHtml(params.errorNote)}</textarea>
        </label>
        <pre class="battle-pre-json">${escapeHtml(JSON.stringify(payload, null, 2))}</pre>
        ${
          params.copyState === 'failed'
            ? '<div class="battle-copy-fallback-note" role="alert">⚠️ 浏览器限制剪贴板访问，已自动全选上方文本，请手动复制。</div>'
            : ''
        }
        <div class="battle-cta-row is-dual">
          <button type="button" class="v5-cta-secondary" data-v5-action="copy-error-report">
            ${
              params.copyState === 'copied'
                ? '✅ 已复制'
                : params.copyState === 'failed'
                  ? '⚠️ 复制失败（重试）'
                  : '📋 复制报错单'
            }
          </button>
          <button type="button" class="v5-cta-primary" data-v5-action="close-modal">完成返回</button>
        </div>
      </div>
    </div>
  `;
}

export function renderBossIntelModal(bossId: BossId, floor: number): string {
  const boss = BOSSES[bossId];
  const cfg = getFloorBossConfig(floor, bossId);
  return `
    <div class="battle-sheet-backdrop" data-v5-action="close-modal-backdrop">
      <div class="battle-sheet" role="dialog" aria-modal="true" data-v5-boss-sheet="true">
        <div class="battle-sheet-header">
          <div class="battle-sheet-title">🌙 第 ${floor} 层首领档案 ·《${escapeHtml(boss.name)}》</div>
          <button type="button" class="v5-icon-btn" data-v5-action="close-modal">✕</button>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <img class="v5-pixel-svg" style="width:86px;height:76px;flex-shrink:0;" data-asset-slot="bossBannerSlot" src="${escapeHtml(getBossSpriteUrl(bossId))}" alt="${escapeHtml(boss.name)}" decoding="async" draggable="false" />
          <div style="font-size:12px;color:#e2e8f0;line-height:1.45;">
            <div><strong>耐久阈值：</strong>${cfg.maxHp} 能量</div>
            <div><strong>现实护甲线：</strong>${cfg.armorThreshold !== null ? `${cfg.armorThreshold}（护甲以上普通主攻 -30%）` : '无护甲限制'}</div>
            <div><strong>预警节点：</strong>${cfg.slot2ColdGust ? '2 号位后寒流回压' : boss.disruptionSlot ? `${boss.disruptionSlot} 号位后【${escapeHtml(boss.disruptionName || '')}】` : '首槽破冰检定'}</div>
          </div>
        </div>
        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">${escapeHtml(boss.passiveTitle)}</span>
          <div>${escapeHtml(boss.passiveRule)}</div>
        </div>
        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">备播建议</span>
          <div>${escapeHtml(boss.prepHint)}</div>
        </div>
      </div>
    </div>
  `;
}

export function renderLuxuryTemplateThumb(archetype: 'barrage' | 'echo' | 'amp' | 'guard'): string {
  return getCardTemplateUrl(archetype);
}

export function renderDeviceSprite(deviceId: DeviceId): string {
  const dev = DEVICES[deviceId];
  return `<img class="v5-pixel-svg" style="width:28px;height:28px;" data-asset-slot="deviceIconSlot" src="${escapeHtml(getDeviceIconUrl(deviceId))}" alt="${escapeHtml(dev.name)}" decoding="async" draggable="false" />`;
}
