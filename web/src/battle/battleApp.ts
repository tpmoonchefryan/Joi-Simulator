import './battleStyles.css';
import { escapeHtml } from '../assets/assetRegistry.ts';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance.ts';
import { BattleAudioSynth } from './battleAudio.ts';
import {
  ARCHETYPE_META,
  BASE_4_CARDS,
  BATTLE_CARD_BY_ID,
  BATTLE_DISCLAIMER_NOTE,
  BATTLE_GOODNIGHT_DANMAKU,
  BATTLE_PACK_VERSION,
  BOSSES,
  DEVICES,
  MOOD_LABEL,
  STARTER_PACKS,
  UPGRADE_DELTA,
} from './battleData.ts';
import { getDefeatCausalDiagnosis } from './battleEngine.ts';
import {
  applyDraftReward,
  chooseStarterPack,
  completeNightBattle,
  createNewRun,
  enterPostNightDraft,
  restartNewSeed,
  restartSameSeed,
  retryNightPrep,
  rollbackToPreviousDraft,
  startNightBattle,
  swapRunSlots,
  type BattleRunState,
} from './battleRun.ts';
import type {
  Archetype,
  BattleCardId,
  BattleDanmaku,
  BattleEvent,
  BossId,
  DeviceId,
  RoomMood,
  StarterPackId,
} from './battleTypes.ts';

interface PlaybackSnapshot {
  cursor: number;
  round: 1 | 2;
  activeSlot: 1 | 2 | 3 | 4 | 5 | 6 | null;
  doneSlots: Set<number>;
  echoTargetSlot: number | null;
  bossHp: number;
  bossState: 'idle' | 'telegraphed' | 'hit' | 'defeated';
  mood: RoomMood;
  combo: number;
  shields: number;
  barrageHits: number;
  echoCount: number;
  carryDmg: number;
  battleGrowth: Record<string, number>;
  finisherShake: boolean;
  yawnRipple: boolean;
  barrageFlash: boolean;
  armorShatterFlash: boolean;
  yawnWarningText: string | null;
  fxPills: Array<{ kind: string; fx: string; text: string }>;
  danmaku: Array<{ id: string; round: 1 | 2; text: string }>;
}

interface BattleUiState {
  selectedStarterPackId: StarterPackId | null;
  inspectedPrepSlot: number;
  draftStep: 'card' | 'device';
  draftMode: 'swap' | 'upgrade' | null;
  draftOfferCardId: BattleCardId | null;
  draftReplaceSlotIdx: number | null;
  draftUpgradeCardId: BattleCardId | null;
  draftKbdOfferId: BattleCardId | null;
  draftDeviceId: DeviceId | null;
  inspectedDraftCardId: BattleCardId | null;
  inspectedDraftLabel: string | null;
  speed: 1 | 2;
  muted: boolean;
  showDeviceSheet: boolean;
  showSeedSheet: boolean;
  customSeedInput: string;
  detailCardId: BattleCardId | null;
  errorReportCardId: BattleCardId | null;
  errorNote: string;
  errorCopyState: 'idle' | 'copied' | 'failed';
  playback: PlaybackSnapshot | null;
}

interface ActiveDragState {
  pointerId: number;
  kind: 'prep-slot' | 'draft-offer' | 'draft-staged';
  sourceSlotIdx: number | null;
  offerCardId: BattleCardId | null;
  el: HTMLElement;
  startX: number;
  startY: number;
  moved: boolean;
  targetRects: Array<{ slotIdx: number; el: HTMLElement; rect: DOMRect }>;
  hoveredSlotIdx: number | null;
}

