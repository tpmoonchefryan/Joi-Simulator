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

export function renderSingleZhouxin(pose: 'idle' | 'happy' | 'call' | 'sad' | 'surprised' | 'back' | 'battle_idle' | 'battle_cast' | 'battle_guard', className: string): string {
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
        <div class="v5-studio-fairy-lights" aria-hidden="true"></div>
        <div class="v5-studio-moon" aria-hidden="true"></div>
        <div class="v5-studio-skyline" aria-hidden="true"></div>
        <div class="v5-s0-title-card">
          <h1 class="v5-s0-logo" style="margin:0;">轴伊模拟器</h1>
          <div class="v5-s0-eng">JOI SIMULATOR</div>
          <div class="v5-s0-sub">每晚 22:00 · 看完直播迎战现实</div>
        </div>
        <div class="v5-studio-desk" aria-hidden="true"></div>
        <div class="v5-studio-actors">
          ${renderUnifiedMic('v5-mic-stage-slot')}
          ${renderJoiIdleSprite(skin, 'v5-joi-stage-slot')}
          ${renderSingleZhouxin('idle', 'v5-zhouxin-desk-slot')}
        </div>
      </div>

      <div class="v5-s0-status-card" data-v5-tower-summary="true">
        <span>🏔️ 现实爬塔 · 最高第 <strong>${highestFloor}</strong> 层</span>
        <span>🃏 已邂逅回忆 <strong>${encounteredCardIds.length}</strong>/186</span>
      </div>

      <button type="button" class="v5-cta-primary v5-cta-hero" data-v5-action="start-stream">
        <span class="v5-cta-main">🎙️ 开始今晚直播</span>
        <span class="v5-cta-sub">START NEW STREAM · 22:00</span>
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
            <span style="min-width:34px;text-align:right;" data-v5-bgm-val>${settings.bgmVolume}%</span>
          </div>
          <div class="v5-slider-row">
            <span style="min-width:58px;">打击音效</span>
            <input type="range" min="0" max="100" value="${settings.sfxVolume}" data-v5-input="sfx-volume" aria-label="打击音效音量" />
            <span style="min-width:34px;text-align:right;" data-v5-sfx-val>${settings.sfxVolume}%</span>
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

        <div class="battle-cta-row is-dual">
          <button
            type="button"
            class="v5-cta-secondary"
            data-v5-action="open-error-report"
            data-card-id="${escapeHtml(card.id)}"
          >⚠️ 一键原话报错</button>
          ${
            params.allowSwapSelect
              ? `<button type="button" class="v5-cta-primary" data-v5-action="arm-swap-from-detail" data-card-id="${escapeHtml(card.id)}">设为待换入卡</button>`
              : `<button type="button" class="v5-cta-primary" data-v5-action="close-modal">返回</button>`
          }
        </div>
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

export function renderS2LobbyScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  armorThreshold: number | null;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  isEntering: boolean;
}): string {
  const { skin, floor, bossId, maxHp, armorThreshold, formation, upgrades, devices, isEntering } = params;
  const boss = BOSSES[bossId];
  const slot0Card = BATTLE_CARD_BY_ID[formation[0]];
  const iceReady = slot0Card.isIcebreak || slot0Card.mechanics.onMain?.quietBonusDmg;

  const thumbsHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const meta = ARCHETYPE_META[card.archetype];
      const upg = upgrades[cid] || 0;
      const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
      return `
        <button
          type="button"
          class="v5-thumb-card-btn ${upg > 0 ? 'is-upgraded' : ''}"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(card.archetype)}"
          data-v5-action="enter-workshop"
          data-focus-key="s2-thumb-${idx}"
          aria-label="进入排阵工坊调整#${idx + 1}${escapeHtml(card.shortName)}"
        >
          <div class="v5-row-between" style="width:100%;font-size:10px;font-weight:800;">
            <span>#${idx + 1} ${escapeHtml(meta.glyph)}</span>
            <span style="color:${upg > 0 ? '#fde047' : '#bae6fd'};">${upg > 0 ? '★' : ''}${effDmg}</span>
          </div>
          <div class="v5-thumb-art">
            <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
          </div>
          <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.15;">${escapeHtml(card.shortName)}</div>
        </button>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s2_lobby">
      <header class="v5-topbar">
        <button type="button" class="v5-icon-btn" data-v5-action="go-home">← 首页</button>
        <div class="v5-onair-pill">22:00 直播间 · 即将挑战第 ${floor} 层</div>
        <button
          type="button"
          class="v5-icon-btn"
          data-v5-action="open-boss-intel"
          data-boss-id="${escapeHtml(bossId)}"
          data-floor="${floor}"
          data-focus-key="s2-boss-intel"
        >首领档案 ⓘ</button>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" data-focus-key="s2-settings" aria-label="设置">⚙️</button>
      </header>

      <div class="v5-mini-studio-banner">
        <div class="v5-mini-cast">
          <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'idle'))}" alt="轴伊" decoding="async" draggable="false" />
          ${renderUnifiedMic('v5-mini-mic')}
          ${renderSingleZhouxin('call', 'v5-mini-zx')}
        </div>
        <div style="flex:1;min-width:0;font-size:11px;color:#cbd5e1;">
          <div style="font-weight:800;color:#fef3c7;">《${escapeHtml(boss.name)}》 · ${maxHp} 能量${armorThreshold ? ` (${armorThreshold}护甲)` : ''}</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:3px;">
            <span>外设 ${devices.length}/2</span>
            ${devices.map((did) => renderDeviceSprite(did)).join('') || '<span style="color:#94a3b8;">轻装迎战</span>'}
          </div>
        </div>
      </div>

      <div class="v5-lobby-preview-box">
        <div class="v5-row-between">
          <span style="font-size:12px;font-weight:800;color:#fef3c7;">今晚 6 槽阵型预览</span>
          <span style="font-size:10.5px;color:${iceReady ? '#86efac' : '#fde68a'};">${iceReady ? '✓ 首槽破冰就绪' : '⚠ 建议首槽放❄️破冰'}</span>
        </div>
        <div class="v5-grid-3x2">${thumbsHtml}</div>
        <button
          type="button"
          class="v5-cta-secondary"
          data-v5-action="enter-workshop"
          data-focus-key="s2-enter-workshop"
        >✎ 进入 6 槽拖拽排阵工坊 ▸</button>
      </div>

      <button type="button" class="v5-cta-primary" data-v5-action="start-battle">
        ⚡ 带上能量 · 迎战现实
      </button>
    </div>
  `;
}

