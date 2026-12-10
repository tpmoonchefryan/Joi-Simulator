import './battleStyles.css';
import { escapeHtml } from '../assets/assetRegistry.ts';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import { BattleAudioSynth } from './battleAudio.ts';
import {
  BATTLE_CARD_BY_ID,
  BATTLE_DISCLAIMER_NOTE,
  BATTLE_GOODNIGHT_DANMAKU,
  BATTLE_PACK_VERSION,
  BOSSES,
  MOOD_LABEL,
  UPGRADE_BONUS,
} from './battleData.ts';
import {
  applyRewardSwap,
  applyRewardUpgrade,
  completeBattlePlayback,
  createInitialRunState,
  getAdjacentChainPreviews,
  getDefeatCausalDiagnosis,
  proceedToPostNight1Reward,
  retryCurrentNightPrep,
  returnToPostNight1RewardWithRollback,
  startBattle,
  swapFormationSlots,
} from './battleEngine.ts';
import type {
  BattleCardId,
  BattleEvent,
  BattleRunState,
  BossId,
  RoomMood,
} from './battleTypes.ts';
import type { ToyDanmaku } from '../toy/toyData.ts';

interface PlaybackSnapshot {
  cursor: number;
  round: 1 | 2;
  activeSlot: 1 | 2 | 3 | 4 | null;
  doneSlots: Set<number>;
  echoTargetSlot: number | null;
  bossHp: number;
  bossState: 'idle' | 'telegraphed' | 'hit' | 'defeated';
  mood: RoomMood;
  combo: number;
  shield: boolean;
  incomingDmg: number;
  incomingCombo: number;
  incomingTargetSlot: number | null;
  finisherShake: boolean;
  yawnRipple: boolean;
  barrageFlash: boolean;
  yawnWarningText: string | null;
  fxPills: Array<{ kind: string; fx: string; text: string }>;
  danmaku: Array<{ id: string; round: 1 | 2; text: string }>;
}

interface BattleUiState {
  selectedPrepSlot: number | null;
  rewardMode: 'swap' | 'upgrade' | null;
  rewardPoolId: BattleCardId | null;
  rewardSlotIdx: number | null;
  rewardUpgradeId: BattleCardId | null;
  speed: 1 | 2;
  muted: boolean;
  detailCardId: BattleCardId | null;
  errorReportCardId: BattleCardId | null;
  errorNote: string;
  errorCopyState: 'idle' | 'copied' | 'failed';
  playback: PlaybackSnapshot | null;
}

function renderBossSvg(bossId: BossId, state: string): string {
  if (bossId === 'boss_cold') {
    const crackOpacity = state === 'hit' || state === 'defeated' ? '1' : '0.28';
    const frostHalo = state === 'telegraphed' ? '0.95' : '0.45';
    return `
      <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
        <defs>
          <linearGradient id="coldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#17345b"/>
            <stop offset="100%" stop-color="#0c1b33"/>
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="26" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-dasharray="3 4" opacity="${frostHalo}"/>
        <rect x="11" y="15" width="42" height="35" rx="9" fill="url(#coldGrad)" stroke="#60a5fa" stroke-width="2.4"/>
        <path d="M18 25h28M18 32h28" stroke="#93c5fd" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="24" cy="21" r="2.2" fill="#bae6fd"/>
        <circle cx="40" cy="21" r="2.2" fill="#bae6fd"/>
        <path d="M21 40c3 3.5 6-3.5 11 0s8-3.5 11 0" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M15 9l6 6M49 9l-6 6M32 6v8" stroke="#bae6fd" stroke-width="2" stroke-linecap="round"/>
        <path d="M25 18l5 11-5 8 7 6" fill="none" stroke="#f8fafc" stroke-width="1.8" opacity="${crackOpacity}"/>
      </svg>
    `;
  }
  const ringOpacity = state === 'telegraphed' ? '0.98' : '0.35';
  const shatterOpacity = state === 'hit' || state === 'defeated' ? '0.95' : '0.2';
  return `
    <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
      <defs>
        <linearGradient id="sleepGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#2c1b4d"/>
          <stop offset="100%" stop-color="#15102b"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="34" r="25" fill="none" stroke="#a855f7" stroke-width="1.8" stroke-dasharray="4 4" opacity="${ringOpacity}"/>
      <circle cx="32" cy="34" r="19.5" fill="url(#sleepGrad)" stroke="#c084fc" stroke-width="2.4"/>
      <path d="M36 21a11 11 0 1 0 10 15 9 9 0 1 1-10-15z" fill="#e9d5ff" opacity="0.92"/>
      <path d="M32 34v-9M32 34l7 4" stroke="#f472b6" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M23 43l5-4 4 4 6-5" fill="none" stroke="#f9a8d4" stroke-width="1.7" opacity="${shatterOpacity}"/>
      <text x="34" y="12" fill="#ddd6fe" font-size="8.5" font-weight="bold">03:00</text>
    </svg>
  `;
}

function getEventDelayMs(ev: BattleEvent, speed: 1 | 2): number {
  const factor = speed === 2 ? 0.5 : 1;
  switch (ev.type) {
    case 'round_start':
      return Math.round(240 * factor);
    case 'slot_start':
      return Math.round(290 * factor);
    case 'buff_consumed':
    case 'boss1_chill':
      return Math.round(260 * factor);
    case 'main_attack':
      return Math.round((ev.finisherDouble ? 540 : 420) * factor);
    case 'danmaku_burst':
      return Math.round(360 * factor);
    case 'barrage_attack':
      return Math.round(380 * factor);
    case 'state_updated':
      return Math.round(240 * factor);
    case 'echo_retrigger':
      return Math.round(500 * factor);
    case 'yawn_warning':
      return Math.round(500 * factor);
    case 'yawn_blocked':
    case 'yawn_hit':
      return Math.round(450 * factor);
    case 'battle_end':
      return Math.round(450 * factor);
  }
}

