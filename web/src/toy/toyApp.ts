import './toyStyles.css';
import { AVATAR_STATES, escapeHtml, type HostAvatarState } from '../assets/assetRegistry.ts';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import { ToyAudioSynth } from './toyAudio.ts';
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
  type SegmentResolution,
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
  errorCopyState: 'idle' | 'copied' | 'failed';
  confirmEarlyFinish: boolean;
  muted: boolean;
  toastText: string | null;
  perf: {
    resolution: SegmentResolution;
    beatIndex: number; // 1..5
  } | null;
}

const BEAT_DURATIONS_MS = [750, 850, 1200, 900, 1000] as const;

const TOY_AVATAR_LABEL: Record<HostAvatarState, string> = {
  idle: '轴伊开麦中',
  hyped: '高能刷屏中',
  cold: '空气突静',
  overtime: '熬夜加播中',
  goodnight: '晚安下播',
  win: '深夜神回',
  lose: '冷场收尾',
};

function renderToyAvatarBadge(state: HostAvatarState): string {
  const meta = AVATAR_STATES[state];
  return `
    <div class="toy-avatar-pill" data-asset-slot="avatarSlot" data-avatar-state="${escapeHtml(state)}" style="border-color:${meta.accent}55;">
      <svg viewBox="0 0 56 36" width="26" height="16" aria-hidden="true">
        <path d="${meta.wavePath}" fill="none" stroke="${meta.accent}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span class="toy-avatar-name">${escapeHtml(TOY_AVATAR_LABEL[state])}</span>
    </div>
  `;
}

function getCardBaseForMode(card: ToyStoryCard, mode: ToyMode): number {
  return mode === 'toy_a' ? card.baseA : card.baseB;
}

