import './toyStyles.css';
import { escapeHtml, renderAvatarSlot } from '../assets/assetRegistry.ts';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import {
  TOY_CARD_BY_ID,
  TOY_DISCLAIMER_NOTE,
  TOY_GOODNIGHT_DANMAKU,
  TOY_PACK_VERSION,
  type HostAction,
  type ToyMode,
  type ToyStoryCard,
} from './toyData.ts';
import {
  ROOM_MOOD_LABEL,
  VERDICT_META,
  canOpenSupply,
  canPlayToyBPair,
  canUseCard,
  continueNextSegment,
  createToyState,
  finishNight,
  getCardMaxUses,
  playToyASegment,
  playToyBSegment,
  previewToyAAction,
  previewToyBPair,
  swapHandWithPool,
  type ToyNightState,
} from './toyEngine.ts';

export interface ToyAppMountOptions {
  initialMode: ToyMode;
  onRouteChange?: (nextPath: '/toy/a' | '/toy/b') => void;
}

interface ToyUiState {
  screen: 'stage' | 'supply';
  selectedCardAId: string | null;
  selectedAction: HostAction;
  slot1Id: string | null;
  slot2Id: string | null;
  selectedPoolCardId: string | null;
  detailCardId: string | null;
  errorReportCardId: string | null;
  errorNote: string;
  errorCopied: boolean;
  muted: boolean;
  toastText: string | null;
}

function getCardBaseForMode(card: ToyStoryCard, mode: ToyMode): number {
  return mode === 'toy_a' ? card.baseA : card.baseB;
}