export function renderS2WorkshopScreen(params: {
  floor: number;
  bossId: BossId;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  keyboardGrabSlot: number | null;
  isEntering: boolean;
}): string {
  const { floor, bossId, formation, upgrades, keyboardGrabSlot, isEntering } = params;

  const cardsHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const meta = ARCHETYPE_META[card.archetype];
      const upg = upgrades[cid] || 0;
      const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
      const isGrabbed = keyboardGrabSlot === idx;
      return `
        <button
          type="button"
          class="v5-workshop-card ${upg > 0 ? 'is-upgraded' : ''} ${isGrabbed ? 'is-grabbed' : ''}"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(card.archetype)}"
          data-v5-workshop-slot="${idx}"
          data-battle-slot-index="${idx}"
          data-battle-card-id="${escapeHtml(cid)}"
          data-focus-key="s2b-slot-${idx}"
          aria-pressed="${isGrabbed ? 'true' : 'false'}"
        >
          <div class="v5-row-between" style="width:100%;">
            <span style="font-size:10.5px;font-weight:900;color:#94a3b8;">#${idx + 1}</span>
            <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.glyph + meta.shortLabel)}</span>
            <span style="font-size:11px;font-weight:900;color:${upg > 0 ? '#fde047' : '#bae6fd'};">${upg > 0 ? `★${effDmg}` : effDmg}</span>
          </div>
          <div class="v5-workshop-art">
            <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
          </div>
          <div style="font-size:11.5px;font-weight:800;color:#f8fafc;line-height:1.15;">${escapeHtml(card.shortName)}</div>
          <div style="font-size:9.5px;color:#94a3b8;line-height:1.15;">${isGrabbed ? '方向键换位 · Esc取消' : escapeHtml(card.roleLabel)}</div>
        </button>
      `;
    })
    .join('');

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s2_workshop">
      <header class="v5-topbar">
        <button type="button" class="v5-icon-btn" data-v5-action="exit-workshop">← 返回大厅</button>
        <div class="v5-onair-pill">✦ 6 槽排阵工坊 · 第 ${floor} 层</div>
        <button
          type="button"
          class="v5-icon-btn"
          data-v5-action="open-boss-intel"
          data-boss-id="${escapeHtml(bossId)}"
          data-floor="${floor}"
          data-focus-key="s2b-boss-intel"
        >首领 ⓘ</button>
      </header>

      <div style="font-size:11px;color:#cbd5e1;text-align:center;flex-shrink:0;">
        指针拖拽换位 · 空格/方向键调序 · 轻点仅查原话详情
      </div>

      <div class="v5-workshop-grid">${cardsHtml}</div>

      <div class="battle-cta-row is-dual">
        <button type="button" class="v5-cta-secondary" data-v5-action="exit-workshop">保存并返回大厅</button>
        <button type="button" class="v5-cta-primary" data-v5-action="start-battle">⚡ 直接迎战</button>
      </div>
    </div>
  `;
}

export function renderS3BattleScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  armorThreshold: number | null;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  speed: 1 | 2;
  paused: boolean;
  isEntering: boolean;
}): string {
  const {
    skin,
    floor,
    bossId,
    maxHp,
    armorThreshold,
    formation,
    upgrades,
    speed,
    paused,
    isEntering,
  } = params;
  const boss = BOSSES[bossId];
  const arenaTimeLabel =
    bossId === 'boss_1'
      ? 'MON 08:00 · 早八月台冷气压'
      : bossId === 'boss_2'
        ? '03:00 · 深夜失眠寝室'
        : '14:00 · 午后论文答辩厅';

  const railHtml = formation
    .map((cid, idx) => {
      const card = BATTLE_CARD_BY_ID[cid];
      const meta = ARCHETYPE_META[card.archetype];
      const upg = upgrades[cid] || 0;
      return `
        <div
          class="v5-s3-slot ${upg > 0 ? 'is-upgraded' : ''}"
          data-s3-slot="${idx}"
          data-route="${escapeHtml(card.archetype)}"
        >
          <img class="v5-pixel-svg v5-s3-slot-art" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
          <div class="v5-s3-slot-meta">
            <span class="v5-s3-slot-num">#${idx + 1} ${escapeHtml(meta.glyph)}${upg > 0 ? '★' : ''}</span>
            <span class="v5-s3-slot-name">${escapeHtml(card.shortName)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const armorPct = armorThreshold !== null ? Math.round((armorThreshold / maxHp) * 100) : null;

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s3">
      <header class="v5-topbar v5-s3-topbar">
        <div class="v5-onair-pill v5-s3-round-pill" data-s3-round-pill>第 ${floor} 层 · 第 1/2 轮</div>
        <div class="v5-top-actions v5-s3-controls">
          <button
            type="button"
            class="v5-icon-btn ${speed === 1 ? 'is-active' : ''}"
            data-v5-action="set-speed"
            data-battle-speed="1"
            aria-pressed="${speed === 1 ? 'true' : 'false'}"
            aria-label="1倍速播放"
          >1×</button>
          <button
            type="button"
            class="v5-icon-btn ${speed === 2 ? 'is-active' : ''}"
            data-v5-action="set-speed"
            data-battle-speed="2"
            aria-pressed="${speed === 2 ? 'true' : 'false'}"
            aria-label="2倍速播放"
          >2×</button>
          <button
            type="button"
            class="v5-icon-btn ${paused ? 'is-active' : ''}"
            data-v5-action="toggle-pause"
            data-s3-pause-btn
            aria-pressed="${paused ? 'true' : 'false'}"
            aria-label="${paused ? '继续演出' : '暂停演出'}"
          >${paused ? '▶' : '⏸'}</button>
          <button
            type="button"
            class="v5-icon-btn"
            data-v5-action="fast-forward"
            aria-label="快进本场"
          >⏭</button>
          <button
            type="button"
            class="v5-icon-btn"
            data-v5-action="open-settings"
            data-focus-key="s3-settings"
            aria-label="设置"
          >⚙️</button>
        </div>
      </header>

      <div class="v5-s3-arena" data-v5-boss-arena="${escapeHtml(bossId)}">
        <div class="v5-s3-scene-scrim" aria-hidden="true"></div>
        <div class="v5-s3-scene-clock">${arenaTimeLabel}</div>

        <!-- Top-Right Boss Pedestal -->
        <div class="v5-s3-boss-row">
          <div class="v5-s3-boss-hud">
            <div class="v5-s3-boss-head">
              <span class="v5-s3-boss-name">《${escapeHtml(boss.name)}》</span>
              <button
                type="button"
                class="v5-s3-intel-btn"
                data-v5-action="open-boss-intel"
                data-boss-id="${escapeHtml(bossId)}"
                data-floor="${floor}"
                data-focus-key="s3-boss-intel"
              >首领 ⓘ</button>
            </div>
            <div class="v5-s3-hp-track">
              <div class="v5-s3-hp-fill" data-s3-hp-fill style="transform:scaleX(1);"></div>
              ${
                armorPct !== null
                  ? `<div class="v5-s3-armor-tick" style="left:${armorPct}%;" aria-hidden="true"></div>`
                  : ''
              }
            </div>
            <div class="v5-s3-boss-sub">
              <span data-s3-hp-text>${maxHp} / ${maxHp}</span>
              ${
                armorThreshold !== null
                  ? `<span class="v5-s3-armor-tag" data-s3-armor-tag>🛡️ 护甲 &gt;${armorThreshold}</span>`
                  : '<span class="v5-s3-armor-tag" data-s3-armor-tag>⚡ 直击现实壁垒</span>'
              }
            </div>
            <div class="v5-s3-warn-line" data-s3-boss-warn data-active="false"></div>
          </div>

          <div class="v5-s3-boss-pedestal">
            <div class="v5-s3-pedestal-ring" aria-hidden="true"></div>
            <img
              class="v5-pixel-svg v5-s3-boss-sprite"
              data-asset-slot="bossBannerSlot"
              data-s3-boss-img
              data-boss-pose="idle"
              src="${escapeHtml(getBossSpriteUrl(bossId))}"
              alt="${escapeHtml(boss.name)}"
              decoding="async"
              draggable="false"
            />
          </div>
        </div>

        <!-- Middle Danmaku Strip (R1 [0,1] / R2 [2,0], Echo=0) -->
        <div class="v5-s3-dm-strip" aria-live="off">
          <div class="v5-s3-dm-pill" data-s3-dm="0" data-active="false"></div>
          <div class="v5-s3-dm-pill" data-s3-dm="1" data-active="false"></div>
          <div class="v5-s3-dm-pill" data-s3-dm="2" data-active="false"></div>
        </div>

        <!-- Bottom-Left Zhouxin V4 45° Diagonal Back & Telemetry -->
        <div class="v5-s3-player-row">
          <div class="v5-s3-zx-pedestal">
            <div class="v5-s3-pedestal-ring is-player" aria-hidden="true"></div>
            <div
              class="v5-s3-zx-stack"
              data-v5-character="zhouxin"
              data-v5-zhouxin-pose="battle_idle"
              data-s3-zx-img
              data-asset-slot="avatarSlot"
              role="img"
              aria-label="轴芯"
            >
              <img class="v5-pixel-svg v5-s3-zx-frame is-idle" src="${escapeHtml(getZhouxinUrl('battle_idle'))}" alt="轴芯" decoding="async" draggable="false" />
              <img class="v5-pixel-svg v5-s3-zx-frame is-cast" src="${escapeHtml(getZhouxinUrl('battle_cast'))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
              <img class="v5-pixel-svg v5-s3-zx-frame is-guard" src="${escapeHtml(getZhouxinUrl('battle_guard'))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            </div>
          </div>

          <div class="v5-s3-telemetry">
            <div class="v5-s3-stat-pill">气氛 <strong data-s3-mood>安静</strong></div>
            <div class="v5-s3-stat-pill">倍率 <strong data-s3-combo>×1.00</strong></div>
            <div class="v5-s3-stat-pill">💧护盾 <strong data-s3-shields>0</strong></div>
            <div class="v5-s3-stat-pill">⚡蓄力 <strong data-s3-carry>+0</strong></div>
            <div class="v5-s3-stat-pill is-wide">💬连弹 <strong data-s3-barrage>0</strong> · 🔁 <strong data-s3-echo>0</strong></div>
          </div>
        </div>

        <!-- L1/L2 Pure GPU VFX Layer + Floating Damage Pill -->
        <div class="v5-s3-vfx-layer" data-s3-vfx-layer data-v5-vfx="" aria-hidden="true">
          <div class="v5-s3-vfx-ring"></div>
          <div class="v5-s3-dmg-pill" data-s3-dmg-pill></div>
        </div>

        <!-- Conditional 22:00 Flashback Cut-in Overlay (0-3 per battle, no pity; Joi ONLY set when active) -->
        <div
          class="v5-s3-flashback-overlay"
          data-v5-flashback-overlay="true"
          data-v5-flashback-active="false"
          aria-hidden="true"
        >
          <div class="v5-s3-fb-head">
            <span class="v5-s3-fb-kicker">📼 22:00 回忆闪回</span>
            <span class="v5-s3-fb-badge" data-s3-fb-badge>高光时刻</span>
          </div>
          <div class="v5-s3-fb-stage">
            <div class="v5-s3-fb-actors">
              <img
                class="v5-pixel-svg v5-s3-fb-joi"
                data-s3-fb-joi
                src="${escapeHtml(getJoiSpriteUrl(skin, 'bust_happy'))}"
                alt="轴伊"
                decoding="async"
                draggable="false"
              />
              ${renderUnifiedMic('v5-s3-fb-mic')}
            </div>
            <div class="v5-s3-fb-copy">
              <div class="v5-s3-fb-title" data-s3-fb-title></div>
              <div class="v5-s3-fb-quote" data-s3-fb-quote></div>
            </div>
          </div>
          <div class="v5-s3-fb-dms">
            <div class="v5-s3-fb-dm" data-s3-fb-dm-0></div>
            <div class="v5-s3-fb-dm" data-s3-fb-dm-1></div>
            <div class="v5-s3-fb-dm" data-s3-fb-dm-2></div>
          </div>
        </div>

        <!-- ON AIR 22:00 Victory Phone Notification Toast -->
        <div
          class="v5-s3-victory-toast"
          data-v5-victory-toast="false"
          aria-hidden="true"
        >
          <div class="v5-s3-victory-card">
            <div class="v5-onair-pill">
              <span class="v5-onair-dot" aria-hidden="true"></span>
              <span>ON AIR · 22:00</span>
            </div>
            <div class="v5-s3-victory-title">📱 手机亮起 · 现实关卡已攻克！</div>
            <div class="v5-s3-victory-sub" data-s3-victory-sub>第 ${floor} 层突破 · 已传回 22:00 直播间</div>
            <button
              type="button"
              class="v5-cta-primary"
              data-v5-action="enter-victory-summary"
            >🎙️ 接听 22:00 直播间捷报 →</button>
          </div>
        </div>
      </div>

      <div class="v5-s3-rail" aria-label="6槽回忆自动演出队列">${railHtml}</div>
    </div>
  `;
}

export function renderS4SupplyScreen(params: {
  skin: CardSkin;
  clearedFloor: number;
  nextBoss: { bossId: BossId; maxHp: number; armorThreshold: number | null };
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  devices: readonly DeviceId[];
  cardOffers: readonly BattleCardId[];
  deviceOffers: readonly DeviceId[];
  draftMode: 'swap' | 'upgrade';
  draftOfferCardId: BattleCardId | null;
  draftReplaceSlotIdx: number | null;
  draftUpgradeSlotIdx: number | null;
  draftDeviceChoice: null | { type: 'keep' } | { type: 'equip'; deviceId: DeviceId; replaceSlot?: 0 | 1 };
  isEntering: boolean;
}): string {
  const {
    skin,
    clearedFloor,
    nextBoss,
    formation,
    upgrades,
    devices,
    cardOffers,
    deviceOffers,
    draftMode,
    draftOfferCardId,
    draftReplaceSlotIdx,
    draftUpgradeSlotIdx,
    draftDeviceChoice,
    isEntering,
  } = params;

  const nextFloor = clearedFloor + 1;
  const fullDevices = devices.length >= 2;
  const bossMeta = BOSSES[nextBoss.bossId];

  let topAreaHtml = '';
  if (draftMode === 'swap') {
    const offersHtml = cardOffers
      .map((cid) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const meta = ARCHETYPE_META[card.archetype];
        const isSel = draftOfferCardId === cid;
        return `
          <div
            class="v5-s4-offer-card ${isSel ? 'is-selected' : ''}"
            data-asset-slot="cardFrameVariant"
            data-route="${escapeHtml(card.archetype)}"
          >
            <button
              type="button"
              class="v5-s4-offer-btn"
              data-v5-draft-offer="${escapeHtml(cid)}"
              data-battle-offer-card="${escapeHtml(cid)}"
              data-focus-key="s4-offer-${escapeHtml(cid)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              <div class="v5-row-between" style="width:100%;font-size:10px;font-weight:800;">
                <span>${escapeHtml(meta.glyph)}${card.rarity === 'high' ? '★' : ''}</span>
                <span>${card.baseDmg}</span>
              </div>
              <div class="v5-thumb-art" style="height:30px;">
                <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="${escapeHtml(card.shortName)}" decoding="async" draggable="false" />
              </div>
              <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.15;">${escapeHtml(card.shortName)}</div>
            </button>
            <button
              type="button"
              class="v5-s4-info-btn"
              data-v5-action="open-detail"
              data-card-id="${escapeHtml(cid)}"
              data-allow-swap-select="true"
              data-focus-key="s4-info-${escapeHtml(cid)}"
              aria-label="查看${escapeHtml(card.shortName)}详情"
            >ⓘ 详情</button>
          </div>
        `;
      })
      .join('');

    const hasPending = draftOfferCardId !== null || draftReplaceSlotIdx !== null;
    const pendingBar = hasPending
      ? `
        <div class="v5-row-between" style="flex-shrink:0;padding:0 2px;">
          <span style="font-size:10.5px;color:#fde68a;">
            ${
              draftOfferCardId && draftReplaceSlotIdx !== null
                ? `已选：换入「${escapeHtml(BATTLE_CARD_BY_ID[draftOfferCardId].shortName)}」→ #${draftReplaceSlotIdx + 1}`
                : draftOfferCardId
                  ? `待换入：${escapeHtml(BATTLE_CARD_BY_ID[draftOfferCardId].shortName)}，请点选下方目标槽`
                  : `目标槽 #${(draftReplaceSlotIdx ?? 0) + 1}，请按键选定上方候选卡`
            }
          </span>
          <button
            type="button"
            class="v5-icon-btn"
            style="font-size:11px;padding:0 10px;"
            data-v5-action="cancel-draft-pick"
          >✕ 取消预选</button>
        </div>
      `
      : `<div style="font-size:10.5px;color:#94a3b8;flex-shrink:0;">拖入下方现役槽换卡 · 轻点仅查详情（Tab+Enter 可无障碍选槽）</div>`;

    const handHtml = formation
      .map((cid, idx) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const meta = ARCHETYPE_META[card.archetype];
        const upg = upgrades[cid] || 0;
        const effDmg = card.baseDmg + upg * UPGRADE_DELTA;
        const isTarget = draftReplaceSlotIdx === idx;
        return `
          <button
            type="button"
            class="v5-s4-hand-btn ${isTarget ? 'is-selected' : ''}"
            data-route="${escapeHtml(card.archetype)}"
            data-v5-draft-slot="${idx}"
            data-battle-draft-slot="${idx}"
            data-battle-slot-index="${idx}"
            data-battle-card-id="${escapeHtml(cid)}"
            aria-pressed="${isTarget ? 'true' : 'false'}"
          >
            <div class="v5-row-between" style="width:100%;font-size:9.5px;font-weight:800;">
              <span>#${idx + 1} ${escapeHtml(meta.glyph)}</span>
              <span style="color:${upg > 0 ? '#fde047' : '#bae6fd'};">${upg > 0 ? '★' : ''}${effDmg}</span>
            </div>
            <div class="v5-mini-card-art">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            </div>
            <div style="font-size:10px;font-weight:800;color:#f8fafc;line-height:1.15;">${escapeHtml(card.shortName)}</div>
          </button>
        `;
      })
      .join('');

    topAreaHtml = `
      <div class="v5-s4-offers-3">${offersHtml}</div>
      ${pendingBar}
      <div class="v5-grid-3x2">${handHtml}</div>
    `;
  } else {
    const upgSlotsHtml = formation
      .map((cid, idx) => {
        const card = BATTLE_CARD_BY_ID[cid];
        const meta = ARCHETYPE_META[card.archetype];
        const upg = upgrades[cid] || 0;
        const curDmg = card.baseDmg + upg * UPGRADE_DELTA;
        const isSel = draftUpgradeSlotIdx === idx;
        return `
          <button
            type="button"
            class="v5-thumb-card-btn ${isSel ? 'is-selected' : ''}"
            style="min-height:66px;"
            data-route="${escapeHtml(card.archetype)}"
            data-v5-action="pick-upgrade-slot"
            data-battle-slot-index="${idx}"
            data-battle-upgrade-card="${escapeHtml(cid)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            <div class="v5-row-between" style="width:100%;font-size:10px;font-weight:800;">
              <span>#${idx + 1} ${escapeHtml(meta.glyph)}</span>
              <span style="color:#fde047;">${curDmg} → ★${curDmg + UPGRADE_DELTA}</span>
            </div>
            <div class="v5-mini-card-art">
              <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
            </div>
            <div style="font-size:10.5px;font-weight:800;color:#f8fafc;">${escapeHtml(card.shortName)}</div>
          </button>
        `;
      })
      .join('');

    topAreaHtml = `
      <div class="battle-sheet-block" style="padding:6px 8px;font-size:11px;">
        <span class="battle-sheet-kicker">★+8 强化现有回忆（仅解锁资格）</span>
        <div>升级后解锁 22:00 回忆闪回资格（受设置与本场 0–3 次剩余额度限制）。</div>
      </div>
      <div class="v5-grid-3x2">${upgSlotsHtml}</div>
    `;
  }

  const keepSelected = draftDeviceChoice?.type === 'keep';
  const equippedEquip = draftDeviceChoice?.type === 'equip' ? draftDeviceChoice : null;

  const devButtonsHtml = deviceOffers
    .map((did) => {
      const dev = DEVICES[did];
      const isSel = equippedEquip?.deviceId === did;
      return `
        <button
          type="button"
          class="v5-s4-dev-btn ${isSel ? 'is-active' : ''}"
          data-v5-action="pick-draft-device"
          data-battle-device-offer="${escapeHtml(did)}"
          aria-pressed="${isSel ? 'true' : 'false'}"
        >
          <div style="display:flex;align-items:center;gap:4px;">
            ${renderDeviceSprite(did)}
          </div>
          <span class="v5-s4-dev-name">${escapeHtml(dev.name)}</span>
          <span class="v5-s4-dev-tag">${escapeHtml(dev.shortTag)}</span>
        </button>
      `;
    })
    .join('');

  const fullDeviceBarHtml = fullDevices
    ? `
      <div class="v5-row-between" style="gap:5px;flex-shrink:0;">
        <button
          type="button"
          class="v5-seg-btn ${keepSelected ? 'is-active' : ''}"
          style="flex:1;min-width:110px;min-height:44px;padding:4px 8px;font-size:10.5px;white-space:nowrap;"
          data-v5-action="pick-keep-devices"
          aria-pressed="${keepSelected ? 'true' : 'false'}"
        >✓ 保留现有 2 件</button>
        ${
          equippedEquip
            ? `
              <button
                type="button"
                class="v5-seg-btn ${equippedEquip.replaceSlot === 0 ? 'is-active' : ''}"
                style="min-width:62px;min-height:44px;padding:4px 8px;font-size:10.5px;white-space:nowrap;"
                data-v5-action="pick-device-replace-slot"
                data-replace-slot="0"
              >替换#1 ${escapeHtml(DEVICES[devices[0]].glyph)}</button>
              <button
                type="button"
                class="v5-seg-btn ${equippedEquip.replaceSlot === 1 ? 'is-active' : ''}"
                style="min-width:62px;min-height:44px;padding:4px 8px;font-size:10.5px;white-space:nowrap;"
                data-v5-action="pick-device-replace-slot"
                data-replace-slot="1"
              >替换#2 ${escapeHtml(DEVICES[devices[1]].glyph)}</button>
            `
            : ''
        }
      </div>
    `
    : '';

  const cardReady =
    (draftMode === 'swap' && draftOfferCardId !== null && draftReplaceSlotIdx !== null) ||
    (draftMode === 'upgrade' && draftUpgradeSlotIdx !== null);
  const deviceReady =
    draftDeviceChoice !== null &&
    (draftDeviceChoice.type === 'keep' ||
      !fullDevices ||
      draftDeviceChoice.replaceSlot === 0 ||
      draftDeviceChoice.replaceSlot === 1);

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s4">
      <header class="v5-topbar">
        <div class="v5-onair-pill">22:00 直播间 · 第 ${clearedFloor} 层战后补给</div>
        <button
          type="button"
          class="v5-icon-btn"
          data-v5-action="open-boss-intel"
          data-boss-id="${escapeHtml(nextBoss.bossId)}"
          data-floor="${nextFloor}"
          data-focus-key="s4-boss-intel"
        >下层首领 ⓘ</button>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
      </header>

      <div class="v5-mini-studio-banner" style="min-height:48px;padding:4px 8px;">
        <div class="v5-mini-cast">
          <img class="v5-pixel-svg" style="width:32px;height:42px;" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'happy'))}" alt="轴伊" decoding="async" draggable="false" />
          ${renderUnifiedMic('v5-mini-mic')}
          ${renderSingleZhouxin('happy', 'v5-mini-zx')}
        </div>
        <div style="flex:1;min-width:0;font-size:10.5px;color:#fde68a;line-height:1.25;">
          下层迎战《${escapeHtml(bossMeta.name)}》(${nextBoss.maxHp}) · 外设 ${devices.length}/2
        </div>
        <div class="v5-row-dual" style="width:152px;">
          <button type="button" class="v5-seg-btn ${draftMode === 'swap' ? 'is-active' : ''}" style="padding:4px 6px;font-size:10.5px;" data-v5-action="draft-mode" data-mode="swap">⇄ 换卡</button>
          <button type="button" class="v5-seg-btn ${draftMode === 'upgrade' ? 'is-active' : ''}" style="padding:4px 6px;font-size:10.5px;" data-v5-action="draft-mode" data-mode="upgrade">★ 强化+8</button>
        </div>
      </div>

      ${topAreaHtml}

      <div style="font-size:10.5px;font-weight:800;color:#93c5fd;flex-shrink:0;">
        ② 演播间外设（3 选 1${fullDevices ? ' · 满槽可选保留或替换' : ''}）
      </div>
      <div class="v5-s4-dev-grid">${devButtonsHtml}</div>
      ${fullDeviceBarHtml}

      <button type="button" class="v5-cta-primary" data-v5-action="confirm-draft" ${cardReady && deviceReady ? '' : 'disabled'}>
        🎁 确认补给 · 进入第 ${nextFloor} 层备播
      </button>
    </div>
  `;
}