function renderBossSvg(
  bossId: BossId,
  state: string,
  armorBroken: boolean
): string {
  if (bossId === 'boss_1') {
    const crackOpacity = state === 'hit' || state === 'defeated' ? '1' : '0.28';
    const frostHalo = state === 'telegraphed' ? '0.95' : '0.45';
    return `
      <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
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
  if (bossId === 'boss_2') {
    const ringOpacity = state === 'telegraphed' ? '0.98' : '0.35';
    const shatterOpacity = state === 'hit' || state === 'defeated' ? '0.95' : '0.2';
    return `
      <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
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
  const shieldOpacity = armorBroken ? '0.18' : '0.92';
  const crackOpacity = armorBroken || state === 'hit' || state === 'defeated' ? '0.96' : '0.25';
  return `
    <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
      <defs>
        <linearGradient id="golemGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3c1a36"/>
          <stop offset="100%" stop-color="#1b1124"/>
        </linearGradient>
      </defs>
      <polygon points="32,8 53,20 49,49 32,57 15,49 11,20" fill="url(#golemGrad)" stroke="#f472b6" stroke-width="2.3"/>
      <path d="M18 22h28l-3 24-11 6-11-6z" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="${armorBroken ? '3 4' : 'none'}" opacity="${shieldOpacity}"/>
      <rect x="22" y="25" width="7" height="5" rx="1.5" fill="#fda4af"/>
      <rect x="35" y="25" width="7" height="5" rx="1.5" fill="#fda4af"/>
      <path d="M23 39h18M27 44h10" stroke="#fbcfe8" stroke-width="2" stroke-linecap="round"/>
      <path d="M20 18l10 13-5 11 9 7" fill="none" stroke="#fef08a" stroke-width="1.8" opacity="${crackOpacity}"/>
    </svg>
  `;
}

function getEventDelayMs(ev: BattleEvent, speed: 1 | 2): number {
  const factor = speed === 2 ? 0.45 : 1;
  switch (ev.type) {
    case 'round_start':
      return Math.round(200 * factor);
    case 'slot_start':
      return Math.round(240 * factor);
    case 'boss1_suppress':
      return Math.round(220 * factor);
    case 'main_attack':
      return Math.round((ev.highlight ? 440 : 320) * factor);
    case 'armor_shatter':
      return Math.round(380 * factor);
    case 'danmaku_burst':
      return Math.round(260 * factor);
    case 'barrage_hit':
      return Math.round(300 * factor);
    case 'mood_shift':
    case 'shield_change':
      return Math.round(140 * factor);
    case 'guard_pierce':
    case 'guard_burst':
      return Math.round(320 * factor);
    case 'echo_retrigger':
      return Math.round(380 * factor);
    case 'echo_growth':
    case 'echo_finisher':
    case 'echo_boost_armed':
      return Math.round(220 * factor);
    case 'boss_warning':
      return Math.round(450 * factor);
    case 'boss_shield_block':
    case 'boss_disruption_hit':
      return Math.round(380 * factor);
    case 'round_carry':
    case 'battle_end':
      return Math.round(320 * factor);
  }
}

export function mountBattleApp(appRoot: HTMLElement): () => void {
  appRoot.className = 'battle-root-mode';
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new BattleAudioSynth();

  let game: BattleRunState = createNewRun();
  let playbackTimerId: number | null = null;
  let detailReturnFocusSelector: string | null = null;
  let errorReturnFocusSelector: string | null = null;
  let auxReturnFocusSelector: string | null = null;

  let activeDrag: ActiveDragState | null = null;
  let suppressClickTarget: HTMLElement | null = null;
  let suppressClickTimer: number | null = null;

  const armSuppressClickOn = (el: HTMLElement) => {
    suppressClickTarget = el;
    if (suppressClickTimer !== null) {
      window.clearTimeout(suppressClickTimer);
    }
    suppressClickTimer = window.setTimeout(() => {
      suppressClickTarget = null;
      suppressClickTimer = null;
    }, 0);
  };

  const liveRegionEl = document.createElement('div');
  liveRegionEl.className = 'battle-sr-only';
  liveRegionEl.setAttribute('aria-live', 'polite');
  liveRegionEl.setAttribute('aria-atomic', 'true');
  document.body.appendChild(liveRegionEl);

  let liveClearTimer: number | null = null;
  const announceLive = (text: string) => {
    if (suppressClickTimer !== null) {
      window.clearTimeout(suppressClickTimer);
      suppressClickTimer = null;
    }
    if (liveClearTimer !== null) {
      window.clearTimeout(liveClearTimer);
      liveClearTimer = null;
    }
    liveRegionEl.textContent = '';
    window.setTimeout(() => {
      liveRegionEl.textContent = text;
    }, 30);
    liveClearTimer = window.setTimeout(() => {
      liveRegionEl.textContent = '';
      liveClearTimer = null;
    }, 1500);
  };

  const ui: BattleUiState = {
    selectedStarterPackId: null,
    inspectedPrepSlot: 0,
    draftStep: 'card',
    draftMode: null,
    draftOfferCardId: null,
    draftReplaceSlotIdx: null,
    draftUpgradeCardId: null,
    draftKbdOfferId: null,
    draftDeviceId: null,
    inspectedDraftCardId: null,
    inspectedDraftLabel: null,
    speed: 1,
    muted: audio.isMuted(),
    showDeviceSheet: false,
    showSeedSheet: false,
    customSeedInput: '',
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
    shields: game.devices.includes('dev_04') ? 1 : 0,
    barrageHits: 0,
    echoCount: 0,
    carryDmg: 0,
    battleGrowth: {},
    finisherShake: false,
    yawnRipple: false,
    barrageFlash: false,
    armorShatterFlash: false,
    yawnWarningText: null,
    fxPills: [],
    danmaku: [],
  });

  const applyEventToPlayback = (pb: PlaybackSnapshot, ev: BattleEvent) => {
    pb.bossState = 'idle';
    pb.finisherShake = false;
    pb.yawnRipple = false;
    pb.barrageFlash = false;
    pb.armorShatterFlash = false;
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
        audio.playSlotActivate();
        pb.round = ev.round;
        pb.activeSlot = ev.slot;
        pb.yawnWarningText = null;
        pb.fxPills = ev.penaltyApplied
          ? [{ kind: 'is-yawn', fx: 'penalty-applied', text: '📑 受催稿影响 -25% 基础伤' }]
          : [];
        pb.danmaku = [];
        break;
      case 'boss1_suppress':
        pb.fxPills.push({ kind: 'is-dmg', fx: 'boss1-suppress', text: '❄️ 开场冷气压：主伤×0.7' });
        break;
      case 'main_attack':
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        if (ev.highlight) {
          audio.playFinisherDouble();
          pb.finisherShake = true;
          pb.fxPills.push({ kind: 'is-gold', fx: 'finisher-double', text: `⚡ 高光×2(穿甲) -${ev.dmg}` });
        } else {
          audio.playHit(false);
          pb.fxPills.push({ kind: 'is-dmg', fx: 'float-dmg', text: `💥 -${ev.dmg}` });
        }
        break;
      case 'armor_shatter':
        audio.playArmorShatter();
        pb.armorShatterFlash = true;
        pb.fxPills.push({ kind: 'is-armor', fx: 'armor-shatter', text: '🛡️ 魔像护甲碎裂！常规主攻恢复全额伤害' });
        break;
      case 'danmaku_burst':
        pb.danmaku = ev.danmaku.map((d: BattleDanmaku) => ({
          id: d.danmakuSourceId,
          round: ev.round,
          text: d.text,
        }));
        break;
      case 'barrage_hit':
        audio.playBarrageVolley();
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.barrageHits = ev.barrageHitsTotal;
        pb.mood = ev.moodAfter;
        pb.barrageFlash = true;
        pb.fxPills.push({
          kind: 'is-dmg',
          fx: 'barrage-darts',
          text: `${ev.fromDevice02 ? '🎛️ 混响' : '💬'} 弹幕×${ev.hitsCount} -${ev.totalDmg}（累计${ev.barrageHitsTotal}）`,
        });
        break;
      case 'mood_shift':
        pb.mood = ev.mood;
        pb.combo = ev.combo;
        pb.carryDmg = ev.carryDmg;
        if (ev.carryDmg > 0 || ev.carryCombo > 0) {
          pb.fxPills.push({
            kind: 'is-setup',
            fx: 'amp-charge',
            text: `⚡ 蓄力池 +${ev.carryDmg}伤 / +${ev.carryCombo.toFixed(2).replace(/0$/, '')}×`,
          });
        }
        break;
      case 'shield_change':
        if (ev.shieldsAfter > pb.shields) {
          audio.playShieldGain();
        }
        pb.shields = ev.shieldsAfter;
        break;
      case 'guard_pierce':
        audio.playHit(false);
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.fxPills.push({ kind: 'is-shield', fx: 'guard-pierce', text: `💧 护盾穿甲 -${ev.dmg}` });
        break;
      case 'guard_burst':
        audio.playHit(true);
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.mood = ev.moodAfter;
        pb.shields = ev.shieldsAfter;
        pb.fxPills.push({
          kind: 'is-shield',
          fx: 'guard-burst',
          text: `💥 耗${ev.consumedStacks}盾爆裂 -${ev.burstDmg}${ev.deviceDmg > 0 ? `+设备${ev.deviceDmg}` : ''}`,
        });
        break;
      case 'echo_retrigger':
        audio.playEchoRetrigger();
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.echoTargetSlot = ev.targetSlot;
        pb.echoCount = ev.echoCountTotal;
        pb.danmaku = [];
        pb.fxPills = [
          { kind: 'is-echo', fx: 'echo-loop', text: `↺ 复发 S${ev.targetSlot}（共${ev.echoCountTotal}次）` },
          { kind: 'is-echo', fx: 'echo-bubble', text: '🔁 回响复发！' },
          { kind: 'is-dmg', fx: 'float-dmg', text: `💥 -${ev.dmg}` },
        ];
        break;
      case 'echo_growth':
        pb.battleGrowth[ev.targetCardId] = ev.totalCardGrowth;
        pb.fxPills.push({
          kind: 'is-echo',
          fx: 'echo-growth',
          text: `📈 ${BATTLE_CARD_BY_ID[ev.targetCardId].shortName} 本战基础 +${ev.delta}`,
        });
        break;
      case 'echo_finisher':
        audio.playFinisherDouble();
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : 'hit';
        pb.fxPills.push({
          kind: 'is-echo',
          fx: 'echo-finisher',
          text: `🎬 复读终结 ${ev.echoCount}×22 = -${ev.dmg}`,
        });
        break;
      case 'echo_boost_armed':
        audio.playTap();
        pb.fxPills.push({ kind: 'is-echo', fx: 'echo-boost', text: '🔁 下槽复发 ×1.6/+6 蓄能中' });
        break;
      case 'boss_warning':
        audio.playBossWarning();
        pb.bossState = 'telegraphed';
        pb.yawnWarningText = ev.text;
        pb.danmaku = [];
        pb.fxPills = [{ kind: 'is-yawn', fx: 'yawn-warning', text: ev.text }];
        break;
      case 'boss_shield_block':
        audio.playGuardReflect();
        pb.yawnWarningText = null;
        pb.shields = ev.shieldsAfter;
        pb.combo = ev.comboAfter;
        pb.bossHp = ev.bossHpAfter;
        pb.bossState = ev.bossHpAfter === 0 ? 'defeated' : ev.reflectDmg > 0 ? 'hit' : 'idle';
        pb.fxPills = [
          {
            kind: 'is-shield',
            fx: 'shield-counter',
            text: `🛡️ 盾挡干扰！${ev.reflectDmg > 0 ? `反震 -${ev.reflectDmg}，` : ''}倍率→×${ev.comboAfter.toFixed(1)}`,
          },
        ];
        break;
      case 'boss_disruption_hit':
        audio.playBossDisruptionHit();
        pb.yawnWarningText = null;
        pb.yawnRipple = true;
        pb.mood = ev.moodAfter;
        pb.combo = ev.comboAfter;
        pb.fxPills = [{ kind: 'is-yawn', fx: 'yawn-hit', text: ev.text }];
        break;
      case 'round_carry':
        pb.carryDmg = ev.carryDmg;
        break;
      case 'battle_end':
        if (ev.win) audio.playVictory();
        else audio.playDefeat();
        pb.activeSlot = null;
        pb.bossState = ev.win ? 'defeated' : 'idle';
        break;
    }

    if (
      ev.type === 'main_attack' ||
      ev.type === 'barrage_hit' ||
      ev.type === 'guard_pierce' ||
      ev.type === 'guard_burst' ||
      ev.type === 'echo_retrigger' ||
      ev.type === 'echo_finisher'
    ) {
      pb.doneSlots.add(ev.slot);
    }
  };

  const finishPlaybackNow = () => {
    clearPlaybackTimer();
    ui.playback = null;
    game = completeNightBattle(game);
    if (game.lastResult?.win) {
      audio.playVictory();
    } else if (game.lastResult) {
      audio.playDefeat();
    }
    render();
  };

  const scheduleNextPlaybackStep = () => {
    clearPlaybackTimer();
    if (
      (game.phase !== 'battle_night1' &&
        game.phase !== 'battle_night2' &&
        game.phase !== 'battle_night3') ||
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
      case 'start_draft':
        return '开局 · 启程包 3 选 1';
      case 'prep_night1':
        return '第1/3夜 · 备播';
      case 'battle_night1':
        return '第1/3夜 · 连携中';
      case 'night1_defeat':
        return '第1/3夜 · 未破';
      case 'night1_victory':
        return '第1/3夜 · 突破';
      case 'post_night1_draft':
        return '补给#1（2步）';
      case 'prep_night2':
        return '第2/3夜 · 备播';
      case 'battle_night2':
        return '第2/3夜 · 连携中';
      case 'night2_defeat':
        return '第2/3夜 · 未破';
      case 'night2_victory':
        return '第2/3夜 · 突破';
      case 'post_night2_draft':
        return '补给#2（2步）';
      case 'prep_night3':
        return '第3/3夜 · 终局备播';
      case 'battle_night3':
        return '第3/3夜 · 决战中';
      case 'night3_defeat':
        return '第3/3夜 · 未破';
      case 'run_victory':
        return '三夜收官 · 神回';
    }
  };

  const renderHud = (): string => {
    const inBattle =
      game.phase === 'battle_night1' ||
      game.phase === 'battle_night2' ||
      game.phase === 'battle_night3';
    const devIcons = game.devices.map((id) => DEVICES[id].glyph).join('');

    return `
      <header class="battle-hud">
        <div class="battle-hud-left">
          <span class="battle-night-pill" data-battle-phase="${escapeHtml(game.phase)}">${escapeHtml(getHeaderLabel())}</span>
          <span class="battle-avatar-pill" data-asset-slot="avatarSlot" data-avatar-state="${inBattle ? 'hyped' : 'idle'}">🎙️轴芯</span>
        </div>
        <div class="battle-hud-right">
          ${
            inBattle
              ? `
                <button type="button" class="battle-btn-hud ${ui.speed === 1 ? 'is-active' : ''}" data-battle-action="set-speed" data-battle-speed="1">1×</button>
                <button type="button" class="battle-btn-hud ${ui.speed === 2 ? 'is-active' : ''}" data-battle-action="set-speed" data-battle-speed="2">2×</button>
              `
              : `
                <button
                  type="button"
                  class="battle-btn-hud"
                  data-battle-action="open-devices"
                  data-focus-key="hud-devices"
                  data-asset-slot="deviceIconSlot"
                  aria-label="查看直播设备"
                >${devIcons || '🎚️'}${game.devices.length}/2</button>
                <button
                  type="button"
                  class="battle-btn-hud"
                  data-battle-action="open-seed"
                  data-focus-key="hud-seed"
                  aria-label="Seed 与重开"
                >🌱</button>
              `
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
    const bossId: BossId =
      game.night === 1 ? 'boss_1' : game.night === 2 ? 'boss_2' : 'boss_3';
    const boss = BOSSES[bossId];
    const pb = ui.playback;

    const isOutcome =
      game.phase === 'night1_victory' ||
      game.phase === 'night1_defeat' ||
      game.phase === 'night2_victory' ||
      game.phase === 'night2_defeat' ||
      game.phase === 'night3_defeat' ||
      game.phase === 'run_victory';
    const outcomeRes = isOutcome ? game.lastResult : null;

    const hp = pb ? pb.bossHp : outcomeRes ? outcomeRes.remainingHp : boss.maxHp;
    const pct = Math.max(0, Math.min(100, (hp / boss.maxHp) * 100));
    const bossState = pb
      ? pb.bossState
      : outcomeRes
        ? outcomeRes.win
          ? 'defeated'
          : 'idle'
        : 'idle';
    const mood: RoomMood = pb
      ? pb.mood
      : outcomeRes
        ? outcomeRes.finalState.mood
        : 'quiet';
    const combo = pb
      ? pb.combo
      : outcomeRes
        ? outcomeRes.finalState.combo
        : 1.0;
    const shields = pb
      ? pb.shields
      : outcomeRes
        ? outcomeRes.finalState.shieldStacks
        : game.devices.includes('dev_04')
          ? 1
          : 0;
    const armorBroken =
      boss.armorThreshold !== null ? hp <= boss.armorThreshold : false;
    const moodClass = mood === 'hyped' ? 'is-hyped' : mood === 'warm' ? 'is-warm' : '';

    const archCounts: Record<Archetype, number> = { barrage: 0, echo: 0, amp: 0, guard: 0 };
    for (const cid of game.formation) archCounts[BATTLE_CARD_BY_ID[cid].archetype] += 1;

    return `
      <section
        class="battle-boss-panel ${bossId === 'boss_2' ? 'is-boss-sleep' : bossId === 'boss_3' ? 'is-boss-golem' : ''}"
        data-asset-slot="bossBannerSlot"
        data-boss-id="${escapeHtml(bossId)}"
      >
        <div class="battle-boss-top">
          <div
            class="battle-boss-svg-wrap"
            data-battle-boss-svg="${escapeHtml(bossId)}"
            data-boss-state="${escapeHtml(bossState)}"
          >
            ${renderBossSvg(bossId, bossState, armorBroken)}
          </div>
          <div class="battle-boss-info">
            <div class="battle-boss-title-row">
              <strong class="battle-boss-name">
                《${escapeHtml(boss.name)}》
                ${
                  boss.armorThreshold !== null
                    ? `<span class="battle-armor-tag ${armorBroken ? 'is-broken' : 'is-active'}" data-battle-armor="${armorBroken ? 'broken' : 'active'}">${armorBroken ? '护甲已碎' : '护甲 >520'}</span>`
                    : ''
                }
              </strong>
              <span class="battle-hp-text" data-battle-boss-hp="${hp}">${hp} / ${boss.maxHp}</span>
            </div>
            <div class="battle-hp-track" role="progressbar" aria-valuenow="${hp}" aria-valuemin="0" aria-valuemax="${boss.maxHp}">
              <div class="battle-hp-fill" style="width:${pct}%"></div>
              ${boss.armorThreshold !== null ? '<span class="battle-armor-marker" aria-hidden="true"></span>' : ''}
            </div>
          </div>
        </div>
        <div class="battle-boss-rule"><strong>${escapeHtml(boss.passiveTitle)}：</strong>${escapeHtml(boss.passiveRule)}</div>
        <div class="battle-status-strip">
          <span class="battle-stat-chip ${moodClass}" data-battle-mood="${escapeHtml(mood)}">气氛:${escapeHtml(MOOD_LABEL[mood])}</span>
          <span class="battle-stat-chip" data-battle-combo="${combo.toFixed(1)}">×${combo.toFixed(1)}</span>
          <span class="battle-stat-chip ${shields > 0 ? 'is-shield-ready' : ''}" data-battle-shields="${shields}">💧盾:${shields}</span>
          ${
            pb && pb.barrageHits > 0
              ? `<span class="battle-stat-chip" data-battle-barrage-count="${pb.barrageHits}">💬弹:${pb.barrageHits}</span>`
              : `<span class="battle-stat-chip">💬${archCounts.barrage} 🔁${archCounts.echo} ⚡${archCounts.amp} 💧${archCounts.guard}</span>`
          }
        </div>
      </section>
    `;
  };

  const renderSlot6Card = (
    cardId: BattleCardId,
    slotIndex: number,
    mode: 'prep' | 'battle' | 'draft'
  ): string => {
    const card = BATTLE_CARD_BY_ID[cardId];
    const meta = ARCHETYPE_META[card.archetype];
    const upgCount = game.upgrades[cardId] || 0;
    const pb = ui.playback;
    const growthBonus = mode === 'battle' && pb ? pb.battleGrowth[cardId] || 0 : 0;
    const effectiveDmg = card.baseDmg + upgCount * UPGRADE_DELTA + growthBonus;
    const slotNum = slotIndex + 1;

    let slotStateAttr = '';
    let stateGlyph = `#${slotNum}`;
    let extraClass = '';
    let ariaPressed = 'false';

    if (mode === 'prep') {
      if (ui.inspectedPrepSlot === slotIndex) {
        extraClass += ' is-inspected';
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
    } else if (mode === 'draft') {
      const isSwapTarget = ui.draftMode === 'swap' && ui.draftReplaceSlotIdx === slotIndex;
      const isUpgradeTarget = ui.draftMode === 'upgrade' && ui.draftUpgradeCardId === cardId;
      const isInspectedDraft = ui.inspectedDraftCardId === cardId && ui.inspectedDraftLabel === `现役 #${slotNum}`;
      if (isSwapTarget) {
        stateGlyph = `⇄#${slotNum}`;
      }
      if (isSwapTarget || isUpgradeTarget) {
        extraClass += ' is-selected';
        ariaPressed = 'true';
      } else if (isInspectedDraft) {
        extraClass += ' is-inspected';
      }
    }

    const actionName =
      mode === 'prep'
        ? 'pick-prep-slot'
        : mode === 'draft'
          ? 'pick-draft-active'
          : 'noop-slot';

    if (mode === 'draft') {
      const isStagedDrag = ui.draftMode === 'swap' && ui.draftOfferCardId !== null && ui.draftReplaceSlotIdx === slotIndex;
      return `
        <div
          class="battle-slot6-draft-wrap ${extraClass} ${isStagedDrag ? 'is-draggable' : ''}"
          data-asset-slot="cardFrameVariant"
          data-route="${escapeHtml(card.archetype)}"
          data-draft-drop-slot="${slotIndex}"
        >
          <button
            type="button"
            class="battle-slot6-btn is-draft-main"
            data-route="${escapeHtml(card.archetype)}"
            data-battle-action="${actionName}"
            data-battle-slot-index="${slotIndex}"
            data-battle-card-id="${escapeHtml(card.id)}"
            data-battle-draft-slot="${slotIndex}"
            data-battle-upgrade-card="${escapeHtml(card.id)}"
            aria-pressed="${ariaPressed}"
          >
            <div class="battle-slot6-top">
              <span class="battle-slot-idx">${escapeHtml(stateGlyph)}</span>
              <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.glyph + meta.shortLabel)}</span>
              <span class="battle-dmg-badge ${growthBonus > 0 ? 'is-grown' : ''}" data-battle-card-dmg="${effectiveDmg}">${effectiveDmg}${upgCount > 0 ? `(+${upgCount * UPGRADE_DELTA})` : ''}</span>
            </div>
            <div class="battle-card-name">${escapeHtml(card.shortName)}</div>
          </button>
          <button
            type="button"
            class="battle-slot6-info-btn"
            data-battle-action="open-detail"
            data-card-id="${escapeHtml(card.id)}"
            data-focus-key="draft-active-info-${slotIndex}"
            aria-label="查看现役 #${slotNum} ${escapeHtml(card.shortName)} 详情"
          ><span class="battle-info-circle">ⓘ</span></button>
        </div>
      `;
    }

    return `
      <button
        type="button"
        class="battle-slot6-btn ${mode === 'prep' ? 'is-draggable' : ''} ${extraClass}"
        data-asset-slot="cardFrameVariant"
        data-route="${escapeHtml(card.archetype)}"
        data-battle-action="${actionName}"
        data-battle-slot-index="${slotIndex}"
        data-battle-card-id="${escapeHtml(card.id)}"
        ${slotStateAttr}
        aria-pressed="${ariaPressed}"
        ${mode === 'prep' ? `aria-label="第 ${slotNum} 号位 ${escapeHtml(card.shortName)}，拖动或方向键换位，点击查看效果"` : ''}
        ${mode === 'battle' ? 'disabled' : ''}
      >
        <div class="battle-slot6-top">
          ${mode === 'prep' ? '<span class="battle-drag-grip" aria-hidden="true">⋮⋮</span>' : ''}
          <span class="battle-slot-idx">${escapeHtml(stateGlyph)}</span>
          <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.glyph + meta.shortLabel)}</span>
          <span class="battle-dmg-badge ${growthBonus > 0 ? 'is-grown' : ''}" data-battle-card-dmg="${effectiveDmg}">${effectiveDmg}${upgCount > 0 ? `(+${upgCount * UPGRADE_DELTA})` : ''}</span>
        </div>
        <div class="battle-card-name">${escapeHtml(card.shortName)}</div>
      </button>
    `;
  };

  const renderStartDraftScreen = (): string => {
    const baseChips = BASE_4_CARDS.map((id) => {
      const c = BATTLE_CARD_BY_ID[id];
      const m = ARCHETYPE_META[c.archetype];
      return `<span class="battle-mini-chip">${escapeHtml(m.glyph)} ${escapeHtml(c.shortName)}</span>`;
    }).join('');

    const packsHtml = game.packOffers
      .map((pid) => {
        const pack = STARTER_PACKS[pid];
        const meta = ARCHETYPE_META[pack.archetype];
        const isSel = ui.selectedStarterPackId === pid;
        const addNames = pack.addCards.map((cid) => BATTLE_CARD_BY_ID[cid].shortName).join(' ＋ ');
        return `
          <button
            type="button"
            class="battle-starter-card ${isSel ? 'is-selected' : ''}"
            data-asset-slot="cardFrameVariant"
            data-route="${escapeHtml(pack.archetype)}"
            data-battle-action="pick-starter"
            data-battle-starter="${escapeHtml(pid)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            <div class="battle-starter-head">
              <strong class="battle-starter-name">${escapeHtml(pack.name)}</strong>
              <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(pack.archetype)}">${escapeHtml(meta.label)}</span>
            </div>
            <div class="battle-starter-adds">+ ${escapeHtml(addNames)}</div>
            <div class="battle-starter-desc">${escapeHtml(pack.mechanicHint)}</div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="battle-main" data-battle-start-draft="true">
        <div class="battle-guide-line">
          Seed #${game.seed} · 每局固定携带 4 张底卡，再从下列 3 套流派启程包选 1 套（未预选）：
        </div>
        <div class="battle-base4-strip">${baseChips}</div>
        <div class="battle-starter-list">${packsHtml}</div>
      </div>
      <div class="battle-cta-row">
        <button
          type="button"
          class="battle-btn-primary"
          data-battle-action="confirm-starter"
          ${ui.selectedStarterPackId ? '' : 'disabled'}
        >🎙️ 选定启程包进入第 1 夜备播</button>
      </div>
    `;
  };

  const renderPrepScreen = (): string => {
    const bossId: BossId =
      game.night === 1 ? 'boss_1' : game.night === 2 ? 'boss_2' : 'boss_3';
    const boss = BOSSES[bossId];
    const inspectedCardId = game.formation[ui.inspectedPrepSlot] || game.formation[0];
    const inspectedCard = BATTLE_CARD_BY_ID[inspectedCardId];
    const inspectedMeta = ARCHETYPE_META[inspectedCard.archetype];
    const upgCount = game.upgrades[inspectedCardId] || 0;

    const gridHtml = game.formation
      .map((id, idx) => renderSlot6Card(id, idx, 'prep'))
      .join('');

    const swapHint = `${boss.prepHint}（拖动卡片互换顺序 · 点击仅查看详情）`;

    return `
      ${renderBossPanel()}
      <div class="battle-main">
        <div class="battle-guide-line">${escapeHtml(swapHint)}</div>
        <div class="battle-grid-6">${gridHtml}</div>
        <div class="battle-inspector" data-battle-inspector="true">
          <div class="battle-inspector-top">
            <div>
              <strong class="battle-inspector-title">#${ui.inspectedPrepSlot + 1} ${escapeHtml(inspectedCard.shortName)}</strong>
              <span class="battle-inspector-sub">${escapeHtml(inspectedMeta.shortLabel)} · ${escapeHtml(inspectedCard.effectTitle)}${upgCount > 0 ? ` (+${upgCount * UPGRADE_DELTA})` : ''}</span>
            </div>
            <button
              type="button"
              class="battle-inspector-btn"
              data-battle-action="open-detail"
              data-card-id="${escapeHtml(inspectedCard.id)}"
              data-focus-key="prep-info-${escapeHtml(inspectedCard.id)}"
            >📖 详情/原话</button>
          </div>
          <div class="battle-inspector-detail">${escapeHtml(inspectedCard.effectDetail)}</div>
        </div>
      </div>
      <div class="battle-cta-row">
        <button type="button" class="battle-btn-primary" data-battle-action="start-battle">🎙️ 开播迎战（2 轮 6 槽自动连携）</button>
      </div>
    `;
  };

  const renderBattleScreen = (): string => {
    const boss = BOSSES[game.night === 1 ? 'boss_1' : game.night === 2 ? 'boss_2' : 'boss_3'];
    const pb = ui.playback;
    const roundText = pb ? `第 ${pb.round}/2 轮` : '准备中';
    const gridHtml = game.formation
      .map((id, idx) => renderSlot6Card(id, idx, 'battle'))
      .join('');

    const nodesHtml = [1, 2, 3, 4, 5, 6]
      .map((s) => {
        const cls =
          pb && pb.activeSlot === s
            ? 'is-active'
            : pb && pb.doneSlots.has(s)
              ? 'is-done'
              : '';
        const warnCls = boss.disruptionSlot === s ? 'is-warn' : '';
        const tag =
          boss.disruptionSlot === 3 && s === 3
            ? 'S3💤'
            : boss.disruptionSlot === 4 && s === 4
              ? 'S4📑'
              : `S${s}`;
        return `<span class="battle-node-step ${cls} ${warnCls}">${tag}</span>`;
      })
      .join('');

    const fxHtml = pb
      ? pb.fxPills
          .map(
            (p) =>
              `<span class="battle-fx-pill ${escapeHtml(p.kind)}" data-battle-fx="${escapeHtml(p.fx)}">${escapeHtml(p.text)}</span>`
          )
          .join('')
      : '';

    const danmakuHtml =
      pb && pb.danmaku.length > 0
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
        <div class="battle-node-bar">${nodesHtml}</div>
        <div class="battle-fx-stage ${yawnClass}">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#93c5fd;font-weight:700;">
            <span>自动连携回放中 · ${escapeHtml(roundText)}</span>
            <span>点击「⏩ 快进」直达结算</span>
          </div>
          <div class="battle-fx-badges">${fxHtml}</div>
          ${danmakuHtml}
        </div>
        <div class="battle-grid-6">${gridHtml}</div>
      </div>
      <div class="battle-cta-row">
        <button type="button" class="battle-btn-secondary" data-battle-action="fast-forward">⏩ 快进本场直达结算</button>
      </div>
    `;
  };

  const renderDraftScreen = (): string => {
    const offers = game.draftOffers;
    if (!offers) return '';
    const nextNight = game.night + 1;

    if (ui.draftStep === 'card') {
      const offersHtml = offers.cardOffers
        .map((cid) => {
          const card = BATTLE_CARD_BY_ID[cid];
          const meta = ARCHETYPE_META[card.archetype];
          const isSel = ui.draftMode === 'swap' && ui.draftOfferCardId === cid && ui.draftReplaceSlotIdx !== null;
          const isKbdArmed = ui.draftKbdOfferId === cid;
          const isInsp = !isSel && !isKbdArmed && ui.inspectedDraftCardId === cid && ui.inspectedDraftLabel === '候选新卡';
          const targetSlotBadge = isSel && ui.draftReplaceSlotIdx !== null ? `→#${ui.draftReplaceSlotIdx + 1}` : isKbdArmed ? '待换' : '';
          return `
            <div class="battle-offer-card is-draggable ${isSel ? 'is-selected' : ''} ${isKbdArmed ? 'is-kbd-armed' : ''} ${isInsp ? 'is-inspected' : ''}" data-asset-slot="cardFrameVariant" data-route="${escapeHtml(card.archetype)}">
              <button
                type="button"
                class="battle-offer-btn"
                data-battle-action="pick-draft-offer"
                data-battle-offer-card="${escapeHtml(cid)}"
                aria-pressed="${isSel || isKbdArmed ? 'true' : 'false'}"
                aria-label="候选新卡 ${escapeHtml(card.shortName)}，拖动到下方槽位换卡，键盘按 Enter 设为待换入卡，点击查看效果"
              >
                <div class="battle-offer-top">
                  <span class="battle-tag-badge" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.glyph + meta.shortLabel)}</span>
                  <span class="battle-dmg-badge">${targetSlotBadge ? `${escapeHtml(targetSlotBadge)}` : `${card.baseDmg}`}</span>
                </div>
                <div class="battle-offer-name">${escapeHtml(card.shortName)}</div>
                <div class="battle-offer-hint">${escapeHtml(card.compactHint)}</div>
              </button>
              <button
                type="button"
                class="battle-info-btn"
                data-battle-action="open-detail"
                data-card-id="${escapeHtml(cid)}"
                data-focus-key="draft-offer-info-${escapeHtml(cid)}"
                aria-label="查看${escapeHtml(card.shortName)}详情"
              ><span class="battle-info-circle">ⓘ</span></button>
            </div>
          `;
        })
        .join('');

      const activeGridHtml = game.formation
        .map((id, idx) => renderSlot6Card(id, idx, 'draft'))
        .join('');

      const hasStagedSwap =
        ui.draftMode === 'swap' &&
        ui.draftOfferCardId !== null &&
        ui.draftReplaceSlotIdx !== null;
      const canNext =
        hasStagedSwap ||
        (ui.draftMode === 'upgrade' && ui.draftUpgradeCardId !== null);

      let guide = `拖上方候选新卡到下方槽位换卡，或选「现役卡 +${UPGRADE_DELTA}」；点击任意卡片仅查看效果：`;
      if (ui.draftKbdOfferId) {
        guide = `键盘换卡：已选「${BATTLE_CARD_BY_ID[ui.draftKbdOfferId].shortName}」，请 Tab 聚焦下方槽位按 Enter 确认（Esc 取消）。`;
      } else if (ui.draftMode === 'swap') {
        if (ui.draftOfferCardId && ui.draftReplaceSlotIdx !== null) {
          const oldCard = BATTLE_CARD_BY_ID[game.formation[ui.draftReplaceSlotIdx]];
          guide = `已拖入「${BATTLE_CARD_BY_ID[ui.draftOfferCardId].shortName}」替换 #${ui.draftReplaceSlotIdx + 1}「${oldCard.shortName}」（可重拖调整）。`;
        } else {
          guide = '按住拖动上方任意候选新卡到下方目标槽位完成替换；点击卡片仅查看详情。';
        }
      } else if (ui.draftMode === 'upgrade') {
        guide = ui.draftUpgradeCardId
          ? `将为「${BATTLE_CARD_BY_ID[ui.draftUpgradeCardId].shortName}」永久增加 +${UPGRADE_DELTA} 基础伤害！`
          : `请点选下方任意 1 张现役卡使其永久 +${UPGRADE_DELTA} 基础伤（点 ⓘ 仅看详情）。`;
      }

      const inspectedDraftId: BattleCardId =
        ui.inspectedDraftCardId && BATTLE_CARD_BY_ID[ui.inspectedDraftCardId]
          ? ui.inspectedDraftCardId
          : game.formation[0];
      const inspCard = BATTLE_CARD_BY_ID[inspectedDraftId];
      const inspMeta = ARCHETYPE_META[inspCard.archetype];
      const inspLabel = ui.inspectedDraftCardId
        ? ui.inspectedDraftLabel || '手卡预览'
        : '现役 #1';
      const inspUpg = game.upgrades[inspCard.id] || 0;

      return `
        <div class="battle-main" data-battle-draft-screen="card">
          <div class="battle-guide-line">${escapeHtml(guide)}</div>
          <div class="battle-reward-tabs">
            <button
              type="button"
              class="battle-tab-btn ${ui.draftMode === 'swap' ? 'is-selected' : ''}"
              data-battle-action="draft-mode"
              data-draft-mode="swap"
              aria-pressed="${ui.draftMode === 'swap' ? 'true' : 'false'}"
            >🔄 3 选 1 换卡</button>
            <button
              type="button"
              class="battle-tab-btn ${ui.draftMode === 'upgrade' ? 'is-selected' : ''}"
              data-battle-action="draft-mode"
              data-draft-mode="upgrade"
              aria-pressed="${ui.draftMode === 'upgrade' ? 'true' : 'false'}"
            >✨ 现役卡 +${UPGRADE_DELTA}（可叠）</button>
          </div>
          <div class="battle-offer-3">${offersHtml}</div>
          <div class="battle-grid-6">${activeGridHtml}</div>
          <div class="battle-inspector is-draft" data-battle-draft-inspector="true" data-inspected-card-id="${escapeHtml(inspCard.id)}">
            <div class="battle-inspector-top">
              <div>
                <span class="battle-inspector-title">${escapeHtml(inspLabel)} · ${escapeHtml(inspCard.shortName)}</span>
                <span class="battle-inspector-sub">${escapeHtml(inspMeta.shortLabel)} · ${escapeHtml(inspCard.effectTitle)}${inspUpg > 0 ? ` (+${inspUpg * UPGRADE_DELTA})` : ''}</span>
              </div>
              <button
                type="button"
                class="battle-inspector-btn"
                data-battle-action="open-detail"
                data-card-id="${escapeHtml(inspCard.id)}"
                data-focus-key="draft-inspector-detail"
              >📖 详情/原话</button>
            </div>
            <div class="battle-inspector-detail">${escapeHtml(inspCard.effectDetail)}</div>
          </div>
        </div>
        ${
          hasStagedSwap || ui.draftKbdOfferId
            ? `
              <div class="battle-cta-row is-dual">
                <button
                  type="button"
                  class="battle-btn-secondary"
                  data-battle-action="cancel-draft-swap"
                >✕ 取消替换</button>
                <button
                  type="button"
                  class="battle-btn-primary"
                  data-battle-action="draft-next-step"
                  ${canNext ? '' : 'disabled'}
                >下一步：选设备 →</button>
              </div>
            `
            : `
              <div class="battle-cta-row">
                <button
                  type="button"
                  class="battle-btn-primary"
                  data-battle-action="draft-next-step"
                  ${canNext ? '' : 'disabled'}
                >下一步：挑选直播设备 →</button>
              </div>
            `
        }
      `;
    }

    const devicesHtml = offers.deviceOffers
      .map((did) => {
        const dev = DEVICES[did];
        const isSel = ui.draftDeviceId === did;
        return `
          <button
            type="button"
            class="battle-starter-card ${isSel ? 'is-selected' : ''}"
            data-asset-slot="cardFrameVariant"
            data-route="${escapeHtml(dev.archetype)}"
            data-battle-action="pick-draft-device"
            data-battle-device-offer="${escapeHtml(did)}"
            aria-pressed="${isSel ? 'true' : 'false'}"
          >
            <div class="battle-starter-head">
              <strong class="battle-starter-name">${escapeHtml(dev.glyph)} ${escapeHtml(dev.name)}</strong>
              <span class="battle-tag-badge">${escapeHtml(dev.shortTag)}</span>
            </div>
            <div class="battle-starter-desc">${escapeHtml(dev.ruleText)}</div>
          </button>
        `;
      })
      .join('');

    return `
      <div class="battle-main" data-battle-draft-screen="device">
        <div class="battle-guide-line">
          战后补给 2/2（未预选 · 设备上限 2 件）：从未持有设备中选 1 件装备进入第 ${nextNight} 夜：
        </div>
        <div class="battle-starter-list">${devicesHtml}</div>
      </div>
      <div class="battle-cta-row is-dual">
        <button type="button" class="battle-btn-secondary" data-battle-action="draft-prev-step">← 回改卡牌</button>
        <button
          type="button"
          class="battle-btn-primary"
          data-battle-action="confirm-draft"
          ${ui.draftDeviceId ? '' : 'disabled'}
        >🎁 确认进入第 ${nextNight} 夜</button>
      </div>
    `;
  };

  const renderOutcomeScreen = (): string => {
    const res = game.lastResult;
    if (!res) return '';
    const boss = BOSSES[res.bossId];

    if (game.phase === 'night1_victory' || game.phase === 'night2_victory') {
      const nextNight = game.night + 1;
      const nextBoss = BOSSES[nextNight === 2 ? 'boss_2' : 'boss_3'];
      return `
        ${renderBossPanel()}
        <div class="battle-main">
          <div class="battle-outcome-card is-win" data-battle-outcome="${escapeHtml(game.phase)}">
            <div class="battle-outcome-title">🎉 第 ${game.night}/3 夜突破！《${escapeHtml(boss.name)}》退场</div>
            <div class="battle-diagnosis-box">
              在第 <strong>${res.killRound} 轮 · 第 ${res.killSlot} 槽</strong>完成击破（累计热度 <strong>${res.totalDmg}</strong>）。<br/>
              第 ${nextNight} 夜迎战《${escapeHtml(nextBoss.name)}》（${nextBoss.maxHp} 热度），先完成战后 2 步补给！
            </div>
            <div class="battle-base4-strip">
              ${game.formation.map((id, i) => `<span class="battle-mini-chip">#${i + 1} ${escapeHtml(BATTLE_CARD_BY_ID[id].shortName)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="battle-cta-row">
          <button type="button" class="battle-btn-primary" data-battle-action="go-draft">🎁 前往战后补给（3 选 1 卡 + 1 设备）</button>
        </div>
      `;
    }

    if (game.phase === 'run_victory') {
      const devsText = game.devices.map((id) => `${DEVICES[id].glyph}${DEVICES[id].name}`).join(' ＋ ') || '无设备';
      return `
        ${renderBossPanel()}
        <div class="battle-main">
          <div class="battle-outcome-card is-win" data-battle-outcome="run_victory">
            <div class="battle-outcome-title">🌟 三夜收官神回！顺利通过凌晨魔像</div>
            <div class="battle-diagnosis-box">
              Seed #${game.seed} · 在第 <strong>${res.killRound} 轮 · 第 ${res.killSlot} 槽</strong>击破《${escapeHtml(boss.name)}》（总热度 <strong>${res.totalDmg}</strong>，穿甲/反震全开）。<br/>
              <strong>携行设备：</strong>${escapeHtml(devsText)}
            </div>
            <div class="battle-base4-strip">
              ${game.formation.map((id, i) => `<span class="battle-mini-chip">#${i + 1} ${escapeHtml(BATTLE_CARD_BY_ID[id].shortName)}</span>`).join('')}
            </div>
            <div class="battle-goodnight-pills">
              ${BATTLE_GOODNIGHT_DANMAKU.map((t) => `<span class="battle-gn-chip">${escapeHtml(t)}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="battle-cta-row is-dual">
          <button type="button" class="battle-btn-secondary" data-battle-action="restart-same-seed">🔁 同 Seed 重排</button>
          <button type="button" class="battle-btn-primary" data-battle-action="restart-new-seed">🎲 新 Seed 再开</button>
        </div>
      `;
    }

    const diagnosis = getDefeatCausalDiagnosis(res);
    const canRollback = game.phase === 'night2_defeat' || game.phase === 'night3_defeat';
    return `
      ${renderBossPanel()}
      <div class="battle-main">
        <div class="battle-outcome-card is-defeat" data-battle-outcome="${escapeHtml(game.phase)}">
          <div class="battle-outcome-title">💤 本场未打穿《${escapeHtml(boss.name)}》</div>
          <div class="battle-diagnosis-box" data-battle-diagnosis="true">
            <div>累计打出 <strong>${res.totalDmg}</strong> 热度，Boss 仍剩 <strong>${res.remainingHp}</strong> 点。</div>
            <div style="margin-top:5px;">${escapeHtml(diagnosis)}</div>
          </div>
          <div class="battle-base4-strip">
            ${game.formation.map((id, i) => `<span class="battle-mini-chip">#${i + 1} ${escapeHtml(BATTLE_CARD_BY_ID[id].shortName)}</span>`).join('')}
          </div>
        </div>
      </div>
      <div class="battle-cta-row ${canRollback ? 'is-dual' : ''}">
        <button type="button" class="battle-btn-secondary" data-battle-action="retry-prep">↺ 回第 ${game.night} 夜改阵</button>
        ${
          canRollback
            ? `<button type="button" class="battle-btn-primary" data-battle-action="rollback-draft">🔄 重挑第 ${game.night - 1} 夜补给</button>`
            : ''
        }
      </div>
    `;
  };

  const renderDeviceSheet = (): string => {
    if (!ui.showDeviceSheet) return '';
    const ownedHtml =
      game.devices.length > 0
        ? game.devices
            .map((id) => {
              const dev = DEVICES[id];
              return `
                <div class="battle-sheet-block">
                  <span class="battle-sheet-kicker">${escapeHtml(dev.glyph)} ${escapeHtml(dev.name)} · ${escapeHtml(dev.shortTag)}</span>
                  <div>${escapeHtml(dev.ruleText)}</div>
                </div>
              `;
            })
            .join('')
        : '<div class="battle-sheet-block">第 1 夜轻装上阵，战胜第 1/2 夜后可在补给阶段挑选最多 2 件直播设备。</div>';

    return `
      <div class="battle-sheet-backdrop" data-battle-action="close-aux-backdrop">
        <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-device-sheet="true">
          <div class="battle-sheet-header">
            <div class="battle-sheet-title">已装备直播设备（${game.devices.length} / 2）</div>
            <button type="button" class="battle-btn-hud" data-battle-action="close-aux">关闭</button>
          </div>
          ${ownedHtml}
        </div>
      </div>
    `;
  };

  const renderSeedSheet = (): string => {
    if (!ui.showSeedSheet) return '';
    return `
      <div class="battle-sheet-backdrop" data-battle-action="close-aux-backdrop">
        <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-seed-sheet="true">
          <div class="battle-sheet-header">
            <div class="battle-sheet-title">本局 Seed 与重开选项</div>
            <button type="button" class="battle-btn-hud" data-battle-action="close-aux">关闭</button>
          </div>
          <div class="battle-sheet-block">
            <div>当前局 Seed：<strong>#${game.seed}</strong>（同 Seed 下启程包与补给候选顺序完全可复现）。</div>
          </div>
          <label style="font-size:12px;color:#cbd5e1;">
            指定整数 Seed 开局（可选，6 位数字）
            <input
              id="battle-seed-input"
              type="number"
              inputmode="numeric"
              style="width:100%;margin-top:4px;border-radius:8px;padding:8px;background:#0d111b;border:1px solid #354364;"
              placeholder="例如：202612"
              value="${escapeHtml(ui.customSeedInput)}"
            />
          </label>
          <div class="battle-cta-row is-dual">
            <button type="button" class="battle-btn-secondary" data-battle-action="restart-same-seed">🔁 同 Seed 重开</button>
            <button type="button" class="battle-btn-primary" data-battle-action="restart-new-seed">🎲 ${ui.customSeedInput.trim() ? '按输入 Seed 开局' : '随机新 Seed'}</button>
          </div>
        </div>
      </div>
    `;
  };

  const renderDetailSheet = (): string => {
    if (!ui.detailCardId) return '';
    const card = BATTLE_CARD_BY_ID[ui.detailCardId];
    if (!card) return '';
    const meta = ARCHETYPE_META[card.archetype];
    const jump = getBilibiliJumpInfo(card);
    const upgCount = game.upgrades[card.id] || 0;
    const effectiveDmg = card.baseDmg + upgCount * UPGRADE_DELTA;

    return `
      <div class="battle-sheet-backdrop" data-battle-action="close-detail-backdrop">
        <div class="battle-sheet" role="dialog" aria-modal="true" data-battle-detail-sheet="true">
          <div class="battle-sheet-header">
            <div>
              <div class="battle-sheet-title">${escapeHtml(card.shortName)}</div>
              <div style="font-size:12px;color:#93c5fd;margin-top:2px;">
                <span class="battle-tag-badge" data-route="${escapeHtml(card.archetype)}">${escapeHtml(meta.label)}</span>
                <span style="margin-left:6px;">基础 ${effectiveDmg}${upgCount > 0 ? ` (+${upgCount * UPGRADE_DELTA})` : ''}</span>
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
    if (game.phase === 'start_draft') {
      bodyHtml = renderStartDraftScreen();
    } else if (
      game.phase === 'prep_night1' ||
      game.phase === 'prep_night2' ||
      game.phase === 'prep_night3'
    ) {
      bodyHtml = renderPrepScreen();
    } else if (
      game.phase === 'battle_night1' ||
      game.phase === 'battle_night2' ||
      game.phase === 'battle_night3'
    ) {
      bodyHtml = renderBattleScreen();
    } else if (
      game.phase === 'post_night1_draft' ||
      game.phase === 'post_night2_draft'
    ) {
      bodyHtml = renderDraftScreen();
    } else {
      bodyHtml = renderOutcomeScreen();
    }

    const fxClasses = [
      ui.playback?.finisherShake ? 'is-finisher-shake' : '',
      ui.playback?.yawnRipple ? 'is-yawn-ripple' : '',
      ui.playback?.barrageFlash ? 'is-barrage-flash' : '',
      ui.playback?.armorShatterFlash ? 'is-armor-shatter' : '',
    ]
      .filter(Boolean)
      .join(' ');

    appRoot.innerHTML = `
      <main class="battle-shell ${fxClasses}" data-battle-night="${game.night}" data-battle-seed="${game.seed}">
        ${renderHud()}
        ${bodyHtml}
      </main>
      ${renderDeviceSheet()}
      ${renderSeedSheet()}
      ${renderDetailSheet()}
      ${renderErrorSheet()}
    `;
  }

  const resetDraftUi = () => {
    ui.draftStep = 'card';
    ui.draftMode = null;
    ui.draftOfferCardId = null;
    ui.draftReplaceSlotIdx = null;
    ui.draftUpgradeCardId = null;
    ui.draftKbdOfferId = null;
    ui.draftDeviceId = null;
    ui.inspectedDraftCardId = null;
    ui.inspectedDraftLabel = null;
  };

  const closeAuxSheet = () => {
    ui.showDeviceSheet = false;
    ui.showSeedSheet = false;
    render();
    focusSelector(auxReturnFocusSelector);
    auxReturnFocusSelector = null;
  };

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
      if (!target) return;
      if (target.id === 'battle-error-note') {
        ui.errorNote = (target as HTMLTextAreaElement).value;
        ui.errorCopyState = 'idle';
      } else if (target.id === 'battle-seed-input') {
        ui.customSeedInput = (target as HTMLInputElement).value;
      }
    },
    { signal }
  );

    const hasOpenModal = () =>
      Boolean(
        ui.errorReportCardId ||
          ui.detailCardId ||
          ui.showDeviceSheet ||
          ui.showSeedSheet
      );

    const clearDragVisuals = (drag: ActiveDragState) => {
      drag.el.classList.remove('is-drag-source');
      drag.el.style.transform = '';
      for (const t of drag.targetRects) {
        t.el.classList.remove('is-drop-target');
      }
      appRoot.querySelector('.battle-shell')?.classList.remove('is-dragging');
    };

    const cancelActiveDrag = (announce = false) => {
      if (!activeDrag) return;
      const drag = activeDrag;
      clearDragVisuals(drag);
      activeDrag = null;
      if (drag.moved) {
        armSuppressClickOn(drag.el);
        if (announce) announceLive('已取消拖动换位');
      }
    };

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') {
          if (activeDrag) {
            e.preventDefault();
            cancelActiveDrag(true);
            return;
          }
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
          if (ui.showDeviceSheet || ui.showSeedSheet) {
            e.preventDefault();
            closeAuxSheet();
            return;
          }
          if (
            (game.phase === 'post_night1_draft' || game.phase === 'post_night2_draft') &&
            ui.draftStep === 'card' &&
            ui.draftKbdOfferId
          ) {
            e.preventDefault();
            const prevOffer = ui.draftKbdOfferId;
            ui.draftKbdOfferId = null;
            audio.playTap();
            render();
            focusSelector(`[data-battle-offer-card="${prevOffer}"]`);
            announceLive('已取消键盘待换卡');
            return;
          }
        }

        // P1 Keyboard accessibility: Tab -> Enter on draft offer arms swap, Tab -> Enter on active slot confirms swap
        if (
          !hasOpenModal() &&
          (game.phase === 'post_night1_draft' || game.phase === 'post_night2_draft') &&
          ui.draftStep === 'card' &&
          e.key === 'Enter'
        ) {
          const focused = document.activeElement as HTMLElement | null;
          if (focused?.dataset?.battleAction === 'pick-draft-offer') {
            const cid = (focused.dataset.battleOfferCard || null) as BattleCardId | null;
            if (cid && BATTLE_CARD_BY_ID[cid]) {
              e.preventDefault();
              audio.playTap();
              ui.inspectedDraftCardId = cid;
              ui.inspectedDraftLabel = '候选新卡';
              if (ui.draftKbdOfferId === cid) {
                ui.draftKbdOfferId = null;
                render();
                focusSelector(`[data-battle-offer-card="${cid}"]`);
                announceLive('已取消键盘待换入卡');
              } else {
                ui.draftKbdOfferId = cid;
                render();
                focusSelector(`[data-battle-offer-card="${cid}"]`);
                announceLive(`已选中「${BATTLE_CARD_BY_ID[cid].shortName}」为键盘待换入卡，请按 Tab 聚焦下方槽位按 Enter 确认，Esc 取消`);
              }
              return;
            }
          }
          if (focused?.dataset?.battleAction === 'pick-draft-active' && ui.draftKbdOfferId) {
            const idx = Number.parseInt(focused.dataset.battleSlotIndex || '', 10);
            if (Number.isInteger(idx) && idx >= 0 && idx <= 5) {
              e.preventDefault();
              const incomingId = ui.draftKbdOfferId;
              const incoming = BATTLE_CARD_BY_ID[incomingId];
              const outgoing = BATTLE_CARD_BY_ID[game.formation[idx]];
              ui.draftMode = 'swap';
              ui.draftUpgradeCardId = null;
              ui.draftOfferCardId = incomingId;
              ui.draftReplaceSlotIdx = idx;
              ui.draftKbdOfferId = null;
              ui.inspectedDraftCardId = incomingId;
              ui.inspectedDraftLabel = '候选新卡';
              audio.playSwap();
              render();
              focusSelector(`[data-battle-draft-slot="${idx}"]`);
              announceLive(`已将「${incoming.shortName}」设为替换第 ${idx + 1} 号位「${outgoing.shortName}」`);
              return;
            }
          }
        }

        // Keyboard accessibility: Arrow keys on focused Prep slot swap slots in 2x3 grid
        if (
          !hasOpenModal() &&
          (game.phase === 'prep_night1' ||
            game.phase === 'prep_night2' ||
            game.phase === 'prep_night3') &&
          (e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown')
        ) {
          const focused = document.activeElement as HTMLElement | null;
          if (focused?.dataset?.battleAction === 'pick-prep-slot') {
            const idx = Number.parseInt(focused.dataset.battleSlotIndex || '', 10);
            if (Number.isInteger(idx) && idx >= 0 && idx <= 5) {
              let nextIdx = idx;
              if (e.key === 'ArrowLeft' && idx > 0) nextIdx = idx - 1;
              else if (e.key === 'ArrowRight' && idx < 5) nextIdx = idx + 1;
              else if (e.key === 'ArrowUp' && idx >= 2) nextIdx = idx - 2;
              else if (e.key === 'ArrowDown' && idx <= 3) nextIdx = idx + 2;
              if (nextIdx !== idx) {
                e.preventDefault();
                const movedCard = BATTLE_CARD_BY_ID[game.formation[idx]];
                game = swapRunSlots(game, idx, nextIdx);
                ui.inspectedPrepSlot = nextIdx;
                audio.playSwap();
                render();
                focusSelector(`[data-battle-action="pick-prep-slot"][data-battle-slot-index="${nextIdx}"]`);
                announceLive(`已将「${movedCard.shortName}」换到第 ${nextIdx + 1} 号位`);
                return;
              }
            }
          }
        }
      const activeSelector = ui.errorReportCardId
        ? '[data-battle-error-sheet]'
        : ui.detailCardId
          ? '[data-battle-detail-sheet]'
          : ui.showDeviceSheet
            ? '[data-battle-device-sheet]'
            : ui.showSeedSheet
              ? '[data-battle-seed-sheet]'
              : null;

      if (e.key === 'Tab' && activeSelector) {
        const dialog = appRoot.querySelector<HTMLElement>(activeSelector);
        if (!dialog) return;
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])'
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
    'pointerdown',
    (e) => {
      if (e.button !== 0 || activeDrag || hasOpenModal()) return;
      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget || rawTarget.closest('[data-battle-action="open-detail"]')) return;

      // 1. Prep screen: drag any of the 6 active slots to swap order
      if (
        game.phase === 'prep_night1' ||
        game.phase === 'prep_night2' ||
        game.phase === 'prep_night3'
      ) {
        const slotEl = rawTarget.closest<HTMLElement>('[data-battle-action="pick-prep-slot"]');
        if (!slotEl) return;
        const srcIdx = Number.parseInt(slotEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(srcIdx) || srcIdx < 0 || srcIdx > 5) return;
        const targetRects = Array.from(
          appRoot.querySelectorAll<HTMLElement>('[data-battle-action="pick-prep-slot"]')
        )
          .map((el) => ({
            slotIdx: Number.parseInt(el.dataset.battleSlotIndex || '-1', 10),
            el,
            rect: el.getBoundingClientRect(),
          }))
          .filter((item) => item.slotIdx >= 0 && item.slotIdx <= 5);
        activeDrag = {
          pointerId: e.pointerId,
          kind: 'prep-slot',
          sourceSlotIdx: srcIdx,
          offerCardId: null,
          el: slotEl,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          targetRects,
          hoveredSlotIdx: null,
        };
        return;
      }

      // 2. Post-night card draft: drag candidate offer -> active slot, or drag staged slot -> other slot
      if (
        (game.phase === 'post_night1_draft' || game.phase === 'post_night2_draft') &&
        ui.draftStep === 'card'
      ) {
        const offerBtn = rawTarget.closest<HTMLElement>('[data-battle-action="pick-draft-offer"]');
        if (offerBtn) {
          const offerCardId = (offerBtn.dataset.battleOfferCard || null) as BattleCardId | null;
          const offerCardWrap = offerBtn.closest<HTMLElement>('.battle-offer-card');
          if (!offerCardId || !BATTLE_CARD_BY_ID[offerCardId] || !offerCardWrap) return;
          const targetRects = Array.from(
            appRoot.querySelectorAll<HTMLElement>('[data-draft-drop-slot]')
          )
            .map((el) => ({
              slotIdx: Number.parseInt(el.dataset.draftDropSlot || '-1', 10),
              el,
              rect: el.getBoundingClientRect(),
            }))
            .filter((item) => item.slotIdx >= 0 && item.slotIdx <= 5);
          activeDrag = {
            pointerId: e.pointerId,
            kind: 'draft-offer',
            sourceSlotIdx: null,
            offerCardId,
            el: offerCardWrap,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
            targetRects,
            hoveredSlotIdx: null,
          };
          return;
        }

        const activeBtn = rawTarget.closest<HTMLElement>('[data-battle-action="pick-draft-active"]');
        if (
          activeBtn &&
          ui.draftMode === 'swap' &&
          ui.draftOfferCardId !== null &&
          ui.draftReplaceSlotIdx !== null
        ) {
          const srcIdx = Number.parseInt(activeBtn.dataset.battleSlotIndex || '', 10);
          const wrapEl = activeBtn.closest<HTMLElement>('[data-draft-drop-slot]');
          if (srcIdx === ui.draftReplaceSlotIdx && wrapEl) {
            const targetRects = Array.from(
              appRoot.querySelectorAll<HTMLElement>('[data-draft-drop-slot]')
            )
              .map((el) => ({
                slotIdx: Number.parseInt(el.dataset.draftDropSlot || '-1', 10),
                el,
                rect: el.getBoundingClientRect(),
              }))
              .filter((item) => item.slotIdx >= 0 && item.slotIdx <= 5);
            activeDrag = {
              pointerId: e.pointerId,
              kind: 'draft-staged',
              sourceSlotIdx: srcIdx,
              offerCardId: ui.draftOfferCardId,
              el: wrapEl,
              startX: e.clientX,
              startY: e.clientY,
              moved: false,
              targetRects,
              hoveredSlotIdx: null,
            };
          }
        }
      }
    },
    { signal }
  );

  document.addEventListener(
    'pointermove',
    (e) => {
      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      const dx = e.clientX - activeDrag.startX;
      const dy = e.clientY - activeDrag.startY;
      if (!activeDrag.moved) {
        if (Math.hypot(dx, dy) < 6) return;
        activeDrag.moved = true;
        activeDrag.el.classList.add('is-drag-source');
        appRoot.querySelector('.battle-shell')?.classList.add('is-dragging');
      }
      activeDrag.el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.03)`;

      let nextHover: number | null = null;
      const pad = 6;
      for (const item of activeDrag.targetRects) {
        if (
          (activeDrag.kind === 'prep-slot' || activeDrag.kind === 'draft-staged') &&
          item.slotIdx === activeDrag.sourceSlotIdx
        ) {
          continue;
        }
        if (
          e.clientX >= item.rect.left - pad &&
          e.clientX <= item.rect.right + pad &&
          e.clientY >= item.rect.top - pad &&
          e.clientY <= item.rect.bottom + pad
        ) {
          nextHover = item.slotIdx;
          break;
        }
      }
      if (nextHover !== activeDrag.hoveredSlotIdx) {
        for (const item of activeDrag.targetRects) {
          item.el.classList.toggle('is-drop-target', item.slotIdx === nextHover);
        }
        activeDrag.hoveredSlotIdx = nextHover;
      }
    },
    { signal }
  );

  document.addEventListener(
    'pointerup',
    (e) => {
      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      const drag = activeDrag;
      activeDrag = null;
      clearDragVisuals(drag);
      if (!drag.moved) return;

      const targetIdx = drag.hoveredSlotIdx;
      if (targetIdx === null) {
        armSuppressClickOn(drag.el);
        return;
      }

      if (drag.kind === 'prep-slot' && drag.sourceSlotIdx !== null && targetIdx !== drag.sourceSlotIdx) {
        const movedCard = BATTLE_CARD_BY_ID[game.formation[drag.sourceSlotIdx]];
        game = swapRunSlots(game, drag.sourceSlotIdx, targetIdx);
        ui.inspectedPrepSlot = targetIdx;
        audio.playSwap();
        render();
        announceLive(`已将「${movedCard.shortName}」换到第 ${targetIdx + 1} 号位`);
        return;
      }

      if (drag.kind === 'draft-offer' && drag.offerCardId) {
        const incoming = BATTLE_CARD_BY_ID[drag.offerCardId];
        const outgoing = BATTLE_CARD_BY_ID[game.formation[targetIdx]];
        ui.draftMode = 'swap';
        ui.draftUpgradeCardId = null;
        ui.draftKbdOfferId = null;
        ui.draftOfferCardId = drag.offerCardId;
        ui.draftReplaceSlotIdx = targetIdx;
        ui.inspectedDraftCardId = drag.offerCardId;
        ui.inspectedDraftLabel = '候选新卡';
        audio.playSwap();
        render();
        announceLive(`已将「${incoming.shortName}」拖入第 ${targetIdx + 1} 号位替换「${outgoing.shortName}」`);
        return;
      }

      if (drag.kind === 'draft-staged' && drag.sourceSlotIdx !== null && targetIdx !== drag.sourceSlotIdx) {
        ui.draftReplaceSlotIdx = targetIdx;
        audio.playSwap();
        render();
        announceLive(`已将待替换槽位改到第 ${targetIdx + 1} 号位`);
        return;
      }

      armSuppressClickOn(drag.el);
    },
    { signal }
  );

  document.addEventListener(
    'pointercancel',
    (e) => {
      if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
      cancelActiveDrag(false);
    },
    { signal }
  );

  document.addEventListener(
    'click',
    async (e) => {
      const rawTarget = e.target as HTMLElement | null;
      if (suppressClickTarget) {
        const blockedEl = suppressClickTarget;
        suppressClickTarget = null;
        if (rawTarget && blockedEl.contains(rawTarget)) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }
      if (!rawTarget) return;
      const actionEl = rawTarget.closest<HTMLElement>('[data-battle-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.battleAction;

      if (action === 'close-aux-backdrop') {
        if (rawTarget === actionEl) closeAuxSheet();
        return;
      }
      if (action === 'close-aux') {
        closeAuxSheet();
        return;
      }
      if (action === 'close-detail-backdrop') {
        if (rawTarget === actionEl) closeDetailSheet();
        return;
      }
      if (action === 'close-error-backdrop') {
        if (rawTarget === actionEl) closeErrorSheet();
        return;
      }

      if (action === 'open-devices') {
        auxReturnFocusSelector = `[data-focus-key="${actionEl.dataset.focusKey || 'hud-devices'}"]`;
        ui.showDeviceSheet = true;
        ui.showSeedSheet = false;
        render();
        focusSelector('[data-battle-device-sheet] [data-battle-action="close-aux"]');
        return;
      }

      if (action === 'open-seed') {
        auxReturnFocusSelector = `[data-focus-key="${actionEl.dataset.focusKey || 'hud-seed'}"]`;
        ui.showSeedSheet = true;
        ui.showDeviceSheet = false;
        render();
        focusSelector('[data-battle-seed-sheet] [data-battle-action="close-aux"]');
        return;
      }

      if (action === 'open-detail') {
        e.stopPropagation();
        const cardId = (actionEl.dataset.cardId || null) as BattleCardId | null;
        if (cardId && BATTLE_CARD_BY_ID[cardId]) {
          const fk = actionEl.dataset.focusKey;
          detailReturnFocusSelector = fk
            ? `[data-focus-key="${fk}"]`
            : `[data-battle-action="open-detail"][data-card-id="${cardId}"]`;
          ui.detailCardId = cardId;
          if (
            (game.phase === 'post_night1_draft' || game.phase === 'post_night2_draft') &&
            ui.draftStep === 'card'
          ) {
            const activeIdx = game.formation.indexOf(cardId);
            ui.inspectedDraftCardId = cardId;
            ui.inspectedDraftLabel = activeIdx >= 0 ? `现役 #${activeIdx + 1}` : '候选新卡';
          }
          render();
          focusSelector('[data-battle-detail-sheet] [data-battle-action="close-detail"]');
        }
        return;
      }

      if (action === 'close-detail') {
        closeDetailSheet();
        return;
      }

      if (action === 'open-error-report') {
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
        audio.playTap();
        ui.speed = actionEl.dataset.battleSpeed === '2' ? 2 : 1;
        render();
        return;
      }

      if (action === 'pick-starter') {
        const pid = (actionEl.dataset.battleStarter || null) as StarterPackId | null;
        if (!pid || !STARTER_PACKS[pid]) return;
        audio.playTap();
        ui.selectedStarterPackId = ui.selectedStarterPackId === pid ? null : pid;
        render();
        return;
      }

      if (action === 'confirm-starter') {
        if (!ui.selectedStarterPackId) return;
        audio.playSwap();
        game = chooseStarterPack(game, ui.selectedStarterPackId);
        ui.selectedStarterPackId = null;
        ui.inspectedPrepSlot = 0;
        render();
        return;
      }

      if (action === 'pick-prep-slot') {
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 5) return;
        audio.playTap();
        ui.inspectedPrepSlot = idx;
        render();
        return;
      }

      if (action === 'start-battle') {
        game = startNightBattle(game);
        const bossId: BossId =
          game.night === 1 ? 'boss_1' : game.night === 2 ? 'boss_2' : 'boss_3';
        ui.playback = initPlaybackSnapshot(bossId);
        render();
        scheduleNextPlaybackStep();
        return;
      }

      if (action === 'fast-forward') {
        finishPlaybackNow();
        return;
      }

      if (action === 'retry-prep') {
        game = retryNightPrep(game);
        ui.inspectedPrepSlot = 0;
        render();
        return;
      }

      if (action === 'go-draft') {
        game = enterPostNightDraft(game);
        resetDraftUi();
        render();
        return;
      }

      if (action === 'rollback-draft') {
        game = rollbackToPreviousDraft(game);
        resetDraftUi();
        render();
        return;
      }

      if (action === 'draft-mode') {
        const mode = actionEl.dataset.draftMode === 'upgrade' ? 'upgrade' : 'swap';
        ui.draftMode = mode;
        ui.draftKbdOfferId = null;
        if (mode === 'upgrade') {
          ui.draftOfferCardId = null;
          ui.draftReplaceSlotIdx = null;
        } else {
          ui.draftUpgradeCardId = null;
        }
        render();
        return;
      }

      if (action === 'cancel-draft-swap') {
        audio.playTap();
        ui.draftMode = null;
        ui.draftOfferCardId = null;
        ui.draftReplaceSlotIdx = null;
        ui.draftKbdOfferId = null;
        render();
        announceLive('已取消待替换设置，恢复未预选状态');
        return;
      }

      if (action === 'pick-draft-offer') {
        const cid = (actionEl.dataset.battleOfferCard || null) as BattleCardId | null;
        if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
        audio.playTap();
        ui.inspectedDraftCardId = cid;
        ui.inspectedDraftLabel = '候选新卡';
        render();
        return;
      }

      if (action === 'pick-draft-active') {
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        const cid = (actionEl.dataset.battleCardId || null) as BattleCardId | null;
        if (!Number.isInteger(idx) || idx < 0 || idx > 5 || !cid) return;
        audio.playTap();
        ui.inspectedDraftCardId = cid;
        ui.inspectedDraftLabel = `现役 #${idx + 1}`;
        if (ui.draftMode === 'upgrade') {
          ui.draftUpgradeCardId = ui.draftUpgradeCardId === cid ? null : cid;
        }
        render();
        return;
      }

      if (action === 'draft-next-step') {
        ui.draftStep = 'device';
        ui.draftDeviceId = null;
        render();
        return;
      }

      if (action === 'draft-prev-step') {
        ui.draftStep = 'card';
        ui.draftDeviceId = null;
        render();
        return;
      }

      if (action === 'pick-draft-device') {
        const did = (actionEl.dataset.battleDeviceOffer || null) as DeviceId | null;
        if (!did || !DEVICES[did]) return;
        ui.draftDeviceId = ui.draftDeviceId === did ? null : did;
        render();
        return;
      }

      if (action === 'confirm-draft') {
        if (!ui.draftDeviceId) return;
        if (
          ui.draftMode === 'swap' &&
          ui.draftOfferCardId !== null &&
          ui.draftReplaceSlotIdx !== null
        ) {
          audio.playSwap();
          game = applyDraftReward(game, {
            cardChoice: {
              kind: 'swap',
              cardId: ui.draftOfferCardId,
              replaceSlotIndex: ui.draftReplaceSlotIdx,
            },
            deviceId: ui.draftDeviceId,
          });
        } else if (ui.draftMode === 'upgrade' && ui.draftUpgradeCardId !== null) {
          audio.playSwap();
          game = applyDraftReward(game, {
            cardChoice: { kind: 'upgrade', cardId: ui.draftUpgradeCardId },
            deviceId: ui.draftDeviceId,
          });
        } else {
          return;
        }
        resetDraftUi();
        ui.inspectedPrepSlot = 0;
        render();
        return;
      }

      if (action === 'restart-same-seed') {
        clearPlaybackTimer();
        game = restartSameSeed(game);
        ui.showSeedSheet = false;
        ui.showDeviceSheet = false;
        ui.selectedStarterPackId = null;
        ui.inspectedPrepSlot = 0;
        ui.playback = null;
        resetDraftUi();
        render();
        return;
      }

      if (action === 'restart-new-seed') {
        clearPlaybackTimer();
        const parsed = Number.parseInt(ui.customSeedInput.trim(), 10);
        game =
          Number.isFinite(parsed) && parsed > 0
            ? restartNewSeed(parsed)
            : restartNewSeed();
        ui.customSeedInput = '';
        ui.showSeedSheet = false;
        ui.showDeviceSheet = false;
        ui.selectedStarterPackId = null;
        ui.inspectedPrepSlot = 0;
        ui.playback = null;
        resetDraftUi();
        render();
      }
    },
    { signal }
  );

  render();

  return () => {
    cancelActiveDrag(false);
    clearPlaybackTimer();
    if (suppressClickTimer !== null) {
      window.clearTimeout(suppressClickTimer);
      suppressClickTimer = null;
    }
    if (liveClearTimer !== null) {
      window.clearTimeout(liveClearTimer);
      liveClearTimer = null;
    }
    liveRegionEl.remove();
    audio.dispose();
    controller.abort();
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