export function mountBattleApp(appRoot: HTMLElement): () => void {
  appRoot.className = 'battle-root-mode';
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new BattleAudioSynth();

  let game: BattleRunState = createInitialRunState();
  let playbackTimerId: number | null = null;
  let detailReturnFocusSelector: string | null = null;
  let errorReturnFocusSelector: string | null = null;

  const ui: BattleUiState = {
    selectedPrepSlot: null,
    rewardMode: null,
    rewardPoolId: null,
    rewardSlotIdx: null,
    rewardUpgradeId: null,
    speed: 1,
    muted: audio.isMuted(),
    detailCardId: null,
    errorReportCardId: null,
    errorNote: '',
    errorCopyState: 'idle',
    playback: null,
  };

  const clearPlaybackTimer = () => {
    if (playbackTimerId !== null) {
      window.clearTimeout(playbackTimerId);
      playbackTimerId = null;
    }
  };

  const focusSelector = (selector: string | null) => {
    if (!selector) return;
    const el = appRoot.querySelector<HTMLElement>(selector);
    if (el && typeof el.focus === 'function') {
      el.focus();
    }
  };

  const initPlaybackSnapshot = (bossId: BossId): PlaybackSnapshot => ({
    cursor: 0,
    round: 1,
    activeSlot: null,
    doneSlots: new Set<number>(),
    echoTargetSlot: null,
    bossHp: BOSSES[bossId].maxHp,
    bossState: 'idle',
    mood: 'quiet',
    combo: 1.0,
    shield: false,
    incomingDmg: 0,
    incomingCombo: 0,
    incomingTargetSlot: null,
    finisherShake: false,
    yawnRipple: false,
    barrageFlash: false,
    yawnWarningText: null,
    fxPills: [],
    danmaku: [],
  });

  const applyEventToPlayback = (pb: PlaybackSnapshot, ev: BattleEvent) => {
    pb.bossState = 'idle';
    pb.finisherShake = false;
    pb.yawnRipple = false;
    pb.barrageFlash = false;
    pb.echoTargetSlot = null;

    switch (ev.type) {
      case 'round_start':
        pb.round = ev.round;
        pb.doneSlots = new Set<number>();
        pb.activeSlot = null;
        pb.yawnWarningText = null;
        pb.danmaku = [];
        pb.fxPills = [{ kind: 'is-dmg', fx: 'round-start', text: `第 ${ev.round}/2 轮开播` }];
        break;
      case 'slot_start':
        pb.round = ev.round;
        pb.activeSlot = ev.slot;
        pb.yawnWarningText = null;
        pb.fxPills = [];
        pb.danmaku = [];
        audio.playSlotActivate(ev.slot);
        break;
      case 'buff_consumed':
        pb.combo = ev.comboAfterConsume;
        pb.incomingDmg = 0;
        pb.incomingCombo = 0;
        pb.incomingTargetSlot = null;
        pb.fxPills.push({
          kind: 'is-setup',
          fx: 'buff-consumed',
          text: `继承前槽${ev.consumedDmg > 0 ? ` +${ev.consumedDmg}伤` : ''}${ev.consumedCombo > 0 ? ` +${ev.consumedCombo.toFixed(1)}×` : ''}`,
        });
        break;
      case 'boss1_chill':
        pb.fxPills.push({
          kind: 'is-dmg',
          fx: 'boss1-chill',
          text: '❄️ 开场冷气压：本槽主伤减半',
        });
        audio.playColdChill();
        break;
      case 'main_attack':
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        if (ev.finisherDouble) {
          pb.finisherShake = true;
          pb.fxPills.push({
            kind: 'is-gold',
            fx: 'finisher-double',
            text: `⚡ 高光暴击 ×2！-${ev.dmg}`,
          });
          audio.playFinisherDouble();
        } else {
          pb.fxPills.push({
            kind: 'is-dmg',
            fx: 'float-dmg',
            text: `💥 -${ev.dmg}`,
          });
          audio.playHit(pb.combo);
        }
        break;
      case 'danmaku_burst':
        pb.danmaku = ev.danmaku.map((d: ToyDanmaku) => ({
          id: d.danmakuSourceId,
          round: ev.round,
          text: d.text,
        }));
        break;
      case 'barrage_attack':
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.barrageFlash = true;
        pb.fxPills.push({
          kind: 'is-gold',
          fx: 'barrage-darts',
          text: `🎯 捡弹幕飞矢追击 -${ev.dmg}`,
        });
        audio.playBarrage();
        break;
      case 'state_updated':
        pb.mood = ev.moodAfter;
        pb.combo = ev.comboAfter;
        pb.shield = ev.shieldAfter;
        pb.doneSlots.add(ev.slot);
        if (ev.queuedNextDmg > 0 || ev.queuedNextCombo > 0) {
          pb.incomingDmg = ev.queuedNextDmg;
          pb.incomingCombo = ev.queuedNextCombo;
          pb.incomingTargetSlot = (ev.slot % 4) + 1;
          pb.fxPills.push({
            kind: 'is-setup',
            fx: 'setup-charge',
            text:
              ev.queuedNextDmg > 0
                ? `🔥 铺垫充能 → #${pb.incomingTargetSlot} (+${ev.queuedNextDmg}伤)`
                : `🔥 铺垫充能 → #${pb.incomingTargetSlot} (+${ev.queuedNextCombo.toFixed(1)}×)`,
          });
          audio.playChainCharge();
        }
        break;
      case 'echo_retrigger':
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.echoTargetSlot = ev.targetSlot;
        pb.danmaku = [];
        pb.fxPills = [
          {
            kind: 'is-echo',
            fx: 'echo-loop',
            text: `↺ 回响联动 #${ev.targetSlot}`,
          },
          {
            kind: 'is-echo',
            fx: 'echo-bubble',
            text: '🔁 回响复发！',
          },
          {
            kind: 'is-dmg',
            fx: 'float-dmg',
            text: `💥 -${ev.dmg}`,
          },
        ];
        audio.playEchoRetrigger();
        break;
      case 'yawn_warning':
        pb.bossState = 'telegraphed';
        pb.yawnWarningText = ev.text;
        pb.danmaku = [];
        pb.fxPills = [{ kind: 'is-yawn', fx: 'yawn-warning', text: ev.text }];
        audio.playYawnWarning();
        break;
      case 'yawn_blocked':
        pb.yawnWarningText = null;
        pb.shield = false;
        pb.mood = ev.moodAfter;
        pb.combo = ev.comboAfter;
        pb.fxPills = [
          {
            kind: 'is-shield',
            fx: 'shield-counter',
            text: `🛡️ 水瓶盾碎裂挡下哈欠波！倍率反升 +0.5× → ×${ev.comboAfter.toFixed(1)}`,
          },
        ];
        audio.playShieldCounter();
        break;
      case 'yawn_hit':
        pb.yawnWarningText = null;
        pb.yawnRipple = true;
        pb.mood = ev.moodAfter;
        pb.combo = ev.comboAfter;
        pb.fxPills = [
          {
            kind: 'is-yawn',
            fx: 'yawn-hit',
            text: '💤 哈欠波命中！气氛重置回 安静 ×1.0',
          },
        ];
        audio.playYawnHit();
        break;
      case 'battle_end':
        pb.activeSlot = null;
        pb.bossState = ev.win ? 'defeated' : 'idle';
        if (ev.win) audio.playVictory();
        else audio.playDefeat();
        break;
    }
  };

  const finishPlaybackNow = () => {
    clearPlaybackTimer();
    if (game.lastResult?.win) audio.playVictory();
    else if (game.lastResult) audio.playDefeat();
    ui.playback = null;
    game = completeBattlePlayback(game);
    render();
  };

  const scheduleNextPlaybackStep = () => {
    clearPlaybackTimer();
    if (
      (game.phase !== 'battle_night1' && game.phase !== 'battle_night2') ||
      !game.lastResult ||
      !ui.playback
    ) {
      return;
    }
    const events = game.lastResult.events;
    if (ui.playback.cursor >= events.length) {
      finishPlaybackNow();
      return;
    }
    const ev = events[ui.playback.cursor];
    applyEventToPlayback(ui.playback, ev);
    ui.playback.cursor += 1;
    render();
    const delayMs = getEventDelayMs(ev, ui.speed);
    playbackTimerId = window.setTimeout(() => {
      playbackTimerId = null;
      scheduleNextPlaybackStep();
    }, delayMs);
  };

  const getHeaderLabel = (): string => {
    switch (game.phase) {
      case 'prep_night1':
        return '第 1/2 夜 · 备播排阵';
      case 'battle_night1':
        return '第 1/2 夜 · 自动连携';
      case 'night1_defeat':
        return '第 1 夜 · 未达标';
      case 'night1_victory':
        return '第 1 夜 · 突破';
      case 'post_night1_reward':
        return '战后补给（2 选 1）';
      case 'prep_night2':
        return '第 2/2 夜 · 备播排阵';
      case 'battle_night2':
        return '第 2/2 夜 · 自动连携';
      case 'night2_defeat':
        return '第 2 夜 · 未达标';
      case 'final_victory':
        return '双夜收官 · 通关';
    }
  };

  const renderHud = (): string => {
    const inBattle = game.phase === 'battle_night1' || game.phase === 'battle_night2';
    return `
      <header class="battle-hud">
        <div class="battle-hud-left">
          <span class="battle-night-pill" data-battle-phase="${escapeHtml(game.phase)}">${escapeHtml(getHeaderLabel())}</span>
          <span class="battle-avatar-pill" data-asset-slot="avatarSlot" data-avatar-state="${inBattle ? 'hyped' : 'idle'}">
            🎙️ 轴芯值班中
          </span>
        </div>
        <div class="battle-hud-right">
          ${
            inBattle
              ? `
                <button
                  type="button"
                  class="battle-btn-hud ${ui.speed === 1 ? 'is-active' : ''}"
                  data-battle-action="set-speed"
                  data-battle-speed="1"
                >1×</button>
                <button
                  type="button"
                  class="battle-btn-hud ${ui.speed === 2 ? 'is-active' : ''}"
                  data-battle-action="set-speed"
                  data-battle-speed="2"
                >2×</button>
              `
              : ''
          }
          <button
            type="button"
            class="battle-btn-hud"
            data-battle-action="toggle-mute"
            aria-label="${ui.muted ? '取消静音' : '静音'}"
          >${ui.muted ? '🔇' : '🔊'}</button>
        </div>
      </header>
    `;
  };

  const renderBossPanel = (): string => {
    const bossId: BossId = game.night === 1 ? 'boss_cold' : 'boss_sleep';
    const boss = BOSSES[bossId];
    const pb = ui.playback;
    const isOutcome =
      game.phase === 'night1_victory' ||
      game.phase === 'night1_defeat' ||
      game.phase === 'final_victory' ||
      game.phase === 'night2_defeat';
    const outcomeRes = isOutcome ? game.lastResult : null;
    const lastTrace =
      outcomeRes && outcomeRes.trace.length > 0
        ? outcomeRes.trace[outcomeRes.trace.length - 1]
        : null;
    const hp = pb ? pb.bossHp : outcomeRes ? outcomeRes.remainingHp : boss.maxHp;
    const pct = Math.max(0, Math.min(100, (hp / boss.maxHp) * 100));
    const bossState = pb
      ? pb.bossState
      : outcomeRes
        ? outcomeRes.win
          ? 'defeated'
          : 'idle'
        : 'idle';
    const mood: RoomMood = pb ? pb.mood : lastTrace ? lastTrace.moodAfter : 'quiet';
    const combo = pb ? pb.combo : lastTrace ? lastTrace.comboAfter : 1.0;
    const shield = pb ? pb.shield : lastTrace ? lastTrace.shieldAfter : false;
    const moodClass = mood === 'hyped' ? 'is-hyped' : mood === 'warm' ? 'is-warm' : '';

    return `
      <section
        class="battle-boss-panel ${bossId === 'boss_sleep' ? 'is-boss-sleep' : ''}"
        data-asset-slot="bossBannerSlot"
        data-boss-id="${escapeHtml(bossId)}"
      >
        <div class="battle-boss-top">
          <div
            class="battle-boss-svg-wrap"
            data-battle-boss-svg="${escapeHtml(bossId)}"
            data-boss-state="${escapeHtml(bossState)}"
          >
            ${renderBossSvg(bossId, bossState)}
          </div>
          <div class="battle-boss-info">
            <div class="battle-boss-title-row">
              <strong class="battle-boss-name">《${escapeHtml(boss.name)}》</strong>
              <span class="battle-hp-text" data-battle-boss-hp="${hp}">${hp} / ${boss.maxHp}</span>
            </div>
            <div class="battle-hp-track" role="progressbar" aria-valuenow="${hp}" aria-valuemin="0" aria-valuemax="${boss.maxHp}">
              <div class="battle-hp-fill" style="width:${pct}%"></div>
            </div>
          </div>
        </div>
        <div class="battle-boss-rule"><strong>${escapeHtml(boss.passiveTitle)}：</strong>${escapeHtml(boss.passiveRule)}</div>
        <div class="battle-status-strip">
          <span class="battle-stat-chip ${moodClass}" data-battle-mood="${escapeHtml(mood)}">气氛：${escapeHtml(MOOD_LABEL[mood])}</span>
          <span class="battle-stat-chip" data-battle-combo="${combo.toFixed(1)}">倍率：×${combo.toFixed(1)}</span>
          <span
            class="battle-stat-chip ${shield ? 'is-shield-ready' : ''}"
            data-asset-slot="deviceIconSlot"
            data-battle-shield="${shield ? '1' : '0'}"
          >${shield ? '💧 水瓶盾：就绪' : '💧 水瓶盾：无'}</span>
        </div>
      </section>
    `;
  };

  const renderSlotCard = (
    cardId: BattleCardId,
    slotIndex: number,
    mode: 'prep' | 'battle' | 'reward',
    focusPrefix: string
  ): string => {
    const card = BATTLE_CARD_BY_ID[cardId];
    const upgraded = game.upgradedCardId === cardId;
    const effectiveDmg = card.baseDmg + (upgraded ? UPGRADE_BONUS : 0);
    const slotNum = slotIndex + 1;
    const pb = ui.playback;

    let slotStateAttr = '';
    let stateGlyph = `#${slotNum}`;
    let selectedClass = '';
    let ariaPressed = 'false';

    if (mode === 'prep') {
      const isSelected = ui.selectedPrepSlot === slotIndex;
      if (isSelected) {
        selectedClass = 'is-selected';
        ariaPressed = 'true';
      }
    } else if (mode === 'battle' && pb) {
      if (pb.echoTargetSlot === slotNum) {
        slotStateAttr = 'data-battle-slot-state="echo-target"';
        stateGlyph = `↺#${slotNum}`;
      } else if (pb.activeSlot === slotNum) {
        slotStateAttr = 'data-battle-slot-state="active"';
        stateGlyph = `▶#${slotNum}`;
      } else if (pb.doneSlots.has(slotNum)) {
        slotStateAttr = 'data-battle-slot-state="done"';
        stateGlyph = `✓#${slotNum}`;
      } else {
        slotStateAttr = 'data-battle-slot-state="waiting"';
      }
    } else if (mode === 'reward') {
      const isSwapSlot = ui.rewardMode === 'swap' && ui.rewardSlotIdx === slotIndex;
      const isUpgradeCard = ui.rewardMode === 'upgrade' && ui.rewardUpgradeId === cardId;
      if (isSwapSlot || isUpgradeCard) {
        selectedClass = 'is-selected';
        ariaPressed = 'true';
      }
    }

    const showIncoming =
      mode === 'battle' &&
      pb &&
      pb.incomingTargetSlot === slotNum &&
      (pb.incomingDmg > 0 || pb.incomingCombo > 0);

    const actionName =
      mode === 'prep'
        ? 'pick-prep-slot'
        : mode === 'reward'
          ? 'pick-reward-active'
          : 'noop-slot';

    return `
      <div
        class="battle-slot-card ${selectedClass}"
        data-asset-slot="cardFrameVariant"
        data-route="${escapeHtml(card.tag)}"
        data-battle-slot-card="${slotIndex}"
        ${slotStateAttr}
      >
        <button
          type="button"
          class="battle-slot-main-btn"
          data-battle-action="${actionName}"
          data-battle-slot-index="${slotIndex}"
          data-battle-card-id="${escapeHtml(card.id)}"
          ${mode === 'reward' ? `data-battle-reward-slot="${slotIndex}" data-battle-upgrade-card="${escapeHtml(card.id)}"` : ''}
          aria-pressed="${ariaPressed}"
          ${mode === 'battle' ? 'disabled' : ''}
        >
          <div class="battle-slot-top-row">
            <span class="battle-slot-idx">${escapeHtml(stateGlyph)}</span>
            <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.tag)}">${escapeHtml(card.tagLabel)}</span>
            <span class="battle-dmg-badge">${effectiveDmg}${upgraded ? ` (+${UPGRADE_BONUS})` : ''}</span>
          </div>
          <div class="battle-card-name">${escapeHtml(card.shortName)}</div>
          ${
            showIncoming
              ? `<div class="battle-incoming-buff" data-battle-incoming-buff="true">⚡ 蓄力${pb!.incomingDmg > 0 ? `+${pb!.incomingDmg}伤` : ''}${pb!.incomingCombo > 0 ? `+${pb!.incomingCombo.toFixed(1)}×` : ''}</div>`
              : `<div class="battle-card-sub">${escapeHtml(card.chainHint)}</div>`
          }
        </button>
        <button
          type="button"
          class="battle-info-btn"
          data-battle-action="open-detail"
          data-card-id="${escapeHtml(card.id)}"
          data-focus-key="${escapeHtml(`${focusPrefix}-${card.id}`)}"
          aria-label="查看${escapeHtml(card.shortName)}详情"
        >
          <span class="battle-info-circle">ⓘ</span>
        </button>
      </div>
    `;
  };

  const renderPrepScreen = (): string => {
    const boss = BOSSES[game.night === 1 ? 'boss_cold' : 'boss_sleep'];
    const chains = getAdjacentChainPreviews(game.formation);
    const chainHtml = chains.length
      ? chains
          .map(
            (c) =>
              `<span class="battle-chain-pill ${c.tone === 'orange' ? 'is-orange' : 'is-purple'}" data-battle-chain="${escapeHtml(c.type)}">#${c.fromSlot + 1} ${escapeHtml(c.label)}</span>`
          )
          .join('')
      : '<span class="battle-chain-empty">暂无相邻槽位连携（调整站位即可预览）</span>';

    const lockHint =
      game.night === 1
        ? '第 1 夜仅支持调序（点击两张卡互换位置 · 过关后再解锁新卡）'
        : `${game.upgradedCardId ? `已强化「${BATTLE_CARD_BY_ID[game.upgradedCardId].shortName}」+${UPGRADE_BONUS}` : '已更新第 2 夜阵容'} · 点击两张卡可继续调序`;

    const gridHtml = game.formation
      .map((id, idx) => renderSlotCard(id, idx, 'prep', 'prep-info'))
      .join('');

    return `
      ${renderBossPanel()}
      <div class="battle-main">
        <div class="battle-guide-line">${escapeHtml(boss.prepHint)}<br/>${escapeHtml(lockHint)}</div>
        <div class="battle-chain-strip" data-battle-chain-preview="true">${chainHtml}</div>
        <div class="battle-grid-4">${gridHtml}</div>
      </div>
      <div class="battle-cta-row">
        <button type="button" class="battle-btn-primary" data-battle-action="start-battle">🎙️ 开播自动连携（2 轮自动结算）</button>
      </div>
    `;
  };

  const renderBattleScreen = (): string => {
    const pb = ui.playback;
    const roundText = pb ? `第 ${pb.round}/2 轮` : '准备中';
    const gridHtml = game.formation
      .map((id, idx) => renderSlotCard(id, idx, 'battle', 'battle-info'))
      .join('');

    const fxHtml = pb
      ? pb.fxPills
          .map(
            (p) =>
              `<span class="battle-fx-pill ${escapeHtml(p.kind)}" data-battle-fx="${escapeHtml(p.fx)}">${escapeHtml(p.text)}</span>`
          )
          .join('')
      : '';

    const danmakuHtml = pb && pb.danmaku.length > 0
      ? `
        <div class="battle-danmaku-list" data-battle-danmaku-stage="true">
          ${pb.danmaku
            .map(
              (d) =>
                `<div class="battle-dm-item" data-danmaku-id="${escapeHtml(d.id)}" data-danmaku-round="${d.round}">💬 ${escapeHtml(d.text)}</div>`
            )
            .join('')}
        </div>
      `
      : '';

    const yawnClass = pb?.yawnWarningText ? 'is-yawn-active' : '';

    return `
      ${renderBossPanel()}
      <div class="battle-main">
        <div class="battle-fx-stage ${yawnClass}">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#93c5fd;font-weight:700;">
            <span>自动连携回放中 · ${escapeHtml(roundText)}</span>
            <span>点击「⏩ 快进」可直达结算</span>
          </div>
          <div class="battle-fx-badges">${fxHtml}</div>
          ${danmakuHtml}
        </div>
        <div class="battle-grid-4">${gridHtml}</div>
      </div>
      <div class="battle-cta-row">
        <button type="button" class="battle-btn-secondary" data-battle-action="fast-forward">⏩ 快进本场直达结算</button>
      </div>
    `;
  };

  const renderOutcomeScreen = (): string => {
    const res = game.lastResult;
    if (!res) return '';
    const boss = BOSSES[res.bossId];

    if (game.phase === 'night1_victory') {
      return `
        ${renderBossPanel()}
        <div class="battle-main">
          <div class="battle-outcome-card is-win" data-battle-outcome="night1_victory">
            <div class="battle-outcome-title">🎉 第 1 夜突破！《${escapeHtml(boss.name)}》退场</div>
            <div class="battle-diagnosis-box">
              在第 <strong>${res.endRound} 轮 · 第 ${res.endSlot} 槽</strong>完成击破（累计热度 ${res.totalDamage}）。<br/>
              第 2 夜即将面对更凶的《凌晨三点睡神》（360 热度，【哈欠波】打断气氛与倍率），先去挑 1 项战后补给！
            </div>
            <div class="battle-chain-strip">
              ${game.formation.map((id, i) => `<span class="battle-chain-pill is-orange">#${i + 1} ${escapeHtml(BATTLE_CARD_BY_ID[id].shortName)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="battle-cta-row">
          <button type="button" class="battle-btn-primary" data-battle-action="go-reward">🎁 前往战后补给（2 选 1）</button>
        </div>
      `;
    }

    if (game.phase === 'final_victory') {
      return `
        ${renderBossPanel()}
        <div class="battle-main">
          <div class="battle-outcome-card is-win" data-battle-outcome="final_victory">
            <div class="battle-outcome-title">🌟 双夜收官成功！熬过凌晨三点</div>
            <div class="battle-diagnosis-box">
              在第 <strong>${res.endRound} 轮 · 第 ${res.endSlot} 槽</strong>击破《${escapeHtml(boss.name)}》（累计热度 <strong>${res.totalDamage}</strong>）！<br/>
              今晚排阵与节奏联动圆满收尾，弹幕进入晚安模式：
            </div>
            <div class="battle-goodnight-pills">
              ${BATTLE_GOODNIGHT_DANMAKU.map((t) => `<span class="battle-gn-chip">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="battle-cta-row">
          <button type="button" class="battle-btn-primary" data-battle-action="restart-run">🌙 再开一局（重玩第 1 夜）</button>
        </div>
      `;
    }

    const diagnosis = getDefeatCausalDiagnosis(res);
    const isNight2 = game.phase === 'night2_defeat';
    return `
      ${renderBossPanel()}
      <div class="battle-main">
        <div class="battle-outcome-card is-defeat" data-battle-outcome="${escapeHtml(game.phase)}">
          <div class="battle-outcome-title">💤 本场未打穿《${escapeHtml(boss.name)}》</div>
          <div class="battle-diagnosis-box" data-battle-diagnosis="true">
            <div>累计打出 <strong>${res.totalDamage}</strong> 热度，Boss 仍剩 <strong>${res.remainingHp}</strong> 点。</div>
            <div style="margin-top:6px;">${escapeHtml(diagnosis)}</div>
          </div>
          <div class="battle-chain-strip">
            ${game.formation.map((id, i) => `<span class="battle-chain-pill is-purple">#${i + 1} ${escapeHtml(BATTLE_CARD_BY_ID[id].shortName)}</span>`).join('')}
          </div>
        </div>
      </div>
      <div class="battle-cta-row ${isNight2 ? 'is-dual' : ''}">
        <button type="button" class="battle-btn-secondary" data-battle-action="retry-prep">↺ 回第 ${res.bossId === 'boss_cold' ? '1' : '2'} 夜改阵</button>
        ${
          isNight2
            ? '<button type="button" class="battle-btn-primary" data-battle-action="rollback-reward">🔄 重挑第 1 夜补给</button>'
            : ''
        }
      </div>
    `;
  };

  const renderRewardScreen = (): string => {
    const poolHtml = game.pool
      .map((id) => {
        const card = BATTLE_CARD_BY_ID[id];
        const isSel = ui.rewardMode === 'swap' && ui.rewardPoolId === id;
        return `
          <div class="battle-pool-card ${isSel ? 'is-selected' : ''}" data-asset-slot="cardFrameVariant" data-route="${escapeHtml(card.tag)}">
            <button
              type="button"
              class="battle-pool-btn"
              data-battle-action="pick-reward-pool"
              data-battle-pool="${escapeHtml(card.id)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              <div class="battle-pool-top-row">
                <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.tag)}">${escapeHtml(card.tagLabel)}</span>
                <span class="battle-dmg-badge">${card.baseDmg}</span>
              </div>
              <div class="battle-pool-name">${escapeHtml(card.shortName)}</div>
              <div class="battle-card-sub">${escapeHtml(card.chainHint)}</div>
            </button>
            <button
              type="button"
              class="battle-info-btn"
              data-battle-action="open-detail"
              data-card-id="${escapeHtml(card.id)}"
              data-focus-key="reward-pool-info-${escapeHtml(card.id)}"
              aria-label="查看${escapeHtml(card.shortName)}详情"
            >
              <span class="battle-info-circle">ⓘ</span>
            </button>
          </div>
        `;
      })
      .join('');

    const activeHtml = game.formation
      .map((id, idx) => renderSlotCard(id, idx, 'reward', 'reward-active-info'))
      .join('');

    const canConfirm =
      (ui.rewardMode === 'swap' && ui.rewardPoolId !== null && ui.rewardSlotIdx !== null) ||
      (ui.rewardMode === 'upgrade' && ui.rewardUpgradeId !== null);

    let guideText = '第 1 夜胜利！请从「换入新卡」或「单卡 +6（进阶挑战）」中任选 1 项（未预选）：';
    if (ui.rewardMode === 'swap') {
      if (ui.rewardPoolId && ui.rewardSlotIdx !== null) {
        guideText = `准备用「${BATTLE_CARD_BY_ID[ui.rewardPoolId].shortName}」替换 #${ui.rewardSlotIdx + 1}「${BATTLE_CARD_BY_ID[game.formation[ui.rewardSlotIdx]].shortName}」。`;
      } else if (ui.rewardPoolId) {
        guideText = `已选新卡「${BATTLE_CARD_BY_ID[ui.rewardPoolId].shortName}」，请点选下方要替换出去的现役卡。`;
      } else {
        guideText = '请先点上方 1 张候选新卡，再点下方 1 张现役卡完成一对一替换。';
      }
    } else if (ui.rewardMode === 'upgrade') {
      guideText = ui.rewardUpgradeId
        ? `进阶挑战：将为「${BATTLE_CARD_BY_ID[ui.rewardUpgradeId].shortName}」永久增加 +${UPGRADE_BONUS} 基础伤害！`
        : '进阶挑战：不换入新卡，点选下方任意 1 张现役卡使其永久 +6 基础伤害。';
    }

    return `
      <div class="battle-main" data-battle-reward-screen="true">
        <div class="battle-guide-line">${escapeHtml(guideText)}</div>
        <div class="battle-reward-tabs">
          <button
            type="button"
            class="battle-tab-btn ${ui.rewardMode === 'swap' ? 'is-selected' : ''}"
            data-battle-action="reward-mode"
            data-reward-mode="swap"
            aria-pressed="${ui.rewardMode === 'swap' ? 'true' : 'false'}"
          >🔄 换入 1 张新卡</button>
          <button
            type="button"
            class="battle-tab-btn ${ui.rewardMode === 'upgrade' ? 'is-selected' : ''}"
            data-battle-action="reward-mode"
            data-reward-mode="upgrade"
            aria-pressed="${ui.rewardMode === 'upgrade' ? 'true' : 'false'}"
          >✨ 现役卡 +6（进阶挑战）</button>
        </div>
        <div class="battle-pool-3">${poolHtml}</div>
        <div class="battle-grid-4">${activeHtml}</div>
      </div>
      <div class="battle-cta-row">
        <button
          type="button"
          class="battle-btn-primary"
          data-battle-action="confirm-reward"
          ${canConfirm ? '' : 'disabled'}
        >🎁 确认补给并进入第 2 夜备播</button>
      </div>
    `;
  };

  const renderDetailSheet = (): string => {
    if (!ui.detailCardId) return '';
    const card = BATTLE_CARD_BY_ID[ui.detailCardId];
    if (!card) return '';
    const jump = getBilibiliJumpInfo(card);
    const effectiveDmg = card.baseDmg + (game.upgradedCardId === card.id ? UPGRADE_BONUS : 0);

    return `
      <div class="battle-sheet-backdrop" data-battle-action="close-detail-backdrop">
        <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-detail-sheet="true">
          <div class="battle-sheet-header">
            <div>
              <div class="battle-sheet-title">${escapeHtml(card.shortName)}</div>
              <div style="font-size:12px;color:#93c5fd;margin-top:2px;">
                <span class="battle-tag-badge">${escapeHtml(card.tagLabel)}</span>
                <span style="margin-left:6px;">基础 ${effectiveDmg}${game.upgradedCardId === card.id ? ` (+${UPGRADE_BONUS})` : ''}</span>
              </div>
            </div>
            <button type="button" class="battle-btn-hud" data-battle-action="close-detail">关闭</button>
          </div>

          <div class="battle-sheet-block">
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
            <span class="battle-sheet-kicker">战斗效果</span>
            <div>${escapeHtml(card.effectDetail)}</div>
          </div>

          ${
            jump.allowed
              ? `
                <a class="battle-jump-link" href="${escapeHtml(jump.url)}" target="_blank" rel="noopener noreferrer">
                  🎬 前往 B 站空降核对 (${escapeHtml(jump.hms)})
                </a>
                <details style="font-size:12px;color:#cbd5e1;">
                  <summary style="cursor:pointer;">手动时间点信息 (${escapeHtml(card.episode_date)})</summary>
                  <div style="margin-top:4px;">${escapeHtml(jump.manualHint)}</div>
                </details>
              `
              : ''
          }

          <button
            type="button"
            class="battle-btn-secondary"
            data-battle-action="open-error-report"
            data-card-id="${escapeHtml(card.id)}"
          >⚠️ 一键原话报错</button>
        </div>
      </div>
    `;
  };

  const renderErrorSheet = (): string => {
    if (!ui.errorReportCardId) return '';
    const card = BATTLE_CARD_BY_ID[ui.errorReportCardId];
    if (!card) return '';
    const payload = buildQuoteErrorReport({
      quote: card,
      packVersion: BATTLE_PACK_VERSION,
      displayedText: card.verbatim_quote,
      userNote: ui.errorNote,
    });
    const prettyJson = JSON.stringify(payload, null, 2);

    return `
      <div class="battle-sheet-backdrop" data-battle-action="close-error-backdrop">
        <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-error-sheet="true">
          <div class="battle-sheet-header">
            <div class="battle-sheet-title">结构化原话报错单</div>
            <button type="button" class="battle-btn-hud" data-battle-action="close-error-report">关闭</button>
          </div>
          <div style="font-size:11px;color:#9aa7c7;">${escapeHtml(BATTLE_DISCLAIMER_NOTE)}</div>
          <label style="font-size:12px;color:#cbd5e1;">
            补充说明（可选）
            <textarea
              id="battle-error-note"
              rows="2"
              style="width:100%;margin-top:4px;border-radius:8px;padding:6px;background:#0d111b;border:1px solid #354364;"
              placeholder="例如：时间戳偏差或断句建议..."
            >${escapeHtml(ui.errorNote)}</textarea>
          </label>
          <pre class="battle-pre-json">${escapeHtml(prettyJson)}</pre>
          ${
            ui.errorCopyState === 'failed'
              ? '<div class="battle-copy-fallback-note" role="alert">⚠️ 浏览器限制剪贴板访问，已自动全选上方文本，请手动复制。</div>'
              : ''
          }
          <div class="battle-cta-row is-dual">
            <button type="button" class="battle-btn-secondary" data-battle-action="copy-error-report">
              ${
                ui.errorCopyState === 'copied'
                  ? '✅ 已复制'
                  : ui.errorCopyState === 'failed'
                    ? '⚠️ 复制失败（重试）'
                    : '📋 复制报错单'
              }
            </button>
            <button type="button" class="battle-btn-primary" data-battle-action="close-error-report">完成返回</button>
          </div>
        </div>
      </div>
    `;
  };

  function render(): void {
    let bodyHtml = '';
    if (game.phase === 'prep_night1' || game.phase === 'prep_night2') {
      bodyHtml = renderPrepScreen();
    } else if (game.phase === 'battle_night1' || game.phase === 'battle_night2') {
      bodyHtml = renderBattleScreen();
    } else if (game.phase === 'post_night1_reward') {
      bodyHtml = renderRewardScreen();
    } else {
      bodyHtml = renderOutcomeScreen();
    }

    const fxClasses = [
      ui.playback?.finisherShake ? 'is-finisher-shake' : '',
      ui.playback?.yawnRipple ? 'is-yawn-ripple' : '',
      ui.playback?.barrageFlash ? 'is-barrage-flash' : '',
    ]
      .filter(Boolean)
      .join(' ');

    appRoot.innerHTML = `
      <main class="battle-shell ${fxClasses}" data-battle-night="${game.night}">
        ${renderHud()}
        ${bodyHtml}
      </main>
      ${renderDetailSheet()}
      ${renderErrorSheet()}
    `;
  }

  const closeErrorSheet = () => {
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
    'input',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (target && target.id === 'battle-error-note') {
        ui.errorNote = (target as HTMLTextAreaElement).value;
        ui.errorCopyState = 'idle';
      }
    },
    { signal }
  );

  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') {
        if (ui.errorReportCardId) {
          e.preventDefault();
          closeErrorSheet();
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
          ui.errorReportCardId ? '[data-battle-error-sheet]' : '[data-battle-detail-sheet]'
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
      const actionEl = rawTarget.closest<HTMLElement>('[data-battle-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.battleAction;

      if (action === 'close-detail-backdrop') {
        if (rawTarget === actionEl) closeDetailSheet();
        return;
      }

      if (action === 'close-error-backdrop') {
        if (rawTarget === actionEl) closeErrorSheet();
        return;
      }

      if (action === 'open-detail') {
        e.stopPropagation();
        const cardId = (actionEl.dataset.cardId || null) as BattleCardId | null;
        if (cardId && BATTLE_CARD_BY_ID[cardId]) {
          audio.playTap();
          const fk = actionEl.dataset.focusKey;
          detailReturnFocusSelector = fk
            ? `[data-focus-key="${fk}"]`
            : `[data-battle-action="open-detail"][data-card-id="${cardId}"]`;
          ui.detailCardId = cardId;
          render();
          focusSelector('[data-battle-detail-sheet] [data-battle-action="close-detail"]');
        }
        return;
      }

      if (action === 'close-detail') {
        audio.playTap();
        closeDetailSheet();
        return;
      }

      if (action === 'open-error-report') {
        audio.playTap();
        errorReturnFocusSelector =
          '[data-battle-detail-sheet] [data-battle-action="open-error-report"]';
        ui.errorReportCardId = (actionEl.dataset.cardId || ui.detailCardId) as BattleCardId | null;
        ui.errorNote = '';
        ui.errorCopyState = 'idle';
        render();
        focusSelector('[data-battle-error-sheet] [data-battle-action="close-error-report"]');
        return;
      }

      if (action === 'close-error-report') {
        audio.playTap();
        closeErrorSheet();
        return;
      }

      if (action === 'copy-error-report') {
        const card = ui.errorReportCardId ? BATTLE_CARD_BY_ID[ui.errorReportCardId] : null;
        if (!card) return;
        const payload = buildQuoteErrorReport({
          quote: card,
          packVersion: BATTLE_PACK_VERSION,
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
          const pre = appRoot.querySelector('[data-battle-error-sheet] .battle-pre-json');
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

      if (action === 'set-speed') {
        const sp = actionEl.dataset.battleSpeed === '2' ? 2 : 1;
        ui.speed = sp;
        audio.playTap();
        render();
        return;
      }

      if (action === 'pick-prep-slot') {
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 3) return;
        if (ui.selectedPrepSlot === null) {
          ui.selectedPrepSlot = idx;
          audio.playTap();
        } else if (ui.selectedPrepSlot === idx) {
          ui.selectedPrepSlot = null;
          audio.playTap();
        } else {
          game = swapFormationSlots(game, ui.selectedPrepSlot, idx);
          ui.selectedPrepSlot = null;
          audio.playSwap();
        }
        render();
        return;
      }

      if (action === 'start-battle') {
        audio.playTap();
        ui.selectedPrepSlot = null;
        game = startBattle(game);
        ui.playback = initPlaybackSnapshot(game.night === 1 ? 'boss_cold' : 'boss_sleep');
        render();
        scheduleNextPlaybackStep();
        return;
      }

      if (action === 'fast-forward') {
        finishPlaybackNow();
        return;
      }

      if (action === 'retry-prep') {
        audio.playTap();
        game = retryCurrentNightPrep(game);
        ui.selectedPrepSlot = null;
        render();
        return;
      }

      if (action === 'go-reward') {
        audio.playTap();
        game = proceedToPostNight1Reward(game);
        ui.rewardMode = null;
        ui.rewardPoolId = null;
        ui.rewardSlotIdx = null;
        ui.rewardUpgradeId = null;
        render();
        return;
      }

      if (action === 'rollback-reward') {
        audio.playSwap();
        game = returnToPostNight1RewardWithRollback(game);
        ui.rewardMode = null;
        ui.rewardPoolId = null;
        ui.rewardSlotIdx = null;
        ui.rewardUpgradeId = null;
        ui.selectedPrepSlot = null;
        render();
        return;
      }

      if (action === 'reward-mode') {
        audio.playTap();
        const mode = actionEl.dataset.rewardMode === 'upgrade' ? 'upgrade' : 'swap';
        ui.rewardMode = mode;
        if (mode === 'upgrade') {
          ui.rewardPoolId = null;
          ui.rewardSlotIdx = null;
        } else {
          ui.rewardUpgradeId = null;
        }
        render();
        return;
      }

      if (action === 'pick-reward-pool') {
        const poolId = (actionEl.dataset.battlePool || null) as BattleCardId | null;
        if (!poolId || !BATTLE_CARD_BY_ID[poolId]) return;
        audio.playTap();
        ui.rewardMode = 'swap';
        ui.rewardUpgradeId = null;
        ui.rewardPoolId = ui.rewardPoolId === poolId ? null : poolId;
        render();
        return;
      }

      if (action === 'pick-reward-active') {
        const slotIdx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        const cardId = (actionEl.dataset.battleCardId || null) as BattleCardId | null;
        if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx > 3 || !cardId) return;
        audio.playTap();
        if (ui.rewardMode === 'upgrade') {
          ui.rewardUpgradeId = ui.rewardUpgradeId === cardId ? null : cardId;
        } else {
          ui.rewardMode = 'swap';
          ui.rewardSlotIdx = ui.rewardSlotIdx === slotIdx ? null : slotIdx;
        }
        render();
        return;
      }

      if (action === 'confirm-reward') {
        if (
          ui.rewardMode === 'swap' &&
          ui.rewardPoolId !== null &&
          ui.rewardSlotIdx !== null
        ) {
          game = applyRewardSwap(game, ui.rewardPoolId, ui.rewardSlotIdx);
        } else if (ui.rewardMode === 'upgrade' && ui.rewardUpgradeId !== null) {
          game = applyRewardUpgrade(game, ui.rewardUpgradeId);
        } else {
          return;
        }
        audio.playSwap();
        ui.rewardMode = null;
        ui.rewardPoolId = null;
        ui.rewardSlotIdx = null;
        ui.rewardUpgradeId = null;
        ui.selectedPrepSlot = null;
        render();
        return;
      }

      if (action === 'restart-run') {
        clearPlaybackTimer();
        audio.playTap();
        game = createInitialRunState();
        ui.selectedPrepSlot = null;
        ui.rewardMode = null;
        ui.rewardPoolId = null;
        ui.rewardSlotIdx = null;
        ui.rewardUpgradeId = null;
        ui.playback = null;
        render();
      }
    },
    { signal }
  );

  render();

  return () => {
    clearPlaybackTimer();
    audio.dispose();
    controller.abort();
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