export function mountToyApp(appRoot: HTMLElement, options: ToyAppMountOptions): () => void {
  appRoot.className = 'toy-root-mode';
  const controller = new AbortController();
  const { signal } = controller;

  let game: ToyNightState = createToyState(options.initialMode);
  const ui: ToyUiState = {
    screen: 'stage',
    selectedCardAId: 'story_01',
    selectedAction: 'deadpan_save',
    slot1Id: null,
    slot2Id: null,
    selectedPoolCardId: null,
    detailCardId: null,
    errorReportCardId: null,
    errorNote: '',
    errorCopied: false,
    muted: false,
    toastText: null,
  };

  const resetDefaultsForMode = (mode: ToyMode) => {
    game = createToyState(mode);
    ui.screen = 'stage';
    ui.selectedCardAId = game.handIds[0] || null;
    ui.selectedAction = 'deadpan_save';
    ui.slot1Id = null;
    ui.slot2Id = null;
    ui.selectedPoolCardId = null;
    ui.detailCardId = null;
    ui.errorReportCardId = null;
    ui.errorNote = '';
    ui.errorCopied = false;
  };

  const showToast = (text: string) => {
    ui.toastText = text;
    render();
    window.setTimeout(() => {
      if (ui.toastText === text) {
        ui.toastText = null;
        render();
      }
    }, 2000);
  };

  const ensureValidToyASelection = () => {
    if (game.mode !== 'toy_a') return;
    if (!ui.selectedCardAId || !canUseCard(game, ui.selectedCardAId)) {
      ui.selectedCardAId = game.handIds.find((id) => canUseCard(game, id)) || null;
    }
  };

  const renderHandCard = (card: ToyStoryCard, context: 'stage' | 'supply') => {
    const base = getCardBaseForMode(card, game.mode);
    const used = game.usedCounts[card.id] ?? 0;
    const maxUses = getCardMaxUses(game.mode);
    const remaining = Math.max(0, maxUses - used);
    const exhausted = context === 'stage' && remaining <= 0;

    let selectedClass = '';
    if (context === 'stage') {
      if (game.mode === 'toy_a' && ui.selectedCardAId === card.id) {
        selectedClass = 'is-selected';
      } else if (game.mode === 'toy_b') {
        if (ui.slot1Id === card.id) selectedClass = 'is-selected';
        else if (ui.slot2Id === card.id) selectedClass = 'is-selected-slot2';
      }
    }

    const useLabel = exhausted ? '已聊' : `剩${remaining}次`;

    return `
      <div
        class="toy-card ${selectedClass} ${exhausted ? 'is-exhausted' : ''}"
        role="button"
        tabindex="0"
        data-asset-slot="cardFrameVariant"
        data-toy-hand="${escapeHtml(card.id)}"
        data-toy-action="${context === 'supply' ? 'supply-pick-hand' : 'stage-pick-hand'}"
        data-card-id="${escapeHtml(card.id)}"
      >
        <button
          type="button"
          class="toy-info-btn"
          data-toy-action="open-detail"
          data-card-id="${escapeHtml(card.id)}"
          aria-label="查看${escapeHtml(card.shortTitle)}详情"
        >
          <span class="toy-info-badge">ⓘ</span>
        </button>
        <div class="toy-card-title">${escapeHtml(card.shortTitle)}</div>
        <div class="toy-card-meta">
          <span class="toy-tag-chip" data-asset-slot="routeBadgeSlot">${escapeHtml(card.tagLabel)}</span>
          <span class="toy-base-chip">+${base}</span>
          <span class="toy-use-chip">${escapeHtml(useLabel)}</span>
        </div>
      </div>
    `;
  };

  const renderStageScreen = () => {
    ensureValidToyASelection();
    const avatarState =
      game.verdict === 'god_stream'
        ? 'win'
        : game.verdict === 'cold_end'
          ? 'lose'
          : game.roomMood === 'hyped'
            ? 'hyped'
            : game.roomMood === 'quiet' && game.lastResolution?.isColdWhiff
              ? 'cold'
              : 'idle';

    const vibePct = Math.min(100, Math.round((game.currentVibe / 150) * 100));
    const supplyAllowed = canOpenSupply(game);
    const segDisplay = Math.min(3, 4 - game.segmentsLeft);

    const lastRes = game.lastResolution;
    const feedTitle = lastRes
      ? lastRes.headline
      : '🎧 第 1 夜开播啦：先暖场，还是先去话题补给换张牌？';
    const feedLine = lastRes
      ? `${lastRes.reasonText}${lastRes.beats[2]?.danmaku ? ` · 「${lastRes.beats[2].danmaku[0].text}」` : ''}`
      : '目标 100 气氛顺利下播，冲到 150 就是今晚「深夜神回」。';

    let decisionHtml = '';
    let ctaHtml = '';

    if (game.phase === 'settled' && game.verdict) {
      const meta = VERDICT_META[game.verdict];
      const otherModeLabel = game.mode === 'toy_a' ? '切换 Toy B 编排版' : '切换 Toy A 主持版';
      decisionHtml = `
        <div class="toy-settle-box" data-toy-settled="true">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:16px;">${escapeHtml(meta.badge)}</strong>
              <span class="toy-pill">最终气氛 ${game.currentVibe}</span>
            </div>
            <div style="font-size:12px;color:#b7c4e4;margin-top:4px;">${escapeHtml(meta.note)}</div>
          </div>
          <div class="toy-goodnight-pills">
            ${TOY_GOODNIGHT_DANMAKU.map((dm) => `<span class="toy-gn-chip">${escapeHtml(dm)}</span>`).join('')}
          </div>
        </div>
      `;
      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="toy-btn-secondary" data-toy-action="switch-mode">${escapeHtml(otherModeLabel)}</button>
          <button type="button" class="toy-btn-primary" data-toy-action="restart-night">🔄 再来一夜</button>
        </div>
      `;
    } else if (game.phase === 'between_segments') {
      const reached100 = game.currentVibe >= 100;
      decisionHtml = `
        <div class="toy-decision" data-toy-between="true">
          <div class="toy-between-banner">
            ${
              reached100
                ? `<div class="toy-goal-banner">🎉 已达今晚目标 (${game.currentVibe}/100)！见好就收立刻稳赢，续聊若遇冷会扣 -20</div>`
                : `<div class="toy-selected-label">还剩 ${game.segmentsLeft} 段节目 · 决定是否继续播下一段</div>`
            }
            <div class="toy-preview-hint">
              ${
                reached100
                  ? '可点左下方【晚安】锁定胜局，或点【续聊下一段】冲击 150 深夜神回！'
                  : '点击【续聊下一段】继续推高气氛与连击倍率。'
              }
            </div>
          </div>
        </div>
      `;
      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="toy-btn-secondary" data-toy-action="finish-night">🌙 晚安！见好就收</button>
          <button type="button" class="toy-btn-primary" data-toy-action="continue-segment">🎙️ 续聊下一段</button>
        </div>
      `;
    } else if (game.mode === 'toy_a') {
      const selectedCard = ui.selectedCardAId ? TOY_CARD_BY_ID[ui.selectedCardAId] : null;
      const preview = selectedCard ? previewToyAAction(game, selectedCard.id, ui.selectedAction) : null;
      const hintClass = preview
        ? preview.isColdWhiff || preview.isCooldown
          ? 'is-warn'
          : 'is-good'
        : '';

      decisionHtml = `
        <div class="toy-decision">
          <div class="toy-decision-top">
            <span class="toy-selected-label">
              ${selectedCard ? `已选：${escapeHtml(selectedCard.title)}` : '请点下方任意手卡'}
            </span>
            ${
              selectedCard
                ? `<button type="button" class="toy-btn-hud" style="min-height:36px;" data-toy-action="open-detail" data-card-id="${escapeHtml(selectedCard.id)}">详情ⓘ</button>`
                : ''
            }
          </div>
          <div class="toy-action-row">
            <button
              type="button"
              class="toy-action-btn ${ui.selectedAction === 'ride_meme' ? 'is-active-meme' : ''}"
              data-toy-action="pick-host-action"
              data-host-action="ride_meme"
            >🔥 顺势抛梗</button>
            <button
              type="button"
              class="toy-action-btn ${ui.selectedAction === 'deadpan_save' ? 'is-active-save' : ''}"
              data-toy-action="pick-host-action"
              data-host-action="deadpan_save"
            >🧊 淡定自嘲</button>
          </div>
          <div class="toy-preview-hint ${hintClass}">
            ${preview ? `${escapeHtml(preview.title)} · ${escapeHtml(preview.detail)}` : '先选 1 张手卡和主持方式'}
          </div>
        </div>
      `;

      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="toy-btn-secondary" data-toy-action="finish-night">🌙 晚安收尾</button>
          <button
            type="button"
            class="toy-btn-primary"
            data-toy-action="play-segment"
            ${selectedCard ? '' : 'disabled'}
          >🎙️ 开播这一段</button>
        </div>
      `;
    } else {
      // Toy B
      const c1 = ui.slot1Id ? TOY_CARD_BY_ID[ui.slot1Id] : null;
      const c2 = ui.slot2Id ? TOY_CARD_BY_ID[ui.slot2Id] : null;
      const pairPrev = c1 && c2 ? previewToyBPair(game, c1.id, c2.id) : null;
      let pairText = '依次点下方 2 张手卡排好开场与接棒顺序';
      let pairClass = '';

      if (c1 && !c2) {
        pairText = `已放入开场《${c1.shortTitle}》，请再点 1 张手卡接棒`;
      } else if (pairPrev) {
        if (!pairPrev.valid) {
          pairText = pairPrev.reason || '当前组合不可开播';
          pairClass = 'is-warn';
        } else if (pairPrev.isColdWhiff) {
          pairText = pairPrev.shieldWillSave
            ? '💧 水瓶缓冲会救场：安静爆点开场不扣 -20，拉回暖场'
            : '⚠️ 安静时段用爆点/回响开场会遇冷！点 ⇄ 换序试试';
          pairClass = 'is-warn';
        } else if (pairPrev.classification) {
          pairText = `${pairPrev.classification.label}${pairPrev.finisherLikely ? ' · 触发终结×2！' : ''}`;
          pairClass =
            pairPrev.classification.category === 'signature'
              ? 'is-sig'
              : pairPrev.classification.category === 'cooldown'
                ? 'is-warn'
                : 'is-good';
        }
      }

      decisionHtml = `
        <div class="toy-decision">
          <div class="toy-pair-row">
            <button type="button" class="toy-slot-chip ${c1 ? 'is-filled' : ''}" data-toy-action="clear-slot" data-slot="1">
              <span class="toy-slot-kicker">1 · 开场</span>
              <span class="toy-slot-name">${c1 ? escapeHtml(c1.shortTitle) : '点选第1张'}</span>
            </button>
            <button
              type="button"
              class="toy-swap-order-btn"
              data-toy-action="swap-pair-order"
              aria-label="调换两张卡顺序"
              ${c1 && c2 ? '' : 'disabled'}
            >⇄</button>
            <button type="button" class="toy-slot-chip ${c2 ? 'is-filled' : ''}" data-toy-action="clear-slot" data-slot="2">
              <span class="toy-slot-kicker">2 · 接棒</span>
              <span class="toy-slot-name">${c2 ? escapeHtml(c2.shortTitle) : '点选第2张'}</span>
            </button>
          </div>
          <div class="toy-preview-hint ${pairClass}">${escapeHtml(pairText)}</div>
        </div>
      `;

      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="toy-btn-secondary" data-toy-action="finish-night">🌙 晚安收尾</button>
          <button
            type="button"
            class="toy-btn-primary"
            data-toy-action="play-segment"
            ${pairPrev && pairPrev.valid ? '' : 'disabled'}
          >🎙️ 开播这一段</button>
        </div>
      `;
    }

    const handCardsHtml = game.handIds
      .map((id) => renderHandCard(TOY_CARD_BY_ID[id], 'stage'))
      .join('');

    return `
      <div class="toy-hud">
        <div class="toy-hud-left">
          <span class="toy-pill">第1夜 · ${game.isFinished ? '已收尾' : `第${segDisplay}/3段`}</span>
          <span class="toy-pill is-combo">⚡×${game.comboMult.toFixed(1)}</span>
        </div>
        <div class="toy-hud-actions">
          <button
            type="button"
            class="toy-btn-hud ${supplyAllowed ? 'is-highlight' : ''}"
            data-toy-action="open-supply"
            ${supplyAllowed ? '' : 'disabled'}
          >${supplyAllowed ? '话题补给' : '已开播锁定'}</button>
          <button type="button" class="toy-btn-hud" data-toy-action="switch-mode">
            ${game.mode === 'toy_a' ? 'Toy A' : 'Toy B'}
          </button>
          <button
            type="button"
            class="toy-btn-hud"
            data-toy-action="toggle-mute"
            aria-label="切换静音"
          >${ui.muted ? '🔇' : '🔊'}</button>
        </div>
      </div>

      <div class="toy-stage is-mood-${game.roomMood}" data-asset-slot="bossBannerSlot">
        <div class="toy-stage-top">
          <div class="toy-avatar-compact">
            ${renderAvatarSlot(avatarState)}
            <span class="toy-mood-badge is-${game.roomMood}">直播间：${ROOM_MOOD_LABEL[game.roomMood]}</span>
          </div>
          <div class="toy-buffs-row">
            ${
              game.bottleShield
                ? `<span class="toy-buff-chip" data-asset-slot="deviceIconSlot">💧 水瓶缓冲</span>`
                : `<span class="toy-buff-chip" data-asset-slot="deviceIconSlot" style="opacity:0.65;">🎙️ 麦架待命</span>`
            }
            ${game.smoothThreadBonus > 0 ? `<span class="toy-buff-chip">🔥 话茬 +${game.smoothThreadBonus}</span>` : ''}
          </div>
        </div>

        <div class="toy-vibe-wrap">
          <div class="toy-vibe-head">
            <span>气氛进度 <span class="toy-vibe-num">${game.currentVibe}</span> / 100</span>
            <span class="toy-vibe-goal">150 深夜神回</span>
          </div>
          <div class="toy-progress-track">
            <div class="toy-progress-fill" style="width:${vibePct}%"></div>
            <div class="toy-progress-mark-100" title="100 达标线"></div>
          </div>
        </div>

        <div class="toy-stage-feed">
          <div class="toy-feed-title">${escapeHtml(feedTitle)}</div>
          <div class="toy-feed-line">${escapeHtml(feedLine)}</div>
        </div>
      </div>

      ${decisionHtml}

      ${
        game.phase !== 'settled'
          ? `
            <div class="toy-hand-section">
              <div class="toy-section-label">
                <span>我的手卡（${game.mode === 'toy_a' ? '选 1 张' : '选 2 张定先后'} · 点 ⓘ 看原话）</span>
                <span>4 格现役</span>
              </div>
              <div class="toy-hand-grid">${handCardsHtml}</div>
            </div>
          `
          : ''
      }

      ${ctaHtml}
    `;
  };

  const renderSupplyScreen = () => {
    const selectedPool = ui.selectedPoolCardId ? TOY_CARD_BY_ID[ui.selectedPoolCardId] : null;
    const poolHtml = game.poolIds
      .map((id) => {
        const card = TOY_CARD_BY_ID[id];
        const isSel = ui.selectedPoolCardId === card.id;
        return `
          <div
            class="toy-pool-card ${isSel ? 'is-selected' : ''}"
            role="button"
            tabindex="0"
            data-toy-pool="${escapeHtml(card.id)}"
            data-toy-action="supply-pick-pool"
            data-card-id="${escapeHtml(card.id)}"
          >
            <button
              type="button"
              class="toy-info-btn"
              data-toy-action="open-detail"
              data-card-id="${escapeHtml(card.id)}"
              aria-label="查看${escapeHtml(card.shortTitle)}详情"
            >
              <span class="toy-info-badge">ⓘ</span>
            </button>
            <div class="toy-pool-head">
              <div class="toy-card-title">${escapeHtml(card.shortTitle)}</div>
              <div class="toy-tag-chip" style="display:inline-block;margin-top:3px;">${escapeHtml(card.tagLabel)}</div>
            </div>
            <div class="toy-pool-hint">${escapeHtml(card.poolHint)}</div>
          </div>
        `;
      })
      .join('');

    const handCardsHtml = game.handIds
      .map((id) => renderHandCard(TOY_CARD_BY_ID[id], 'supply'))
      .join('');

    return `
      <div class="toy-hud">
        <div class="toy-hud-left">
          <button type="button" class="toy-btn-hud" data-toy-action="close-supply">← 返回舞台</button>
          <strong style="font-size:14px;">话题补给站</strong>
        </div>
        <span class="toy-pill">第1段前可换</span>
      </div>

      <div class="toy-section-label">
        <span>候选话题（3 选换入 · 点击 ⓘ 看原话与细节）</span>
        <span>0 预选</span>
      </div>
      <div class="toy-pool-grid">${poolHtml}</div>

      <div class="toy-supply-guide">
        ${
          selectedPool
            ? `已选中候选《${escapeHtml(selectedPool.shortTitle)}》→ 请点击下方任意现役手卡直接交换（旧卡会退回候选池，不会丢失）。`
            : '先点击上方 1 张候选故事，再点击下方任意手卡完成一对一交换（第 1 段开播后本页将锁定）。'
        }
      </div>

      <div class="toy-hand-section">
        <div class="toy-section-label">
          <span>当前手卡（4 格固定 · 点击即可换出）</span>
          <span>4＋3 互斥池</span>
        </div>
        <div class="toy-hand-grid">${handCardsHtml}</div>
      </div>

      <div class="toy-cta-row is-single" data-toy-cta="true">
        <button type="button" class="toy-btn-primary" data-toy-action="close-supply">← 暂不换卡，返回舞台直接开播</button>
      </div>
    `;
  };

  const renderBottomSheet = () => {
    if (!ui.detailCardId) return '';
    const card = TOY_CARD_BY_ID[ui.detailCardId];
    if (!card) return '';
    const jump = getBilibiliJumpInfo(card);

    return `
      <div class="toy-sheet-backdrop" data-toy-action="close-detail">
        <div class="toy-sheet" role="dialog" aria-modal="true" data-toy-detail-sheet="true">
          <div class="toy-sheet-header">
            <div>
              <div class="toy-sheet-title">${escapeHtml(card.title)}</div>
              <div style="font-size:11.5px;color:#9aa7c7;">${escapeHtml(card.tagLabel)} · 基础气氛 +${getCardBaseForMode(card, game.mode)}（${escapeHtml(card.readTimingLabel)}）</div>
            </div>
            <button type="button" class="toy-btn-hud" data-toy-action="close-detail">关闭</button>
          </div>

          <div class="toy-sheet-block">
            <span class="toy-sheet-kicker">客观事迹摘要</span>
            <div>${escapeHtml(card.summary)}</div>
          </div>

          <div class="toy-sheet-block">
            <span class="toy-sheet-kicker">真实录播原话</span>
            <div>“${escapeHtml(card.verbatim_quote)}”</div>
            <div class="toy-disclaimer">${escapeHtml(TOY_DISCLAIMER_NOTE)}</div>
          </div>

          <div class="toy-sheet-block">
            <span class="toy-sheet-kicker">局内效果</span>
            <div>${escapeHtml(card.effectText)}</div>
          </div>

          ${
            jump.allowed
              ? `
                <a class="toy-jump-link" href="${escapeHtml(jump.url)}" target="_blank" rel="noopener noreferrer">
                  🎬 前往 B 站空降核对 (${escapeHtml(jump.hms)})
                </a>
                <details style="font-size:12px;color:#cbd5e1;">
                  <summary style="cursor:pointer;">手动空降信息 (${escapeHtml(card.episode_date)})</summary>
                  <div style="margin-top:4px;">${escapeHtml(jump.manualHint)}</div>
                </details>
              `
              : ''
          }

          <button
            type="button"
            class="toy-btn-secondary"
            data-toy-action="open-error-report"
            data-card-id="${escapeHtml(card.id)}"
          >⚠️ 一键原话报错</button>
        </div>
      </div>
    `;
  };

  const renderErrorModal = () => {
    if (!ui.errorReportCardId) return '';
    const card = TOY_CARD_BY_ID[ui.errorReportCardId];
    if (!card) return '';
    const payload = buildQuoteErrorReport({
      quote: card,
      packVersion: TOY_PACK_VERSION,
      displayedText: card.verbatim_quote,
      userNote: ui.errorNote,
    });
    const prettyJson = JSON.stringify(payload, null, 2);

    return `
      <div class="toy-sheet-backdrop" data-toy-action="close-error-report">
        <div class="toy-sheet" role="dialog" aria-modal="true" data-toy-error-sheet="true">
          <div class="toy-sheet-header">
            <div class="toy-sheet-title">结构化原话报错单</div>
            <button type="button" class="toy-btn-hud" data-toy-action="close-error-report">关闭</button>
          </div>
          <div class="toy-disclaimer">${escapeHtml(TOY_DISCLAIMER_NOTE)}</div>
          <label style="font-size:12px;color:#cbd5e1;">
            补充说明（可选）
            <textarea
              id="toy-error-note"
              rows="2"
              style="width:100%;margin-top:4px;border-radius:8px;padding:6px;background:#0d111b;border:1px solid #354364;"
              placeholder="例如：时间戳偏差或原话断句建议..."
            >${escapeHtml(ui.errorNote)}</textarea>
          </label>
          <pre class="toy-pre-json">${escapeHtml(prettyJson)}</pre>
          <div class="toy-action-row">
            <button type="button" class="toy-btn-secondary" data-toy-action="copy-error-report">
              ${ui.errorCopied ? '✅ 已复制报错单' : '📋 复制报错单'}
            </button>
            <button type="button" class="toy-btn-primary" data-toy-action="close-error-report">完成返回</button>
          </div>
        </div>
      </div>
    `;
  };

  function render() {
    const innerHtml = ui.screen === 'supply' ? renderSupplyScreen() : renderStageScreen();
    appRoot.innerHTML = `
      <main class="toy-shell" data-toy-mode="${game.mode}">
        ${innerHtml}
        ${ui.toastText ? `<div style="position:absolute;bottom:58px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:999px;background:#1e293b;border:1px solid #5cc8ff;font-size:12px;white-space:nowrap;z-index:35;">${escapeHtml(ui.toastText)}</div>` : ''}
      </main>
      ${renderBottomSheet()}
      ${renderErrorModal()}
    `;
  }

  document.addEventListener(
    'input',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (target && target.id === 'toy-error-note') {
        ui.errorNote = (target as HTMLTextAreaElement).value;
        ui.errorCopied = false;
      }
    },
    { signal }
  );

  document.addEventListener(
    'click',
    async (e) => {
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget) return;

      // Ignore clicks inside modal sheet itself unless an action button was clicked
      const actionEl = rawTarget.closest<HTMLElement>('[data-toy-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.toyAction;

      // If clicking the backdrop directly vs inside dialog
      if (
        (action === 'close-detail' || action === 'close-error-report') &&
        actionEl.classList.contains('toy-sheet-backdrop') &&
        rawTarget !== actionEl
      ) {
        return;
      }

      if (action === 'open-detail') {
        e.stopPropagation();
        const cardId = actionEl.dataset.cardId || null;
        if (cardId && TOY_CARD_BY_ID[cardId]) {
          ui.detailCardId = cardId;
          render();
        }
        return;
      }

      if (action === 'close-detail') {
        ui.detailCardId = null;
        render();
        return;
      }

      if (action === 'open-error-report') {
        ui.errorReportCardId = actionEl.dataset.cardId || ui.detailCardId;
        ui.errorNote = '';
        ui.errorCopied = false;
        render();
        return;
      }

      if (action === 'close-error-report') {
        ui.errorReportCardId = null;
        render();
        return;
      }

      if (action === 'copy-error-report') {
        const card = ui.errorReportCardId ? TOY_CARD_BY_ID[ui.errorReportCardId] : null;
        if (!card) return;
        const payload = buildQuoteErrorReport({
          quote: card,
          packVersion: TOY_PACK_VERSION,
          displayedText: card.verbatim_quote,
          userNote: ui.errorNote,
        });
        try {
          await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
          ui.errorCopied = true;
        } catch {
          ui.errorCopied = true;
        }
        render();
        return;
      }

      if (action === 'toggle-mute') {
        ui.muted = !ui.muted;
        render();
        return;
      }

      if (action === 'switch-mode') {
        const nextMode: ToyMode = game.mode === 'toy_a' ? 'toy_b' : 'toy_a';
        resetDefaultsForMode(nextMode);
        options.onRouteChange?.(nextMode === 'toy_a' ? '/toy/a' : '/toy/b');
        render();
        return;
      }

      if (action === 'open-supply') {
        if (!canOpenSupply(game)) {
          showToast('第 1 段开播后补给站已锁定');
          return;
        }
        ui.selectedPoolCardId = null; // Strict 0 pre-selection!
        ui.screen = 'supply';
        render();
        return;
      }

      if (action === 'close-supply') {
        ui.selectedPoolCardId = null;
        ui.screen = 'stage';
        render();
        return;
      }

      if (action === 'supply-pick-pool') {
        const cardId = actionEl.dataset.cardId || null;
        if (!cardId) return;
        ui.selectedPoolCardId = ui.selectedPoolCardId === cardId ? null : cardId;
        render();
        return;
      }

      if (action === 'supply-pick-hand') {
        const handCardId = actionEl.dataset.cardId || null;
        if (!handCardId) return;
        if (!ui.selectedPoolCardId) {
          showToast('请先点击上方 1 张候选故事');
          return;
        }
        try {
          const poolCard = TOY_CARD_BY_ID[ui.selectedPoolCardId];
          const oldCard = TOY_CARD_BY_ID[handCardId];
          game = swapHandWithPool(game, ui.selectedPoolCardId, handCardId);
          ui.selectedPoolCardId = null;
          if (game.mode === 'toy_a' && ui.selectedCardAId === handCardId) {
            ui.selectedCardAId = poolCard.id;
          }
          if (game.mode === 'toy_b') {
            if (ui.slot1Id === handCardId) ui.slot1Id = null;
            if (ui.slot2Id === handCardId) ui.slot2Id = null;
          }
          ui.screen = 'stage';
          showToast(`已换入《${poolCard.shortTitle}》，退回《${oldCard.shortTitle}》`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      if (action === 'stage-pick-hand') {
        if (game.phase !== 'planning') return;
        const cardId = actionEl.dataset.cardId || null;
        if (!cardId || !canUseCard(game, cardId)) return;

        if (game.mode === 'toy_a') {
          ui.selectedCardAId = cardId;
          render();
          return;
        }

        // Toy B 2-slot selection
        if (ui.slot1Id === cardId) {
          ui.slot1Id = null;
        } else if (ui.slot2Id === cardId) {
          ui.slot2Id = null;
        } else if (!ui.slot1Id) {
          ui.slot1Id = cardId;
        } else if (!ui.slot2Id) {
          ui.slot2Id = cardId;
        } else {
          ui.slot2Id = cardId;
        }
        render();
        return;
      }

      if (action === 'clear-slot') {
        const slot = actionEl.dataset.slot;
        if (slot === '1') ui.slot1Id = null;
        if (slot === '2') ui.slot2Id = null;
        render();
        return;
      }

      if (action === 'swap-pair-order') {
        if (ui.slot1Id && ui.slot2Id) {
          const tmp = ui.slot1Id;
          ui.slot1Id = ui.slot2Id;
          ui.slot2Id = tmp;
          render();
        }
        return;
      }

      if (action === 'pick-host-action') {
        const hostAct = actionEl.dataset.hostAction as HostAction | undefined;
        if (hostAct === 'ride_meme' || hostAct === 'deadpan_save') {
          ui.selectedAction = hostAct;
          render();
        }
        return;
      }

      if (action === 'play-segment') {
        if (game.phase !== 'planning') return;
        try {
          if (game.mode === 'toy_a') {
            if (!ui.selectedCardAId) return;
            game = playToyASegment(game, ui.selectedCardAId, ui.selectedAction);
            ui.selectedCardAId = null;
          } else {
            if (!ui.slot1Id || !ui.slot2Id) return;
            game = playToyBSegment(game, ui.slot1Id, ui.slot2Id);
            ui.slot1Id = null;
            ui.slot2Id = null;
          }
          render();
        } catch (err) {
          showToast(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      if (action === 'continue-segment') {
        game = continueNextSegment(game);
        ensureValidToyASelection();
        render();
        return;
      }

      if (action === 'finish-night') {
        game = finishNight(game);
        render();
        return;
      }

      if (action === 'restart-night') {
        resetDefaultsForMode(game.mode);
        render();
        return;
      }
    },
    { signal }
  );

  render();

  return () => {
    controller.abort();
  };
}