export function mountToyApp(appRoot: HTMLElement, options: ToyAppMountOptions): () => void {
  appRoot.className = 'toy-root-mode';
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new ToyAudioSynth();

  let game: ToyNightState = createToyState(options.initialMode);
  let perfTimerId: number | null = null;
  let detailReturnFocusSelector: string | null = null;
  let errorReturnFocusSelector: string | null = null;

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
    errorCopyState: 'idle',
    confirmEarlyFinish: false,
    muted: audio.isMuted(),
    toastText: null,
    perf: null,
  };

  const focusSelector = (selector: string | null) => {
    if (!selector) return;
    const el = appRoot.querySelector<HTMLElement>(selector);
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  };

  const getFinishButtonSpec = (): { label: string; cls: string } => {
    if (game.currentVibe >= 150) {
      return { label: '🌟 晚安·锁定深夜神回', cls: 'toy-btn-secondary is-lock-win' };
    }
    if (game.currentVibe >= 100) {
      return { label: '🌙 晚安·锁定顺利下播', cls: 'toy-btn-secondary is-lock-win' };
    }
    if (ui.confirmEarlyFinish) {
      return { label: '⚠️ 确认放弃（未达标）', cls: 'toy-btn-secondary is-danger-confirm' };
    }
    return { label: '🚪 提前收尾（未达标）', cls: 'toy-btn-secondary' };
  };

  const clearPerfTimer = () => {
    if (perfTimerId !== null) {
      window.clearTimeout(perfTimerId);
      perfTimerId = null;
    }
  };

  const playBeatAudio = (res: SegmentResolution, beatIdx: number) => {
    if (beatIdx === 1) audio.playBeatEnter();
    else if (beatIdx === 4) {
      if (res.isColdWhiff && !res.shieldSaved) audio.playColdWhiff();
      else audio.playChainCrescendo(res.comboAfter);
    } else if (beatIdx === 5) {
      if (res.finisherDouble) audio.playFinisherBurst();
      else if (game.phase === 'settled') audio.playGoodnight();
    }
  };

  const scheduleNextBeat = () => {
    clearPerfTimer();
    if (!ui.perf) return;
    const curBeat = ui.perf.beatIndex;
    const waitMs = BEAT_DURATIONS_MS[Math.min(4, Math.max(0, curBeat - 1))];
    perfTimerId = window.setTimeout(() => {
      if (!ui.perf) return;
      if (ui.perf.beatIndex < 5) {
        ui.perf = { ...ui.perf, beatIndex: ui.perf.beatIndex + 1 };
        playBeatAudio(ui.perf.resolution, ui.perf.beatIndex);
        render();
        scheduleNextBeat();
      } else {
        ui.perf = null;
        render();
      }
    }, waitMs);
  };

  const startPerformance = (res: SegmentResolution) => {
    clearPerfTimer();
    ui.perf = { resolution: res, beatIndex: 1 };
    playBeatAudio(res, 1);
    render();
    scheduleNextBeat();
  };

  const resetDefaultsForMode = (mode: ToyMode) => {
    clearPerfTimer();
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
    ui.errorCopyState = 'idle';
    ui.confirmEarlyFinish = false;
    ui.perf = null;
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
        data-asset-slot="cardFrameVariant"
      >
        <button
          type="button"
          class="toy-card-select ${selectedClass}"
          data-toy-hand="${escapeHtml(card.id)}"
          data-toy-action="${context === 'supply' ? 'supply-pick-hand' : 'stage-pick-hand'}"
          data-card-id="${escapeHtml(card.id)}"
          aria-pressed="${selectedClass ? 'true' : 'false'}"
          ${exhausted ? 'disabled' : ''}
        >
          <span class="toy-card-title">${escapeHtml(card.shortTitle)}</span>
          <span class="toy-card-meta">
            <span class="toy-tag-chip" data-asset-slot="routeBadgeSlot">${escapeHtml(card.tagLabel)}</span>
            <span class="toy-base-chip">+${base}</span>
            <span class="toy-use-chip">${escapeHtml(useLabel)}</span>
          </span>
        </button>
        <button
          type="button"
          class="toy-info-btn"
          data-toy-action="open-detail"
          data-card-id="${escapeHtml(card.id)}"
          data-focus-key="card-info-${escapeHtml(card.id)}"
          aria-label="查看${escapeHtml(card.shortTitle)}详情"
        >
          <span class="toy-info-badge">ⓘ</span>
        </button>
      </div>
    `;
  };

  const renderStageScreen = () => {
    ensureValidToyASelection();
    const perf = ui.perf;
    const perfBeatIdx = perf ? perf.beatIndex : 0;
    const perfRes = perf ? perf.resolution : null;

    // During Beats 1..3 hold pre-jump mood/combo/buffs/vibe, then transition live on Beat 4..5
    const displayMood = perfRes && perfBeatIdx < 4 ? perfRes.moodBefore : game.roomMood;
    const displayCombo = perfRes && perfBeatIdx < 4 ? perfRes.comboBefore : game.comboMult;
    const displayShield = perfRes && perfBeatIdx < 4 ? perfRes.shieldBefore : game.bottleShield;
    const displaySmooth = perfRes && perfBeatIdx < 4 ? perfRes.smoothBefore : game.smoothThreadBonus;
    const displayVibe =
      perfRes && perfBeatIdx < 5 ? Math.max(0, perfRes.vibeAfter - perfRes.netVibeDelta) : game.currentVibe;

    const avatarState: HostAvatarState =
      !perf && game.verdict === 'god_stream'
        ? 'win'
        : !perf && game.verdict === 'cold_end'
          ? 'lose'
          : displayMood === 'hyped'
            ? 'hyped'
            : displayMood === 'quiet' && (!perf || perfBeatIdx >= 4) && game.lastResolution?.isColdWhiff
              ? 'cold'
              : 'idle';

    const vibePct = Math.min(100, Math.round((displayVibe / 150) * 100));
    const supplyAllowed = !perf && canOpenSupply(game);
    const segDisplay = perfRes ? perfRes.segNum : Math.min(3, 4 - game.segmentsLeft);

    const activeRes = perfRes || game.lastResolution;
    const activeBeat = perfRes ? perfRes.beats[perfBeatIdx - 1] : null;
    const visibleDanmaku =
      perfRes && perfBeatIdx >= 3
        ? perfRes.beats[2]?.danmaku || []
        : !perfRes && game.lastResolution
          ? game.lastResolution.beats[2]?.danmaku || []
          : [];

    const feedTitle = activeBeat
      ? `第 ${activeBeat.index}/5 拍 · ${activeBeat.title}`
      : activeRes
        ? activeRes.headline
        : '🎧 第 1 夜开播啦：先暖场，还是先去话题补给换张牌？';
    const feedLine = activeBeat
      ? activeBeat.detail
      : activeRes
        ? activeRes.reasonText
        : '目标 100 气氛顺利下播，冲到 150 就是今晚「深夜神回」。';

    const feedStateClass =
      activeRes && perfBeatIdx === 5
        ? activeRes.isColdWhiff && !activeRes.shieldSaved
          ? 'is-beat-cold'
          : 'is-beat-highlight'
        : '';

    let decisionHtml = '';
    let ctaHtml = '';

    if (perf) {
      decisionHtml = `
        <div class="toy-decision" data-toy-performing="${perfBeatIdx}">
          <div class="toy-decision-top">
            <span class="toy-selected-label">🎬 正在演出第 ${perf.resolution.segNum} 段（第 ${perfBeatIdx}/5 拍）</span>
            <span class="toy-pill">点按可加速</span>
          </div>
          <div class="toy-preview-hint">故事入场 → 连线动作 → 近窗真弹幕 → 状态连击 → 跳字爆点</div>
        </div>
      `;
      ctaHtml = `
        <div class="toy-cta-row is-single" data-toy-cta="true">
          <button type="button" class="toy-btn-secondary" data-toy-action="skip-performance">
            ${perfBeatIdx < 5 ? '⏩ 快进看本段结算' : '✓ 进入下段抉择'}
          </button>
        </div>
      `;
    } else if (game.phase === 'settled' && game.verdict) {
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
      const finishBtn = getFinishButtonSpec();
      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="${finishBtn.cls}" data-toy-action="finish-night">${escapeHtml(finishBtn.label)}</button>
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
                ? `<button type="button" class="toy-btn-hud" data-toy-action="open-detail" data-card-id="${escapeHtml(selectedCard.id)}" data-focus-key="decision-detail-${escapeHtml(selectedCard.id)}">详情ⓘ</button>`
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

      const finishBtn = getFinishButtonSpec();
      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="${finishBtn.cls}" data-toy-action="finish-night">${escapeHtml(finishBtn.label)}</button>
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
          const isHypedCooldown = game.roomMood === 'hyped';
          pairText = pairPrev.shieldWillSave
            ? isHypedCooldown
              ? '💧 水瓶缓冲会救场：高潮刹车遇冷免 -20，稳回暖场'
              : '💧 水瓶缓冲会救场：安静开场遇冷免 -20，稳回暖场'
            : isHypedCooldown
              ? '⚠️ 高潮打降温组合会泼冷水遇冷（第 2/3 段扣 -20）！点 ⇄ 换序试试'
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

      const finishBtn = getFinishButtonSpec();
      ctaHtml = `
        <div class="toy-cta-row" data-toy-cta="true">
          <button type="button" class="${finishBtn.cls}" data-toy-action="finish-night">${escapeHtml(finishBtn.label)}</button>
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
          <span class="toy-pill">第1夜 · ${game.isFinished && !perf ? '已收尾' : `第${segDisplay}/3段`}</span>
          <span class="toy-pill is-combo" data-toy-combo-pill="true">⚡×${displayCombo.toFixed(1)}</span>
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

      <div class="toy-stage is-mood-${displayMood}" data-asset-slot="bossBannerSlot">
        <div class="toy-stage-top">
          <div class="toy-avatar-compact">
            ${renderToyAvatarBadge(avatarState)}
            <span class="toy-mood-badge is-${displayMood}">直播间：${ROOM_MOOD_LABEL[displayMood]}</span>
          </div>
          <div class="toy-buffs-row">
            ${
              displayShield
                ? `<span class="toy-buff-chip" data-asset-slot="deviceIconSlot">💧 水瓶缓冲</span>`
                : `<span class="toy-buff-chip" data-asset-slot="deviceIconSlot" style="opacity:0.72;">🎙️ 麦架待命</span>`
            }
            ${displaySmooth > 0 ? `<span class="toy-buff-chip">🔥 话茬 +${displaySmooth}</span>` : ''}
          </div>
        </div>

        <div class="toy-vibe-wrap">
          <div class="toy-vibe-head">
            <span>气氛进度 <span class="toy-vibe-num" data-toy-vibe-num="true">${displayVibe}</span> / 100</span>
            <span class="toy-vibe-goal">150 深夜神回</span>
          </div>
          <div class="toy-progress-track">
            <div class="toy-progress-fill" style="width:${vibePct}%"></div>
            <div class="toy-progress-mark-100" title="100 达标线"></div>
          </div>
        </div>

        <div class="toy-stage-feed ${feedStateClass}" data-toy-action="skip-performance">
          <div class="toy-feed-title">${escapeHtml(feedTitle)}</div>
          <div class="toy-feed-line">${escapeHtml(feedLine)}</div>
          ${
            visibleDanmaku.length > 0
              ? `<div class="toy-danmaku-layer" data-toy-danmaku-burst="true">${visibleDanmaku
                  .map(
                    (dm) =>
                      `<span class="toy-dm-lane" data-dm-id="${escapeHtml(dm.danmakuSourceId)}">💬 ${escapeHtml(dm.text)}</span>`
                  )
                  .join('')}</div>`
              : ''
          }
          ${
            activeRes && (!perf || perfBeatIdx === 5)
              ? `<div><span class="toy-score-pop ${activeRes.finisherDouble ? 'is-finisher' : activeRes.isColdWhiff && !activeRes.shieldSaved ? 'is-cold' : ''}" data-toy-score-pop="true">${escapeHtml(activeRes.headline)}</span></div>`
              : ''
          }
        </div>
      </div>

      ${decisionHtml}

      ${
        perf || game.phase !== 'settled'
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
          <div class="toy-pool-card ${isSel ? 'is-selected' : ''}">
            <button
              type="button"
              class="toy-pool-select ${isSel ? 'is-selected' : ''}"
              data-toy-pool="${escapeHtml(card.id)}"
              data-toy-action="supply-pick-pool"
              data-card-id="${escapeHtml(card.id)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              <span class="toy-pool-head">
                <span class="toy-card-title">${escapeHtml(card.shortTitle)}</span>
                <span class="toy-tag-chip" style="display:inline-block;margin-top:3px;">${escapeHtml(card.tagLabel)}</span>
              </span>
              <span class="toy-pool-hint">${escapeHtml(card.poolHint)}</span>
            </button>
            <button
              type="button"
              class="toy-info-btn"
              data-toy-action="open-detail"
              data-card-id="${escapeHtml(card.id)}"
              data-focus-key="pool-info-${escapeHtml(card.id)}"
              aria-label="查看${escapeHtml(card.shortTitle)}详情"
            >
              <span class="toy-info-badge">ⓘ</span>
            </button>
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
      <div class="toy-sheet-backdrop" data-toy-action="close-detail-backdrop">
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
      <div class="toy-sheet-backdrop" data-toy-action="close-error-backdrop">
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
          ${
            ui.errorCopyState === 'failed'
              ? `<div class="toy-copy-fallback-note" role="alert">⚠️ 浏览器限制剪贴板访问，已自动全选上方文本，请手动复制。</div>`
              : ''
          }
          <div class="toy-action-row">
            <button type="button" class="toy-btn-secondary" data-toy-action="copy-error-report">
              ${
                ui.errorCopyState === 'copied'
                  ? '✅ 已复制报错单'
                  : ui.errorCopyState === 'failed'
                    ? '⚠️ 复制失败（重试）'
                    : '📋 复制报错单'
              }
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
        ui.errorCopyState = 'idle';
      }
    },
    { signal }
  );

  const closeErrorModal = () => {
    ui.errorReportCardId = null;
    ui.errorCopyState = 'idle';
    render();
    focusSelector(errorReturnFocusSelector);
    errorReturnFocusSelector = null;
  };

  const closeDetailSheet = () => {
    ui.detailCardId = null;
    render();
    focusSelector(detailReturnFocusSelector);
    detailReturnFocusSelector = null;
  };

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        if (ui.errorReportCardId) {
          e.preventDefault();
          closeErrorModal();
          return;
        }
        if (ui.detailCardId) {
          e.preventDefault();
          closeDetailSheet();
          return;
        }
      }

      if (e.key === 'Tab' && (ui.errorReportCardId || ui.detailCardId)) {
        const dialog = appRoot.querySelector<HTMLElement>(
          ui.errorReportCardId ? '[data-toy-error-sheet]' : '[data-toy-detail-sheet]'
        );
        if (!dialog) return;
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (!active || !dialog.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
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

      if (action !== 'finish-night' && ui.confirmEarlyFinish) {
        ui.confirmEarlyFinish = false;
      }

      // Ignore clicks inside modal sheet itself when hitting the backdrop wrapper
      if (action === 'close-detail-backdrop') {
        if (rawTarget === actionEl) {
          closeDetailSheet();
        }
        return;
      }

      if (action === 'close-error-backdrop') {
        if (rawTarget === actionEl) {
          closeErrorModal();
        }
        return;
      }

      if (action === 'open-detail') {
        e.stopPropagation();
        const cardId = actionEl.dataset.cardId || null;
        if (cardId && TOY_CARD_BY_ID[cardId]) {
          const fk = actionEl.dataset.focusKey;
          detailReturnFocusSelector = fk
            ? `[data-focus-key="${fk}"]`
            : `[data-toy-action="open-detail"][data-card-id="${cardId}"]`;
          ui.detailCardId = cardId;
          render();
          focusSelector('[data-toy-detail-sheet] [data-toy-action="close-detail"]');
        }
        return;
      }

      if (action === 'close-detail') {
        closeDetailSheet();
        return;
      }

      if (action === 'open-error-report') {
        errorReturnFocusSelector = '[data-toy-detail-sheet] [data-toy-action="open-error-report"]';
        ui.errorReportCardId = actionEl.dataset.cardId || ui.detailCardId;
        ui.errorNote = '';
        ui.errorCopyState = 'idle';
        render();
        focusSelector('[data-toy-error-sheet] [data-toy-action="close-error-report"]');
        return;
      }

      if (action === 'close-error-report') {
        closeErrorModal();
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
          if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('Clipboard API unavailable');
          }
          await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
          ui.errorCopyState = 'copied';
          render();
        } catch {
          ui.errorCopyState = 'failed';
          render();
          const pre = appRoot.querySelector('[data-toy-error-sheet] .toy-pre-json');
          if (pre && window.getSelection) {
            const range = document.createRange();
            range.selectNodeContents(pre);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
          }
        }
        return;
      }

      if (action === 'toggle-mute') {
        ui.muted = audio.toggleMute();
        render();
        return;
      }

      if (action === 'skip-performance') {
        if (!ui.perf) return;
        if (ui.perf.beatIndex < 5) {
          clearPerfTimer();
          ui.perf = { ...ui.perf, beatIndex: 5 };
          playBeatAudio(ui.perf.resolution, 5);
          render();
          scheduleNextBeat();
        } else {
          clearPerfTimer();
          ui.perf = null;
          render();
        }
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
          audio.playSwap();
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
        if (ui.perf || game.phase !== 'planning') return;
        const cardId = actionEl.dataset.cardId || null;
        if (!cardId || !canUseCard(game, cardId)) return;
        audio.playTap();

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
        if (ui.perf || game.phase !== 'planning') return;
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
          if (game.lastResolution) {
            startPerformance(game.lastResolution);
          } else {
            render();
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      if (action === 'continue-segment') {
        clearPerfTimer();
        ui.perf = null;
        audio.playTap();
        game = continueNextSegment(game);
        ensureValidToyASelection();
        render();
        return;
      }

      if (action === 'finish-night') {
        if (game.currentVibe < 100 && !ui.confirmEarlyFinish) {
          ui.confirmEarlyFinish = true;
          showToast(`当前 ${game.currentVibe}/100 未达标，再点一次确认放弃本夜`);
          return;
        }
        clearPerfTimer();
        ui.perf = null;
        ui.confirmEarlyFinish = false;
        game = finishNight(game);
        audio.playGoodnight();
        render();
        return;
      }

      if (action === 'restart-night') {
        audio.playTap();
        resetDefaultsForMode(game.mode);
        render();
        return;
      }
    },
    { signal }
  );

  render();

  return () => {
    clearPerfTimer();
    audio.dispose();
    controller.abort();
  };
}