export function renderS5VictoryScreen(params: {
  skin: CardSkin;
  runNumber: number;
  floor: number;
  highestFloor: number;
  totalDmgRun: number;
  peakComboRun: number;
  totalFlashbacksRun: number;
  recentClears: ReadonlyArray<{ floor: number; bossId: BossId; totalDmg: number }>;
  formation: readonly BattleCardId[];
  upgrades: Readonly<Record<string, number>>;
  copyState: 'idle' | 'copied' | 'failed';
  isEntering: boolean;
}): string {
  const {
    skin,
    runNumber,
    floor,
    highestFloor,
    totalDmgRun,
    peakComboRun,
    totalFlashbacksRun,
    recentClears,
    formation,
    upgrades,
    copyState,
    isEntering,
  } = params;

  const boss = BOSSES[recentClears[recentClears.length - 1]?.bossId || 'boss_1'];
  const historyStr = recentClears.slice(-3).map((r) => `${r.floor}层 ${BOSSES[r.bossId].name} ✓`).join(' → ');

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_victory">
      <header class="v5-topbar">
        <div class="v5-onair-pill">ON AIR · 22:00 爬塔纪念</div>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
      </header>

      <div class="v5-mini-studio-banner">
        <div class="v5-mini-cast">
          <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'happy'))}" alt="轴伊" decoding="async" draggable="false" />
          ${renderUnifiedMic('v5-mini-mic')}
          ${renderSingleZhouxin('happy', 'v5-mini-zx')}
        </div>
        <div style="flex:1;min-width:0;font-size:11.5px;color:#fef3c7;">
          <div><strong>🎉 第 ${floor} 层克服《${escapeHtml(boss.name)}》！</strong></div>
          <div style="font-size:10.5px;color:#cbd5e1;">最高纪录：第 ${highestFloor} 层 · 本局编号 #${runNumber}</div>
        </div>
      </div>

      <div class="v5-stat-3">
        <div class="v5-stat-tile">
          <div style="font-size:10px;color:#94a3b8;">累计输出</div>
          <div style="font-size:15px;font-weight:900;color:#fde047;">${totalDmgRun}</div>
        </div>
        <div class="v5-stat-tile">
          <div style="font-size:10px;color:#94a3b8;">峰值倍率</div>
          <div style="font-size:15px;font-weight:900;color:#7dd3fc;">×${peakComboRun.toFixed(2)}</div>
        </div>
        <div class="v5-stat-tile">
          <div style="font-size:10px;color:#94a3b8;">22:00 闪回</div>
          <div style="font-size:15px;font-weight:900;color:#f9a8d4;">${totalFlashbacksRun} 次</div>
        </div>
      </div>

      ${historyStr ? `<div style="font-size:10.5px;color:#86efac;text-align:center;">近期克敌：${escapeHtml(historyStr)}</div>` : ''}

      <div class="v5-grid-3x2">
        ${formation
          .map((cid, i) => {
            const c = BATTLE_CARD_BY_ID[cid];
            const u = upgrades[cid] || 0;
            return `
              <button type="button" class="v5-s4-hand-btn" data-route="${escapeHtml(c.archetype)}" data-v5-action="open-detail" data-card-id="${escapeHtml(cid)}">
                <div class="v5-row-between" style="width:100%;font-size:9.5px;color:#cbd5e1;font-weight:800;">
                  <span>#${i + 1} ${escapeHtml(ARCHETYPE_META[c.archetype].glyph)}</span>
                  <span style="color:${u > 0 ? '#fde047' : '#bae6fd'};">${u > 0 ? '★+8' : c.baseDmg}</span>
                </div>
                <div class="v5-mini-card-art">
                  <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
                </div>
                <span style="font-size:10px;font-weight:800;color:#f8fafc;">${escapeHtml(c.shortName)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <button type="button" class="v5-cta-primary" data-v5-action="go-draft">
        🏔️ 继续攀登第 ${floor + 1} 层（前往补给）
      </button>

      <div class="battle-cta-row is-dual">
        <button type="button" class="v5-cta-secondary" data-v5-action="copy-victory-report">
          ${copyState === 'copied' ? '✅ 战报已复制' : copyState === 'failed' ? '⚠️ 点击复制战报' : '📋 复制战报'}
        </button>
        <button type="button" class="v5-cta-secondary" data-v5-action="start-stream">🎲 开启新爬塔</button>
      </div>
      ${
        copyState === 'failed'
          ? '<div class="battle-copy-fallback-note" role="alert">⚠️ 剪贴板不可用，请手动截屏保存当前战报。</div>'
          : ''
      }
      <button type="button" class="v5-cta-secondary" data-v5-action="go-home">返回 22:00 首页</button>
    </div>
  `;
}

export function renderS5DefeatScreen(params: {
  skin: CardSkin;
  floor: number;
  bossId: BossId;
  maxHp: number;
  remainingHp: number;
  totalDmg: number;
  diagnosis: string;
  formation: readonly BattleCardId[];
  canRollback: boolean;
  rollbackFloor: number | null;
  isEntering: boolean;
}): string {
  const { skin, floor, bossId, maxHp, remainingHp, totalDmg, diagnosis, formation, canRollback, rollbackFloor, isEntering } = params;
  const boss = BOSSES[bossId];

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_defeat">
      <header class="v5-topbar">
        <div class="v5-onair-pill">止步第 ${floor} 层 · 温和复盘</div>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
      </header>

      <div class="v5-mini-studio-banner">
        <div class="v5-mini-cast">
          <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'serious'))}" alt="轴伊" decoding="async" draggable="false" />
          ${renderUnifiedMic('v5-mini-mic')}
          ${renderSingleZhouxin('sad', 'v5-mini-zx')}
        </div>
        <div style="flex:1;min-width:0;font-size:11.5px;color:#fef3c7;">
          <div><strong>《${escapeHtml(boss.name)}》剩 ${remainingHp}/${maxHp}</strong></div>
          <div style="font-size:10.5px;color:#cbd5e1;">打出 ${totalDmg} 能量 · 回演播间调下站位再试试吧 ♪</div>
        </div>
      </div>

      <div class="battle-sheet-block" data-battle-diagnosis="true">
        <span class="battle-sheet-kicker">✦ 关键节点复盘</span>
        <div>${escapeHtml(diagnosis)}</div>
      </div>

      <div class="v5-grid-3x2">
        ${formation
          .map((cid, i) => {
            const c = BATTLE_CARD_BY_ID[cid];
            return `
              <button type="button" class="v5-s4-hand-btn" data-route="${escapeHtml(c.archetype)}" data-v5-action="open-detail" data-card-id="${escapeHtml(cid)}">
                <div class="v5-row-between" style="width:100%;font-size:9.5px;color:#94a3b8;font-weight:800;">
                  <span>#${i + 1} ${escapeHtml(ARCHETYPE_META[c.archetype].glyph)}</span>
                  <span style="color:#bae6fd;">${c.baseDmg}</span>
                </div>
                <div class="v5-mini-card-art">
                  <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(cid)}" src="${escapeHtml(getCardArtUrl(cid))}" alt="" aria-hidden="true" decoding="async" draggable="false" />
                </div>
                <span style="font-size:10px;font-weight:800;color:#f8fafc;">${escapeHtml(c.shortName)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <button type="button" class="v5-cta-primary" data-v5-action="retry-prep">↺ 回第 ${floor} 层调序重战</button>
      ${
        canRollback
          ? `<button type="button" class="v5-cta-secondary" data-v5-action="rollback-draft">🔄 回滚至第 ${rollbackFloor} 层战后重挑补给</button>`
          : ''
      }
      <button type="button" class="v5-cta-secondary" data-v5-action="go-home">返回 22:00 首页</button>
    </div>
  `;
}

export function renderS5CodexScreen(params: {
  allCardsCount: number;
  filteredCards: ReadonlyArray<{ id: BattleCardId; shortName: string; archetype: 'barrage' | 'echo' | 'amp' | 'guard'; rarity: 'normal' | 'rare' | 'high'; baseDmg: number }>;
  encounteredSet: ReadonlySet<string>;
  codexTab: 'cards' | 'devices' | 'bosses';
  codexFilter: 'all' | 'barrage' | 'echo' | 'amp' | 'guard' | 'high';
  codexPage: number;
  highestFloor: number;
  isEntering: boolean;
}): string {
  const { allCardsCount, filteredCards, encounteredSet, codexTab, codexFilter, codexPage, highestFloor, isEntering } = params;
  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(filteredCards.length / pageSize));
  const safePage = Math.max(0, Math.min(totalPages - 1, codexPage));
  const slice = filteredCards.slice(safePage * pageSize, (safePage + 1) * pageSize);

  let bodyHtml = '';
  if (codexTab === 'cards') {
    bodyHtml = `
      <div class="v5-filter-row">
        ${(['all', 'barrage', 'echo', 'amp', 'guard', 'high'] as const)
          .map((f) => {
            const label =
              f === 'all' ? '全部' : f === 'high' ? '★高罕' : ARCHETYPE_META[f].glyph + ARCHETYPE_META[f].shortLabel;
            return `<button type="button" class="v5-filter-pill ${codexFilter === f ? 'is-active' : ''}" data-v5-action="codex-filter" data-filter="${f}">${label}</button>`;
          })
          .join('')}
      </div>
      <div class="v5-codex-grid">
        ${slice
          .map((c) => {
            const seen = encounteredSet.has(c.id);
            return `
              <button
                type="button"
                class="v5-codex-card ${seen ? '' : 'is-locked'}"
                data-route="${escapeHtml(c.archetype)}"
                data-v5-action="open-detail"
                data-card-id="${escapeHtml(c.id)}"
                data-focus-key="codex-${escapeHtml(c.id)}"
              >
                <div class="v5-row-between" style="width:100%;font-size:10px;font-weight:800;">
                  <span>${escapeHtml(ARCHETYPE_META[c.archetype].glyph)}${c.rarity === 'high' ? '★' : ''}</span>
                  <span>${seen ? '已邂逅 ✓' : '未邂逅'}</span>
                </div>
                <div class="v5-thumb-art" style="height:40px;">
                  <img class="v5-pixel-svg" data-v5-card-art="${escapeHtml(c.id)}" src="${escapeHtml(getCardArtUrl(c.id))}" alt="${escapeHtml(c.shortName)}" decoding="async" draggable="false" />
                </div>
                <div style="font-size:11px;font-weight:800;color:#f8fafc;">${escapeHtml(c.shortName)}</div>
              </button>
            `;
          })
          .join('')}
      </div>
      <div class="v5-row-between" style="flex-shrink:0;">
        <button type="button" class="v5-icon-btn" data-v5-action="codex-prev" ${safePage <= 0 ? 'disabled' : ''}>◀ 上页</button>
        <span style="font-size:11.5px;color:#cbd5e1;" data-v5-codex-page="${safePage + 1}/${totalPages}">第 ${safePage + 1} / ${totalPages} 页 · 共 ${filteredCards.length} 张</span>
        <button type="button" class="v5-icon-btn" data-v5-action="codex-next" ${safePage >= totalPages - 1 ? 'disabled' : ''}>下页 ▶</button>
      </div>
    `;
  } else if (codexTab === 'devices') {
    bodyHtml = `
      <div style="flex:1;display:flex;flex-direction:column;gap:6px;overflow:hidden;">
        ${(Object.keys(DEVICES) as DeviceId[])
          .map((did) => {
            const d = DEVICES[did];
            return `
              <div class="battle-sheet-block" style="flex-direction:row;align-items:center;gap:8px;padding:6px 8px;">
                ${renderDeviceSprite(did)}
                <div style="min-width:0;flex:1;">
                  <div style="font-size:11.5px;font-weight:800;color:#fef3c7;">${escapeHtml(d.name)} · ${escapeHtml(d.shortTag)}</div>
                  <div style="font-size:10.5px;color:#cbd5e1;">${escapeHtml(d.ruleText)}</div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  } else {
    bodyHtml = `
      <div style="flex:1;display:flex;flex-direction:column;gap:8px;overflow:hidden;">
        ${(['boss_1', 'boss_2', 'boss_3'] as BossId[])
          .map((bid) => {
            const b = BOSSES[bid];
            return `
              <div class="battle-sheet-block" style="flex-direction:row;align-items:center;gap:10px;padding:8px;">
                <img class="v5-pixel-svg" style="width:68px;height:60px;flex-shrink:0;" src="${escapeHtml(getBossSpriteUrl(bid))}" alt="${escapeHtml(b.name)}" decoding="async" draggable="false" />
                <div style="min-width:0;flex:1;">
                  <div style="font-size:12px;font-weight:900;color:#bae6fd;">《${escapeHtml(b.name)}》</div>
                  <div style="font-size:10.5px;color:#cbd5e1;">${escapeHtml(b.passiveRule)}</div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  return `
    <div class="v5-screen-layer ${isEntering ? 'is-entering' : ''}" data-v5-screen="s5_codex">
      <header class="v5-topbar">
        <button type="button" class="v5-icon-btn" data-v5-action="go-home">← 返回</button>
        <div class="v5-onair-pill">全量随机回忆图鉴 · ${encounteredSet.size}/${allCardsCount}</div>
        <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
      </header>

      <div style="font-size:11px;color:#fde68a;text-align:center;flex-shrink:0;">
        🏔️ 现实爬塔最高：第 ${highestFloor} 层 · 全量 ${allCardsCount} 张与补给同源
      </div>

      <div class="v5-row-triple">
        <button type="button" class="v5-seg-btn ${codexTab === 'cards' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="cards">🃏 回忆 (${encounteredSet.size}/${allCardsCount})</button>
        <button type="button" class="v5-seg-btn ${codexTab === 'devices' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="devices">🎧 外设 (6/6)</button>
        <button type="button" class="v5-seg-btn ${codexTab === 'bosses' ? 'is-active' : ''}" data-v5-action="codex-tab" data-tab="bosses">🌙 首领 (3)</button>
      </div>

      ${bodyHtml}
    </div>
  `;
}

