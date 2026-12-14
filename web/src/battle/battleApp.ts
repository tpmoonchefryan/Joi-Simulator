import './battleStyles.css';
import { escapeHtml } from '../assets/assetRegistry.ts';
import {
  BATTLE_CARD_BY_ID,
  BATTLE_CARDS,
  BATTLE_GOODNIGHT_DANMAKU,
  BOSSES,
  DEVICES,
  MOOD_LABEL,
  STARTER_PACKS,
} from './battleData.ts';
import { getDefeatCausalDiagnosis } from './battleEngine.ts';
import { BattleAudioSynth, type BgmSceneId } from './battleAudio.ts';
import {
  applyDraftReward,
  chooseStarterPack,
  completeNightBattle,
  createNewRun,
  deepFreeze,
  enterPostNightDraft,
  moveRunSlot,
  restartNewSeed,
  restartSameSeed,
  retryNightPrep,
  rollbackToPreviousDraft,
  startNightBattle,
  swapRunSlots,
  type BattleRunState,
  type DeviceAction,
} from './battleRun.ts';
import type {
  BattleCardId,
  BossId,
  DeviceId,
  StarterPackId,
} from './battleTypes.ts';
import {
  ASSET_REGISTRY_COUNTS,
  getCardArtUrl,
  getJoiSpriteUrl,
  preloadAssetUrls,
  preloadCardArtUrls,
  preloadCoreV5Assets,
} from './v5Assets.ts';
import {
  attachHorizontalSwipeCarousel,
  attachZeroThrashDrag,
} from './v5DragController.ts';
import {
  createV5MotionDirector,
  renderFxOverlayMarkup,
  type V5MotionDirector,
  type V5TransitionKind,
} from './v5MotionDirector.ts';
import {
  createS3VfxController,
  type S3VfxController,
} from './v5BattleVfx.ts';
import {
  loadV5Profile,
  resetV5Profile,
  saveV5Profile,
  type FlashbackPreference,
  type V5ProfileState,
} from './v5Storage.ts';
import {
  renderBossIntelModal,
  renderCardDetailDrawer,
  renderDeviceDetailModal,
  renderHowtoModal,
  renderS0Screen,
  renderS1Screen,
  renderS2LobbyScreen,
  renderS2WorkshopScreen,
  renderS3BattleScreen,
  renderS4SupplyScreen,
  renderS5CodexScreen,
  renderS5DefeatScreen,
  renderS5VictoryScreen,
  renderSettingsDrawer,
} from './v5StageRender.ts';
import { getContiguousQuoteExcerpt } from './v5SceneBackdrop.ts';

type ActiveModal =
  | null
  | { kind: 'settings' }
  | { kind: 'howto' }
  | { kind: 'boss_intel'; bossId: BossId; floor: number }
  | { kind: 'device_detail'; deviceId: DeviceId }
  | { kind: 'detail'; cardId: BattleCardId; allowSwapSelect?: boolean };

interface S3DomRefs {
  roundPill: HTMLElement | null;
  hpTrail: HTMLElement | null;
  hpFill: HTMLElement | null;
  hpText: HTMLElement | null;
  armorTag: HTMLElement | null;
  warnLine: HTMLElement | null;
  bossImg: HTMLImageElement | null;
  zxImg: HTMLElement | null;
  moodEl: HTMLElement | null;
  moodLeds: HTMLElement | null;
  comboEl: HTMLElement | null;
  shieldsEl: HTMLElement | null;
  carryEl: HTMLElement | null;
  barrageEl: HTMLElement | null;
  echoEl: HTMLElement | null;
  totalDmgEl: HTMLElement | null;
  capTitle: HTMLElement | null;
  capBadge: HTMLElement | null;
  capQuote: HTMLElement | null;
  capEffect: HTMLElement | null;
  vfxLayer: HTMLElement | null;
  vfxCtrl: S3VfxController | null;
  dmgPill: HTMLElement | null;
  dmPills: [HTMLElement | null, HTMLElement | null, HTMLElement | null];
  dots: HTMLElement[];
  slots: HTMLElement[];
  slotStates: HTMLElement[];
  fbOverlay: HTMLElement | null;
  fbBadge: HTMLElement | null;
  fbJoi: HTMLImageElement | null;
  fbTitle: HTMLElement | null;
  fbQuote: HTMLElement | null;
  fbDms: [HTMLElement | null, HTMLElement | null, HTMLElement | null];
  fbBar: HTMLElement | null;
  victoryToast: HTMLElement | null;
  victorySub: HTMLElement | null;
  vicDmg: HTMLElement | null;
  vicCombo: HTMLElement | null;
  vicPace: HTMLElement | null;
  vicMvpImg: HTMLImageElement | null;
  vicMvpName: HTMLElement | null;
  vicMvpQuote: HTMLElement | null;
  vicMvpDmg: HTMLElement | null;
  pauseBtn: HTMLButtonElement | null;
  dockPauseBtn: HTMLButtonElement | null;
  speed1Btn: HTMLButtonElement | null;
  speed2Btn: HTMLButtonElement | null;
}

const FLASHBACK_TRIGGER_LABEL: Record<string, string> = {
  high_rarity_card: '★ 珍藏回忆高光',
  upgraded_card: '★+8 强化闪回',
  lethal_blow: '✦ 致胜一击',
  armor_break: '✦ 现实护甲击破',
  guard_reflect_block: '◆ 盾挡反震',
  slot_dmg_gte_80: '✦ 80+ 高能输出',
};

function hydrateSavedRun(raw: unknown): BattleRunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as BattleRunState;
  if (!Array.isArray(candidate.formation) || candidate.formation.length !== 6) return null;
  if (candidate.rollbackSnapshot) {
    deepFreeze(candidate.rollbackSnapshot);
  }
  return candidate;
}

export function mountBattleApp(appRoot: HTMLElement): () => void {
  appRoot.className = 'battle-root-mode';
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new BattleAudioSynth();

  let profile: V5ProfileState = loadV5Profile();
  audio.setMuted(profile.settings.muted);
  audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);

  let atHome = true;
  let atCodex = false;
  let inWorkshop = false;
  let enteringNext = false;
  let enteringKind: V5TransitionKind = 'studio_dolly_in';
  let motionDirector: V5MotionDirector | null = null;

  let game: BattleRunState = createNewRun();
  let selectedStarterPackId: StarterPackId | null = null;
  let keyboardGrabSlot: number | null = null;
  let workshopFocusIdx = 0;
  let workshopEntryFormation: readonly BattleCardId[] | null = null;

  let draftMode: 'swap' | 'upgrade' = 'swap';
  let draftOfferCardId: BattleCardId | null = null;
  let draftReplaceSlotIdx: number | null = null;
  let draftUpgradeSlotIdx: number | null = null;
  let draftDeviceChoice: null | { type: 'keep' } | { type: 'equip'; deviceId: DeviceId; replaceSlot?: 0 | 1 } = null;

  let codexTab: 'cards' | 'devices' | 'bosses' = 'cards';
  let codexFilter: 'all' | 'barrage' | 'echo' | 'amp' | 'guard' | 'high' = 'all';
  let codexPage = 0;

  let modal: ActiveModal = null;
  let returnFocusSelector: string | null = null;
  let victoryCopyState: 'idle' | 'copied' | 'failed' = 'idle';
  let speed: 1 | 2 = 1;
  let playbackTimerId: number | null = null;
  let cutinTimerId: number | null = null;
  let idleEasterTimerId: number | null = null;
  let idleEasterHideTimerId: number | null = null;
  let orangePokeIdx = 0;
  let s3EventIdx = 0;
  let s3Paused = false;
  let s3CutinActive = false;
  let s3VictoryToastShown = false;
  let s3PopToggle = false;
  let s3ArmorBroken = false;
  let s3ActiveCardId: BattleCardId | null = null;
  let s3Refs: S3DomRefs | null = null;
  let s3PausedByModal = false;

  const resolveTargetBgmScene = (): BgmSceneId => {
    if (atCodex) return 'codex_archive';
    if (atHome) return profile.settings.skin === 'flowers' ? 's0_flowers' : 's0_library';
    if (game.phase === 'start_draft' || game.phase === 'prep') return 'prep_groove';
    if (game.phase === 'battle') {
      const tier = BOSSES[game.currentBoss.bossId]?.tier ?? 'shallow';
      return tier === 'deep' ? 'battle_deep' : tier === 'mid' ? 'battle_mid' : 'battle_shallow';
    }
    if (game.phase === 'post_floor_supply') return 'supply_2200';
    if (game.phase === 'floor_victory') return 'victory_afterglow';
    return 'defeat_reflect';
  };

  const syncBgmScene = (shellEl?: HTMLElement | null) => {
    const scene = resolveTargetBgmScene();
    audio.setBgmScene(scene);
    const sh = shellEl || appRoot.querySelector<HTMLElement>('.battle-shell');
    if (sh) {
      sh.dataset.v5BgmScene = scene;
    }
  };

  const clearS0EasterTimers = () => {
    if (idleEasterTimerId !== null) {
      window.clearTimeout(idleEasterTimerId);
      idleEasterTimerId = null;
    }
    if (idleEasterHideTimerId !== null) {
      window.clearTimeout(idleEasterHideTimerId);
      idleEasterHideTimerId = null;
    }
  };

  const showS0ZhouxinBubble = (line: string) => {
    const bubbleEl = appRoot.querySelector<HTMLElement>('[data-v5-s0-bubble]');
    if (!bubbleEl) return;
    if (idleEasterHideTimerId !== null) {
      window.clearTimeout(idleEasterHideTimerId);
      idleEasterHideTimerId = null;
    }
    bubbleEl.textContent = line;
    bubbleEl.dataset.active = 'true';
    idleEasterHideTimerId = window.setTimeout(() => {
      idleEasterHideTimerId = null;
      const cur = appRoot.querySelector<HTMLElement>('[data-v5-s0-bubble]');
      if (cur) cur.dataset.active = 'false';
    }, 3200);
  };

  const scheduleS0IdleEasterEgg = () => {
    clearS0EasterTimers();
    if (!atHome || atCodex || modal) return;
    idleEasterTimerId = window.setTimeout(() => {
      idleEasterTimerId = null;
      if (atHome && !atCodex && !modal) {
        showS0ZhouxinBubble('才 8 秒钟，轴芯还在呢 ♪');
      }
    }, 8000);
  };

  const clearTimers = () => {
    if (playbackTimerId !== null) {
      window.clearTimeout(playbackTimerId);
      playbackTimerId = null;
    }
    if (cutinTimerId !== null) {
      window.clearTimeout(cutinTimerId);
      cutinTimerId = null;
    }
    clearS0EasterTimers();
    s3Refs?.vfxCtrl?.clearAll();
  };

  const persistRun = (saveIt: boolean) => {
    profile = {
      ...profile,
      savedRun: saveIt ? game : null,
    };
    saveV5Profile(profile);
  };

  const resetSupplySelections = () => {
    draftMode = 'swap';
    draftOfferCardId = null;
    draftReplaceSlotIdx = null;
    draftUpgradeSlotIdx = null;
    draftDeviceChoice = null;
  };

  const focusSelector = (selector: string | null) => {
    if (!selector) return;
    const target = appRoot.querySelector<HTMLElement>(selector);
    if (target && typeof target.focus === 'function') {
      target.focus();
    }
  };

  const recordEncountered = (ids: readonly BattleCardId[]) => {
    const next = new Set(profile.encounteredCardIds);
    for (const id of ids) next.add(id);
    profile = {
      ...profile,
      encounteredCardIds: Array.from(next),
    };
    saveV5Profile(profile);
  };

  const inferScreenKey = (): string => {
    if (atCodex) return 's5_codex';
    if (atHome) return 's0';
    if (game.phase === 'start_draft') return 's1';
    if (game.phase === 'prep') return inWorkshop ? 's2_workshop' : 's2_lobby';
    if (game.phase === 'battle') return 's3';
    if (game.phase === 'post_floor_supply') return 's4';
    if (game.phase === 'floor_victory') return 's5_victory';
    return 's5_defeat';
  };

  const inferTransitionKind = (from: string, to: string): V5TransitionKind => {
    if (to === 's5_codex') return 'codex_folio_open';
    if (to === 's0') return 'home_return';
    if (from === 's0' && to === 's1') return 'studio_dolly_in';
    if (from === 's1' && to === 's2_lobby') return 'cassette_lock_deal';
    if (from === 's2_lobby' && to === 's2_workshop') return 'workshop_zoom_in';
    if (from === 's2_workshop' && to === 's2_lobby') return 'workshop_zoom_out';
    if (to === 's3') return 'reality_shutter_wipe';
    if (to === 's2_lobby' && (from === 's4' || from === 's5_defeat')) return 'cassette_lock_deal';
    return 'return_2200_onair';
  };

  const transitionScreen = (mutate: () => void, explicitKind?: V5TransitionKind) => {
    const fromScreen = inferScreenKey();
    enteringNext = !profile.settings.reducedMotion;
    mutate();
    const toScreen = inferScreenKey();
    enteringKind = explicitKind || inferTransitionKind(fromScreen, toScreen);
    render();
    enteringNext = false;
    motionDirector?.playTransition(enteringKind);
  };

  const getFilteredCodexCards = () => {
    return BATTLE_CARDS.filter((c) => {
      if (codexFilter === 'all') return true;
      if (codexFilter === 'high') return c.rarity === 'high';
      return c.archetype === codexFilter;
    });
  };

  const renderMainBody = (): string => {
    const skin = profile.settings.skin;

    if (atCodex) {
      return renderS5CodexScreen({
        skin,
        allCardsCount: BATTLE_CARDS.length,
        filteredCards: getFilteredCodexCards(),
        encounteredSet: new Set(profile.encounteredCardIds),
        codexTab,
        codexFilter,
        codexPage,
        highestFloor: profile.highestFloor,
        isEntering: enteringNext,
      });
    }

    if (atHome) {
      const resumed = hydrateSavedRun(profile.savedRun);
      return renderS0Screen(profile, resumed ? { floor: resumed.floor } : null, enteringNext);
    }

    if (game.phase === 'start_draft') {
      return renderS1Screen({
        skin,
        packOffers: game.packOffers,
        selectedStarterPackId,
        runNumber: game.seed,
        isEntering: enteringNext,
      });
    }

    if (game.phase === 'prep') {
      if (inWorkshop) {
        const dirty = Boolean(
          workshopEntryFormation &&
            workshopEntryFormation.some((cid, i) => game.formation[i] !== cid)
        );
        return renderS2WorkshopScreen({
          skin,
          floor: game.floor,
          bossId: game.currentBoss.bossId,
          formation: game.formation,
          upgrades: game.upgrades,
          devices: game.devices,
          keyboardGrabSlot,
          focusIdx: workshopFocusIdx,
          dirty,
          isEntering: enteringNext,
        });
      }
      return renderS2LobbyScreen({
        skin,
        floor: game.floor,
        bossId: game.currentBoss.bossId,
        maxHp: game.currentBoss.maxHp,
        armorThreshold: game.currentBoss.armorThreshold,
        formation: game.formation,
        upgrades: game.upgrades,
        devices: game.devices,
        isEntering: enteringNext,
      });
    }

    if (game.phase === 'battle') {
      return renderS3BattleScreen({
        skin,
        floor: game.floor,
        bossId: game.currentBoss.bossId,
        maxHp: game.currentBoss.maxHp,
        armorThreshold: game.currentBoss.armorThreshold,
        formation: game.formation,
        upgrades: game.upgrades,
        devices: game.devices,
        speed,
        paused: s3Paused,
        isEntering: enteringNext,
      });
    }

    if (game.phase === 'post_floor_supply' && game.draftOffers && game.rollbackSnapshot) {
      const lastClear = game.recentClears[game.recentClears.length - 1];
      return renderS4SupplyScreen({
        skin,
        clearedFloor: game.floor,
        clearedBossId: lastClear?.bossId ?? game.currentBoss.bossId,
        nextBoss: game.rollbackSnapshot.lockedNextBoss,
        formation: game.formation,
        upgrades: game.upgrades,
        devices: game.devices,
        cardOffers: game.draftOffers.cardOffers,
        deviceOffers: game.draftOffers.deviceOffers,
        draftMode,
        draftOfferCardId,
        draftReplaceSlotIdx,
        draftUpgradeSlotIdx,
        draftDeviceChoice,
        isEntering: enteringNext,
      });
    }

    if (game.phase === 'floor_victory') {
      return renderS5VictoryScreen({
        skin,
        runNumber: game.seed,
        floor: game.floor,
        highestFloor: profile.highestFloor,
        totalDmgRun: game.totalDmgRun,
        peakComboRun: game.peakComboRun,
        totalFlashbacksRun: game.totalFlashbacksRun,
        recentClears: game.recentClears,
        formation: game.formation,
        upgrades: game.upgrades,
        devices: game.devices,
        copyState: victoryCopyState,
        isEntering: enteringNext,
      });
    }

    const res = game.lastResult;
    return renderS5DefeatScreen({
      skin,
      floor: game.floor,
      bossId: game.currentBoss.bossId,
      maxHp: game.currentBoss.maxHp,
      remainingHp: res ? res.remainingHp : game.currentBoss.maxHp,
      totalDmg: res ? res.totalDmg : 0,
      diagnosis: res ? getDefeatCausalDiagnosis(res) : '调整站位后再次出发。',
      formation: game.formation,
      devices: game.devices,
      canRollback: game.rollbackSnapshot !== null,
      rollbackFloor: game.rollbackSnapshot ? game.rollbackSnapshot.floor : null,
      isEntering: enteringNext,
    });
  };

  const renderModal = (): string => {
    if (!modal) return '';
    if (modal.kind === 'settings') return renderSettingsDrawer(profile);
    if (modal.kind === 'howto') return renderHowtoModal(profile.settings.skin);
    if (modal.kind === 'boss_intel') {
      return renderBossIntelModal(
        modal.bossId,
        modal.floor,
        atCodex ? [] : game.formation,
        profile.settings.skin,
        atCodex ? [] : game.devices
      );
    }
    if (modal.kind === 'device_detail') {
      return renderDeviceDetailModal({
        deviceId: modal.deviceId,
        equippedDevices: atCodex ? [] : game.devices,
        skin: profile.settings.skin,
      });
    }
    const nextBossCtx =
      game.phase === 'post_floor_supply' && game.rollbackSnapshot
        ? { bossId: game.rollbackSnapshot.lockedNextBoss.bossId, floor: game.rollbackSnapshot.lockedNextBoss.floor }
        : null;
    return renderCardDetailDrawer({
      cardId: modal.cardId,
      upgradeCount: game.upgrades[modal.cardId] || 0,
      allowSwapSelect: Boolean(modal.allowSwapSelect),
      nextBossContext: nextBossCtx,
      skin: profile.settings.skin,
    });
  };

  function ensureShell(): HTMLElement {
    let shell = appRoot.querySelector<HTMLElement>('.battle-shell');
    if (!shell) {
      appRoot.innerHTML = `
        <div class="battle-shell">
          <div class="v5-stage-viewport" data-v5-stage-host></div>
          <div class="v5-modal-host" data-v5-modal-host></div>
          ${renderFxOverlayMarkup()}
        </div>
      `;
      shell = appRoot.querySelector<HTMLElement>('.battle-shell')!;
      motionDirector = createV5MotionDirector(shell, () => profile.settings.reducedMotion);
    } else if (!motionDirector) {
      motionDirector = createV5MotionDirector(shell, () => profile.settings.reducedMotion);
    }
    const s = profile.settings;
    shell.dataset.v5Skin = s.skin;
    shell.dataset.v5ReducedMotion = s.reducedMotion ? 'true' : 'false';
    shell.dataset.v5AssetCount = String(ASSET_REGISTRY_COUNTS.cardArts186);
    syncBgmScene(shell);
    return shell;
  }

  function renderModalOnly(): void {
    const shell = ensureShell();
    const modalHost = shell.querySelector<HTMLElement>('[data-v5-modal-host]');
    if (modalHost) {
      const wasOpen = modalHost.childElementCount > 0;
      modalHost.innerHTML = renderModal();
      if (modal) {
        motionDirector?.playModalOpen(modalHost);
        const focusEl = modalHost.querySelector<HTMLElement>('[data-v5-action="close-modal"], button, a, input, textarea');
        focusEl?.focus();
      } else if (wasOpen) {
        motionDirector?.playModalClose();
      }
    }
    // Sync skin live if Cut-in Joi element exists
    if (s3Refs?.fbJoi) {
      s3Refs.fbJoi.src = getJoiSpriteUrl(profile.settings.skin, 'bust_happy');
    }
  }

  function render(): void {
    const shell = ensureShell();
    const stageHost = shell.querySelector<HTMLElement>('[data-v5-stage-host]');
    const modalHost = shell.querySelector<HTMLElement>('[data-v5-modal-host]');
    if (stageHost) {
      stageHost.innerHTML = renderMainBody();
      const layerEl = stageHost.querySelector<HTMLElement>('.v5-screen-layer');
      if (layerEl && enteringNext) {
        layerEl.dataset.transitionKind = enteringKind;
      }
      const srcs = Array.from(stageHost.querySelectorAll<HTMLImageElement>('img'))
        .map((el) => el.getAttribute('src') || '')
        .filter(Boolean);
      preloadAssetUrls(srcs);
      scheduleS0IdleEasterEgg();
    }
    if (modalHost) {
      const hadModal = modalHost.childElementCount > 0;
      modalHost.innerHTML = renderModal();
      if (modal) {
        motionDirector?.playModalOpen(modalHost);
      } else if (hadModal) {
        motionDirector?.playModalClose();
      }
    }
  }

  function bindS3DomRefs(): S3DomRefs | null {
    const stageHost = appRoot.querySelector<HTMLElement>('[data-v5-stage-host]');
    if (!stageHost) return null;
    const slots = Array.from(stageHost.querySelectorAll<HTMLElement>('[data-s3-slot]'));
    const slotStates = Array.from(stageHost.querySelectorAll<HTMLElement>('[data-s3-slot-state]'));
    const dots = Array.from(stageHost.querySelectorAll<HTMLElement>('[data-s3-dot]'));
    const vfxLayer = stageHost.querySelector<HTMLElement>('[data-s3-vfx-layer]');
    const vfxCtrl = createS3VfxController(vfxLayer, () => profile.settings.reducedMotion, getCardArtUrl);
    return {
      roundPill: stageHost.querySelector('[data-s3-round-pill]'),
      hpTrail: stageHost.querySelector('[data-s3-hp-trail]'),
      hpFill: stageHost.querySelector('[data-s3-hp-fill]'),
      hpText: stageHost.querySelector('[data-s3-hp-text]'),
      armorTag: stageHost.querySelector('[data-s3-armor-tag]'),
      warnLine: stageHost.querySelector('[data-s3-boss-warn]'),
      bossImg: stageHost.querySelector('[data-s3-boss-img]'),
      zxImg: stageHost.querySelector('[data-s3-zx-img]'),
      moodEl: stageHost.querySelector('[data-s3-mood]'),
      moodLeds: stageHost.querySelector('[data-s3-mood-leds]'),
      comboEl: stageHost.querySelector('[data-s3-combo]'),
      shieldsEl: stageHost.querySelector('[data-s3-shields]'),
      carryEl: stageHost.querySelector('[data-s3-carry]'),
      barrageEl: stageHost.querySelector('[data-s3-barrage]'),
      echoEl: stageHost.querySelector('[data-s3-echo]'),
      totalDmgEl: stageHost.querySelector('[data-s3-total-dmg]'),
      capTitle: stageHost.querySelector('[data-s3-cap-title]'),
      capBadge: stageHost.querySelector('[data-s3-cap-badge]'),
      capQuote: stageHost.querySelector('[data-s3-cap-quote]'),
      capEffect: stageHost.querySelector('[data-s3-cap-effect]'),
      vfxLayer,
      vfxCtrl,
      dmgPill: vfxLayer?.querySelector('[data-s3-dmg-pill]') || stageHost.querySelector('[data-s3-dmg-pill]'),
      dmPills: [
        stageHost.querySelector('[data-s3-dm="0"]'),
        stageHost.querySelector('[data-s3-dm="1"]'),
        stageHost.querySelector('[data-s3-dm="2"]'),
      ],
      dots,
      slots,
      slotStates,
      fbOverlay: stageHost.querySelector('[data-v5-flashback-overlay]'),
      fbBadge: stageHost.querySelector('[data-s3-fb-badge]'),
      fbJoi: stageHost.querySelector('[data-s3-fb-joi]'),
      fbTitle: stageHost.querySelector('[data-s3-fb-title]'),
      fbQuote: stageHost.querySelector('[data-s3-fb-quote]'),
      fbDms: [
        stageHost.querySelector('[data-s3-fb-dm-0]'),
        stageHost.querySelector('[data-s3-fb-dm-1]'),
        stageHost.querySelector('[data-s3-fb-dm-2]'),
      ],
      fbBar: stageHost.querySelector('[data-s3-fb-bar]'),
      victoryToast: stageHost.querySelector('[data-v5-victory-toast]'),
      victorySub: stageHost.querySelector('[data-s3-victory-sub]'),
      vicDmg: stageHost.querySelector('[data-s3-vic-dmg]'),
      vicCombo: stageHost.querySelector('[data-s3-vic-combo]'),
      vicPace: stageHost.querySelector('[data-s3-vic-pace]'),
      vicMvpImg: stageHost.querySelector('[data-s3-vic-mvp-img]'),
      vicMvpName: stageHost.querySelector('[data-s3-vic-mvp-name]'),
      vicMvpQuote: stageHost.querySelector('[data-s3-vic-mvp-quote]'),
      vicMvpDmg: stageHost.querySelector('[data-s3-vic-mvp-dmg]'),
      pauseBtn: stageHost.querySelector('[data-s3-pause-btn]'),
      dockPauseBtn: stageHost.querySelector('[data-s3-dock-pause]'),
      speed1Btn: stageHost.querySelector('[data-battle-speed="1"]'),
      speed2Btn: stageHost.querySelector('[data-battle-speed="2"]'),
    };
  }

  function preloadS3Images(): void {
    preloadCoreV5Assets();
    preloadCardArtUrls(game.formation);
  }

  function updateS3Hp(hp: number): void {
    if (!s3Refs) return;
    const maxHp = Math.max(1, game.currentBoss.maxHp);
    const ratio = Math.max(0, Math.min(1, hp / maxHp));
    if (s3Refs.hpFill) {
      s3Refs.hpFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (s3Refs.hpTrail) {
      s3Refs.hpTrail.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (s3Refs.hpText) {
      s3Refs.hpText.textContent = `${hp}/${maxHp}`;
    }
    if (s3Refs.totalDmgEl) {
      s3Refs.totalDmgEl.textContent = String(Math.max(0, maxHp - hp));
    }
    if (
      !s3ArmorBroken &&
      game.currentBoss.armorThreshold !== null &&
      hp <= game.currentBoss.armorThreshold &&
      s3Refs.armorTag
    ) {
      s3ArmorBroken = true;
      s3Refs.armorTag.textContent = '✦ 护甲已碎';
      s3Refs.armorTag.classList.add('is-broken');
    }
  }

  function setS3ZxPose(pose: 'battle_idle' | 'battle_cast' | 'battle_guard'): void {
    const stack = s3Refs?.zxImg;
    if (!stack) return;
    if (stack.dataset.v5ZhouxinPose !== pose) {
      stack.dataset.v5ZhouxinPose = pose;
    }
  }

  function setS3BossPose(pose: 'idle' | 'telegraphed' | 'hit' | 'defeated'): void {
    const img = s3Refs?.bossImg;
    if (!img) return;
    if (img.dataset.bossPose !== pose) {
      img.dataset.bossPose = pose;
    }
  }

  function popS3Damage(dmg: number, vfxCode: string): void {
    if (!s3Refs) return;
    if (s3Refs.vfxLayer) {
      s3Refs.vfxLayer.dataset.v5Vfx = vfxCode;
    }
    if (s3Refs.dmgPill && dmg > 0) {
      s3PopToggle = !s3PopToggle;
      s3Refs.dmgPill.textContent = `-${dmg}`;
      s3Refs.dmgPill.className = s3PopToggle ? 'v5-s3-dmg-pill is-pop-a' : 'v5-s3-dmg-pill is-pop-b';
    }
  }

  function hideS3Cutin(): void {
    s3CutinActive = false;
    if (s3Refs?.fbOverlay) {
      s3Refs.fbOverlay.dataset.v5FlashbackActive = 'false';
      s3Refs.fbOverlay.setAttribute('aria-hidden', 'true');
    }
    if (s3Refs?.fbJoi) {
      s3Refs.fbJoi.removeAttribute('data-v5-character');
    }
  }

  function revealS3VictoryToast(): void {
    if (!s3Refs || s3VictoryToastShown) return;
    clearTimers();
    hideS3Cutin();
    if (s3Refs.fbOverlay) {
      s3Refs.fbOverlay.style.transition = 'none';
      s3Refs.fbOverlay.style.opacity = '0';
      s3Refs.fbOverlay.style.visibility = 'hidden';
    }
    if (s3Refs.vfxLayer) {
      s3Refs.vfxLayer.dataset.v5Vfx = '';
    }
    s3VictoryToastShown = true;
    const res = game.lastResult;
    setS3BossPose('defeated');
    setS3ZxPose('battle_idle');
    audio.playPhoneNotify();
    if (s3Refs.victorySub && res) {
      s3Refs.victorySub.textContent = `带着昨晚直播间的回忆能量，今天也顺利克服第 ${game.floor} 层！`;
    }
    if (res) {
      if (s3Refs.vicDmg) s3Refs.vicDmg.textContent = String(res.totalDmg);
      const peakCombo = Math.max(
        1,
        res.finalState.combo,
        ...res.trace.map((t) => Math.max(t.effCombo, t.comboAfter))
      );
      if (s3Refs.vicCombo) s3Refs.vicCombo.textContent = `×${peakCombo.toFixed(2)}`;
      if (s3Refs.vicPace) s3Refs.vicPace.textContent = `第 ${res.killRound || 2} 轮破局`;
      const bestSlot = res.trace.slice().sort((a, b) => b.slotTotalDamage - a.slotTotalDamage)[0];
      const mvpCard = bestSlot ? BATTLE_CARD_BY_ID[bestSlot.cardId] : BATTLE_CARD_BY_ID[game.formation[0]];
      if (mvpCard) {
        const upg = game.upgrades[mvpCard.id] || 0;
        if (s3Refs.vicMvpName) s3Refs.vicMvpName.textContent = `${mvpCard.fullTitle}${upg > 0 ? ' ★+8' : ''}`;
        if (s3Refs.vicMvpQuote) s3Refs.vicMvpQuote.textContent = `“${mvpCard.verbatim_quote.slice(0, 20)}”`;
        if (s3Refs.vicMvpDmg && bestSlot) s3Refs.vicMvpDmg.textContent = `单槽爆发 ${bestSlot.slotTotalDamage}`;
        if (s3Refs.vicMvpImg) {
          s3Refs.vicMvpImg.src = getCardArtUrl(mvpCard.id);
        }
      }
    }
    if (s3Refs.zxImg) {
      s3Refs.zxImg.removeAttribute('data-v5-character');
      s3Refs.zxImg.style.visibility = 'hidden';
    }
    const toastZx = appRoot.querySelector<HTMLElement>('.v5-vic-zx-cheer');
    if (toastZx) {
      toastZx.setAttribute('data-v5-character', 'zhouxin');
    }
    if (s3Refs.victoryToast) {
      s3Refs.victoryToast.dataset.v5VictoryToast = 'true';
      s3Refs.victoryToast.setAttribute('aria-hidden', 'false');
    }
  }

  function finishBattleAndTransition(): void {
    clearTimers();
    hideS3Cutin();
    s3Refs = null;
    game = completeNightBattle(game);
    if (game.lastResult?.win) {
      audio.playVictory();
      profile = {
        ...profile,
        highestFloor: Math.max(profile.highestFloor, game.floor),
        savedRun: game,
      };
      saveV5Profile(profile);
    } else {
      audio.playDefeat();
      persistRun(true);
    }
    victoryCopyState = 'idle';
    transitionScreen(() => {});
  }

  function shouldShowFlashback(triggers: readonly string[]): boolean {
    const mode = profile.settings.flashbackMode;
    if (mode === 'off') return false;
    if (mode === 'compact') {
      return (
        triggers.includes('high_rarity_card') ||
        triggers.includes('upgraded_card') ||
        triggers.includes('lethal_blow')
      );
    }
    return true;
  }

  function getSpeedFactor(): number {
    if (profile.settings.reducedMotion) return 0.30;
    return speed === 2 ? 0.46 : 1;
  }

  function scheduleS3Next(delayMs: number): void {
    if (playbackTimerId !== null) {
      window.clearTimeout(playbackTimerId);
      playbackTimerId = null;
    }
    if (s3Paused || s3PausedByModal || game.phase !== 'battle' || atHome || atCodex) return;
    playbackTimerId = window.setTimeout(() => {
      playbackTimerId = null;
      stepS3Playback();
    }, Math.max(16, delayMs));
  }

  function stepS3Playback(): void {
    if (s3Paused || s3PausedByModal || game.phase !== 'battle' || !game.lastResult) return;
    const events = game.lastResult.events;
    if (s3EventIdx >= events.length) {
      if (game.lastResult.win) {
        revealS3VictoryToast();
      } else {
        finishBattleAndTransition();
      }
      return;
    }

    const ev = events[s3EventIdx];
    s3EventIdx += 1;
    const f = getSpeedFactor();
    let delayMs = Math.round(160 * f);

    switch (ev.type) {
      case 'round_start': {
        if (s3Refs?.roundPill) {
          s3Refs.roundPill.textContent = `第 ${game.floor} 层 · 第 ${ev.round} / 2 轮`;
        }
        s3Refs?.slots.forEach((sl, idx) => {
          sl.classList.remove('is-active', 'is-done', 'is-echo-target');
          const st = s3Refs?.slotStates[idx];
          if (st) st.textContent = '•••';
        });
        s3Refs?.dots.forEach((d, idx) => {
          d.classList.toggle('is-done', false);
          d.classList.toggle('is-current', idx === 0);
        });
        if (s3Refs?.warnLine) {
          s3Refs.warnLine.dataset.active = 'false';
          s3Refs.warnLine.classList.remove('is-blocked');
        }
        setS3ZxPose('battle_idle');
        setS3BossPose('idle');
        delayMs = Math.round(360 * f);
        break;
      }
      case 'slot_start': {
        const activeIdx = ev.slot - 1;
        const slotCard = BATTLE_CARD_BY_ID[ev.cardId];
        if (slotCard) audio.playCardCast(slotCard, activeIdx);
        else audio.playSlotActivate();
        s3ActiveCardId = ev.cardId;
        s3Refs?.slots.forEach((el, idx) => {
          el.classList.toggle('is-active', idx === activeIdx);
          if (idx < activeIdx) el.classList.add('is-done');
          el.classList.remove('is-echo-target');
          const st = s3Refs?.slotStates[idx];
          if (st) st.textContent = idx < activeIdx ? '✓已发' : idx === activeIdx ? '▸发射中' : '•••';
        });
        s3Refs?.dots.forEach((d, idx) => {
          d.classList.toggle('is-done', idx < activeIdx);
          d.classList.toggle('is-current', idx === activeIdx);
        });
        if (s3Refs?.capTitle && slotCard) {
          s3Refs.capTitle.textContent = `▸ #${ev.slot} ${slotCard.shortName}`;
        }
        if (s3Refs?.capBadge && slotCard) {
          s3Refs.capBadge.textContent = slotCard.rarity === 'high' ? '★ 珍藏回忆发动' : '✦ 回忆能量发动';
          s3Refs.capBadge.classList.remove('is-fb');
        }
        if (s3Refs?.capQuote && slotCard) {
          const idxDot = slotCard.verbatim_quote.search(/[，。？！；\n]/);
          const snippet = idxDot >= 4 && idxDot <= 22 ? slotCard.verbatim_quote.slice(0, idxDot) : slotCard.verbatim_quote.slice(0, 22);
          s3Refs.capQuote.textContent = `“${snippet}”`;
        }
        if (s3Refs?.capEffect && slotCard) {
          s3Refs.capEffect.textContent = slotCard.effectShort;
        }
        if (s3Refs?.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[ev.moodBefore];
        if (s3Refs?.moodLeds) s3Refs.moodLeds.dataset.mood = ev.moodBefore;
        if (s3Refs?.comboEl) s3Refs.comboEl.textContent = `×${ev.effCombo.toFixed(2)}`;
        if (s3Refs?.carryEl) s3Refs.carryEl.textContent = `${ev.carryDmgBefore}`;
        setS3ZxPose('battle_idle');
        setS3BossPose('idle');
        if (slotCard) {
          s3Refs?.vfxCtrl?.playSlotCast(slotCard, activeIdx, f);
        }
        delayMs = Math.round(540 * f);
        break;
      }
      case 'boss1_suppress': {
        audio.playBossSuppress();
        setS3BossPose('telegraphed');
        if (s3Refs?.warnLine) {
          s3Refs.warnLine.textContent = '✦ 早八冷气压压制：首槽基础 ×0.7';
          s3Refs.warnLine.dataset.active = 'true';
          s3Refs.warnLine.classList.remove('is-blocked');
        }
        s3Refs?.vfxCtrl?.playBossDisruption(game.currentBoss.bossId, 'suppress', 0, f);
        delayMs = Math.round(520 * f);
        break;
      }
      case 'main_attack': {
        const card = BATTLE_CARD_BY_ID[ev.cardId];
        if (card) {
          audio.playCardAttack(card, { dmg: ev.dmg, highlight: ev.highlight, suppressed: Boolean(ev.suppressed) });
        } else {
          audio.playHit(ev.highlight);
        }
        setS3ZxPose('battle_cast');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        const l2 =
          ev.highlight || card?.rarity === 'high'
            ? card?.id === 'story_06' || card?.id === 'story_11' || card?.id === 'story_15' || card?.id === 'story_20' || card?.id === 'story_19'
              ? `l2-${card.id}`
              : 'l2-high'
            : `l1-${card?.archetype || 'barrage'}`;
        if (card) {
          s3Refs?.vfxCtrl?.playMainAttack(card, ev.dmg, ev.highlight, ev.suppressed, f);
        }
        popS3Damage(ev.dmg, l2);
        delayMs = Math.round(820 * f);
        break;
      }
      case 'armor_shatter': {
        audio.playArmorShatter();
        if (s3Refs?.armorTag) {
          s3ArmorBroken = true;
          s3Refs.armorTag.textContent = '✦ 护甲已碎';
          s3Refs.armorTag.classList.add('is-broken');
        }
        s3Refs?.vfxCtrl?.playArmorShatter(f);
        popS3Damage(0, 'l2-high');
        delayMs = Math.round(620 * f);
        break;
      }
      case 'danmaku_burst': {
        if (s3Refs) {
          s3Refs.dmPills.forEach((pill, i) => {
            if (!pill) return;
            const dm = ev.danmaku[i];
            if (dm) {
              pill.textContent = `弹幕：${dm.text}`;
              pill.dataset.active = 'true';
            } else {
              pill.textContent = '';
              pill.dataset.active = 'false';
            }
          });
        }
        delayMs = Math.round(240 * f);
        break;
      }
      case 'barrage_hit': {
        const bCard = BATTLE_CARD_BY_ID[ev.cardId];
        audio.playBarrageVolley({
          hitsCount: ev.hitsCount,
          barrageTotal: ev.barrageHitsTotal,
          fromDevice02: Boolean(ev.fromDevice02),
          cardId: ev.cardId,
        });
        setS3ZxPose('battle_cast');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        if (s3Refs?.barrageEl) s3Refs.barrageEl.textContent = String(ev.barrageHitsTotal);
        if (s3Refs?.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[ev.moodAfter];
        if (bCard) {
          s3Refs?.vfxCtrl?.playBarrageVolley(bCard, ev.hitsCount, ev.totalDmg, Boolean(ev.fromDevice02), f);
        }
        popS3Damage(ev.totalDmg, ev.fromDevice02 ? 'l2-dev_02' : 'l1-barrage');
        delayMs = Math.round(640 * f);
        break;
      }
      case 'mood_shift': {
        if (s3Refs?.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[ev.mood];
        if (s3Refs?.moodLeds) s3Refs.moodLeds.dataset.mood = ev.mood;
        if (s3Refs?.comboEl) s3Refs.comboEl.textContent = `×${ev.combo.toFixed(2)}`;
        if (s3Refs?.carryEl) s3Refs.carryEl.textContent = `${ev.carryDmg}`;
        delayMs = Math.round(200 * f);
        break;
      }
      case 'shield_change': {
        audio.playShieldGain();
        setS3ZxPose('battle_guard');
        if (s3Refs?.shieldsEl) s3Refs.shieldsEl.textContent = String(ev.shieldsAfter);
        if (s3Refs?.vfxLayer) s3Refs.vfxLayer.dataset.v5Vfx = 'l1-guard';
        s3Refs?.vfxCtrl?.updateShieldOrbit(ev.shieldsAfter, f);
        delayMs = Math.round(440 * f);
        break;
      }
      case 'guard_pierce': {
        const gCard = s3ActiveCardId ? BATTLE_CARD_BY_ID[s3ActiveCardId] : undefined;
        audio.playGuardPierce(ev.dmg);
        setS3ZxPose('battle_guard');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        s3Refs?.vfxCtrl?.playGuardAttack(gCard, 'pierce', 1, ev.dmg, f);
        popS3Damage(ev.dmg, 'l1-guard');
        delayMs = Math.round(600 * f);
        break;
      }
      case 'guard_burst': {
        const gCard = s3ActiveCardId ? BATTLE_CARD_BY_ID[s3ActiveCardId] : undefined;
        audio.playGuardBurst(ev.consumedStacks);
        setS3ZxPose('battle_cast');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        if (s3Refs?.shieldsEl) s3Refs.shieldsEl.textContent = String(ev.shieldsAfter);
        if (s3Refs?.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[ev.moodAfter];
        s3Refs?.vfxCtrl?.updateShieldOrbit(ev.shieldsAfter, f);
        s3Refs?.vfxCtrl?.playGuardAttack(gCard, 'burst', ev.consumedStacks, ev.burstDmg + ev.deviceDmg, f);
        popS3Damage(ev.burstDmg + ev.deviceDmg, 'l2-story_20');
        delayMs = Math.round(840 * f);
        break;
      }
      case 'echo_retrigger': {
        const srcCard = BATTLE_CARD_BY_ID[ev.sourceCardId];
        const tgtCard = BATTLE_CARD_BY_ID[ev.targetCardId];
        audio.playEchoRetrigger();
        setS3ZxPose('battle_cast');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        if (s3Refs?.echoEl) s3Refs.echoEl.textContent = String(ev.echoCountTotal);
        const tIdx = ev.targetSlot - 1;
        s3Refs?.slots[tIdx]?.classList.add('is-echo-target');
        if (srcCard && tgtCard) {
          s3Refs?.vfxCtrl?.playEchoRetrigger(srcCard, tgtCard, tIdx, ev.dmg, false, f);
        }
        popS3Damage(ev.dmg, 'l1-echo');
        delayMs = Math.round(700 * f);
        break;
      }
      case 'echo_finisher': {
        const srcCard = s3ActiveCardId ? BATTLE_CARD_BY_ID[s3ActiveCardId] : BATTLE_CARD_BY_ID[game.formation[5]];
        audio.playFinisherDouble();
        setS3ZxPose('battle_cast');
        setS3BossPose(ev.bossHpAfter <= 0 ? 'defeated' : 'hit');
        updateS3Hp(ev.bossHpAfter);
        if (srcCard) {
          s3Refs?.vfxCtrl?.playEchoRetrigger(srcCard, srcCard, 5, ev.dmg, true, f);
        }
        popS3Damage(ev.dmg, 'l2-story_15');
        delayMs = Math.round(860 * f);
        break;
      }
      case 'boss_warning': {
        audio.playBossWarning(ev.bossId);
        setS3BossPose('telegraphed');
        if (s3Refs?.warnLine) {
          s3Refs.warnLine.textContent = ev.text;
          s3Refs.warnLine.dataset.active = 'true';
          s3Refs.warnLine.classList.remove('is-blocked');
        }
        s3Refs?.vfxCtrl?.playBossDisruption(ev.bossId, 'warning', 0, f);
        delayMs = Math.round(560 * f);
        break;
      }
      case 'boss_shield_block': {
        audio.playGuardReflect();
        setS3ZxPose('battle_guard');
        updateS3Hp(ev.bossHpAfter);
        if (s3Refs?.shieldsEl) s3Refs.shieldsEl.textContent = String(ev.shieldsAfter);
        if (s3Refs?.comboEl) s3Refs.comboEl.textContent = `×${ev.comboAfter.toFixed(2)}`;
        if (s3Refs?.warnLine) {
          s3Refs.warnLine.textContent = `◆ 水瓶盾挡住干扰！${ev.reflectDmg > 0 ? `反震 ${ev.reflectDmg}` : ''}`;
          s3Refs.warnLine.dataset.active = 'true';
          s3Refs.warnLine.classList.add('is-blocked');
        }
        s3Refs?.vfxCtrl?.updateShieldOrbit(ev.shieldsAfter, f);
        s3Refs?.vfxCtrl?.playBossDisruption(ev.bossId, 'blocked', ev.reflectDmg, f);
        if (ev.reflectDmg > 0) popS3Damage(ev.reflectDmg, 'l2-story_19');
        delayMs = Math.round(640 * f);
        break;
      }
      case 'boss_disruption_hit': {
        audio.playBossDisruptionHit(ev.bossId);
        if (s3Refs?.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[ev.moodAfter];
        if (s3Refs?.comboEl) s3Refs.comboEl.textContent = `×${ev.comboAfter.toFixed(2)}`;
        if (s3Refs?.warnLine) {
          s3Refs.warnLine.textContent = ev.text;
          s3Refs.warnLine.dataset.active = 'true';
          s3Refs.warnLine.classList.remove('is-blocked');
        }
        s3Refs?.vfxCtrl?.playBossDisruption(ev.bossId, 'hit', 0, f);
        delayMs = Math.round(580 * f);
        break;
      }
      case 'flashback_cutin': {
        if (!shouldShowFlashback(ev.triggers) || !s3Refs?.fbOverlay) {
          scheduleS3Next(16);
          return;
        }
        const card = BATTLE_CARD_BY_ID[ev.cardId];
        audio.playFlashbackCutin();
        s3CutinActive = true;
        if (s3Refs.fbBadge) {
          const primaryTrigger = ev.triggers[0] || 'high_rarity_card';
          s3Refs.fbBadge.textContent = FLASHBACK_TRIGGER_LABEL[primaryTrigger] || '22:00 高光';
        }
        if (s3Refs.fbJoi) {
          s3Refs.fbJoi.setAttribute('data-v5-character', 'joi');
          if (s3Refs.fbJoi.dataset.loadedSkin !== profile.settings.skin) {
            s3Refs.fbJoi.dataset.loadedSkin = profile.settings.skin;
            s3Refs.fbJoi.src = getJoiSpriteUrl(profile.settings.skin, 'bust_happy');
          }
        }
        if (s3Refs.fbTitle) {
          s3Refs.fbTitle.textContent = card ? `《${card.shortName}》 · ${card.roleLabel}` : ev.cardId;
        }
        if (s3Refs.fbQuote) {
          s3Refs.fbQuote.textContent = `“${getContiguousQuoteExcerpt(ev.verbatimSnippet, 22)}”`;
        }
        if (s3Refs.capBadge) {
          s3Refs.capBadge.textContent = '✦ 已触发回忆闪回';
          s3Refs.capBadge.classList.add('is-fb');
        }
        s3Refs.fbDms.forEach((el, idx) => {
          if (el) el.textContent = `弹幕：${ev.danmaku3[idx] || ''}`;
        });
        s3Refs.fbOverlay.dataset.v5FlashbackActive = 'true';
        s3Refs.fbOverlay.setAttribute('aria-hidden', 'false');

        const holdMs = profile.settings.reducedMotion ? 900 : speed === 2 ? 1350 : 2600;
        if (s3Refs.fbBar && !profile.settings.reducedMotion && typeof s3Refs.fbBar.animate === 'function') {
          s3Refs.fbBar.animate(
            [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
            { duration: holdMs, easing: 'linear' }
          );
        }
        if (cutinTimerId !== null) window.clearTimeout(cutinTimerId);
        cutinTimerId = window.setTimeout(() => {
          cutinTimerId = null;
          hideS3Cutin();
          scheduleS3Next(Math.round(220 * getSpeedFactor()));
        }, holdMs);
        return;
      }
      case 'round_carry': {
        if (s3Refs?.carryEl) s3Refs.carryEl.textContent = `${ev.carryDmg}`;
        if (s3Refs?.dmPills) {
          s3Refs.dmPills.forEach((p) => {
            if (p) p.dataset.active = 'false';
          });
        }
        delayMs = Math.round(360 * f);
        break;
      }
      case 'battle_end': {
        if (ev.win) {
          revealS3VictoryToast();
          return;
        }
        scheduleS3Next(Math.round(420 * f));
        return;
      }
      default: {
        delayMs = Math.round(80 * f);
        break;
      }
    }

    scheduleS3Next(delayMs);
  }

  function startBattlePlayback(): void {
    clearTimers();
    s3EventIdx = 0;
    s3Paused = false;
    s3PausedByModal = false;
    s3CutinActive = false;
    s3VictoryToastShown = false;
    s3PopToggle = false;
    s3ArmorBroken = false;
    transitionScreen(() => {
      atHome = false;
      atCodex = false;
      inWorkshop = false;
    });
    s3Refs = bindS3DomRefs();
    preloadS3Images();
    scheduleS3Next(profile.settings.reducedMotion ? 120 : 940);
  }

  function applyOrderedReorderWithFlip(selector: string, srcIdx: number, dstIdx: number): void {
    audio.playSwap();
    motionDirector?.flipReorder(
      appRoot,
      selector,
      (el) => el.dataset.battleCardId,
      () => {
        keyboardGrabSlot = null;
        workshopFocusIdx = dstIdx;
        game = moveRunSlot(game, srcIdx, dstIdx);
        persistRun(true);
        render();
      }
    );
  }

  function stepWorkshopFocus(delta: -1 | 1): void {
    audio.playCarouselStep();
    workshopFocusIdx = (workshopFocusIdx + (delta > 0 ? 1 : 5)) % 6;
    render();
    if (!profile.settings.reducedMotion) {
      const hero = appRoot.querySelector<HTMLElement>('.v5-luxury-hero-card');
      if (hero && typeof hero.animate === 'function') {
        const startX = delta > 0 ? 48 : -48;
        hero.animate(
          [
            { transform: `translate3d(${startX}px, 0, 0) scale(0.95)`, opacity: 0.55 },
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
          ],
          { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
      appRoot.querySelectorAll<HTMLElement>('.v5-ws-peek').forEach((peek) => {
        if (typeof peek.animate !== 'function') return;
        const rot = peek.classList.contains('is-left') ? '-7deg' : '7deg';
        const sx = delta > 0 ? 22 : -22;
        peek.animate(
          [
            { transform: `translate3d(${sx}px, 0, 0) rotate(${rot}) scale(0.94)`, opacity: 0.32 },
            { transform: `translate3d(0, 0, 0) rotate(${rot}) scale(1)`, opacity: 0.56 },
          ],
          { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      });
    }
  }

  // Drag Controller #1: S2-B 6-Slot Workshop 1D Rail Drag-Reorder (6px tap -> open detail; horizontal drift safe!)
  const abortWorkshopDrag = attachZeroThrashDrag<number>({
    root: appRoot,
    sourceSelector: '[data-v5-workshop-slot]',
    dropSelector: '[data-v5-workshop-slot]',
    mode: 'rail-1d',
    readSourceData: (el) => {
      const idx = Number.parseInt(el.dataset.v5WorkshopSlot || '', 10);
      return Number.isInteger(idx) && idx >= 0 && idx <= 5 ? idx : null;
    },
    readDropData: (el) => {
      const idx = Number.parseInt(el.dataset.v5WorkshopSlot || '', 10);
      return Number.isInteger(idx) && idx >= 0 && idx <= 5 ? idx : null;
    },
    getGhostLabel: (_el, idx) => {
      const cid = game.formation[idx];
      return `#${idx + 1} ${BATTLE_CARD_BY_ID[cid]?.shortName || ''}`;
    },
    onTap: (el, idx) => {
      audio.playTap();
      workshopFocusIdx = idx;
      const cid = game.formation[idx];
      returnFocusSelector = el.dataset.focusKey ? `[data-focus-key="${el.dataset.focusKey}"]` : null;
      modal = { kind: 'detail', cardId: cid };
      render();
    },
    onDrop: (srcIdx, dstIdx) => {
      if (srcIdx === dstIdx) return;
      applyOrderedReorderWithFlip('[data-v5-workshop-slot]', srcIdx, dstIdx);
    },
    signal,
  });

  // Drag Controller #1B: S2-A Lobby 3x2 Deck Direct Drag-Reorder (6px tap -> open Workshop at card; drag -> reorder!)
  const abortLobbyDrag = attachZeroThrashDrag<number>({
    root: appRoot,
    sourceSelector: '[data-v5-lobby-slot]',
    dropSelector: '[data-v5-lobby-slot]',
    mode: 'grid-2d',
    readSourceData: (el) => {
      const idx = Number.parseInt(el.dataset.v5LobbySlot || '', 10);
      return Number.isInteger(idx) && idx >= 0 && idx <= 5 ? idx : null;
    },
    readDropData: (el) => {
      const idx = Number.parseInt(el.dataset.v5LobbySlot || '', 10);
      return Number.isInteger(idx) && idx >= 0 && idx <= 5 ? idx : null;
    },
    getGhostLabel: (_el, idx) => {
      const cid = game.formation[idx];
      return `#${idx + 1} ${BATTLE_CARD_BY_ID[cid]?.shortName || ''}`;
    },
    onTap: (_el, idx) => {
      audio.playTap();
      keyboardGrabSlot = null;
      workshopFocusIdx = idx;
      workshopEntryFormation = [...game.formation];
      transitionScreen(() => {
        inWorkshop = true;
      });
    },
    onDrop: (srcIdx, dstIdx) => {
      if (srcIdx === dstIdx) return;
      applyOrderedReorderWithFlip('[data-v5-lobby-slot]', srcIdx, dstIdx);
    },
    signal,
  });

  // Swipe Controller: S2 Workshop Hero Card Horizontal Finger Swipe
  const abortWorkshopSwipe = attachHorizontalSwipeCarousel({
    root: appRoot,
    carouselSelector: '[data-v5-ws-carousel]',
    stageSelector: '[data-v5-ws-swipe-stage]',
    onStep: (delta) => {
      stepWorkshopFocus(delta);
    },
    onTapHero: () => {
      const cid = game.formation[Math.max(0, Math.min(5, workshopFocusIdx))];
      if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
      audio.playTap();
      returnFocusSelector = '[data-focus-key="s2b-hero-detail"]';
      modal = { kind: 'detail', cardId: cid };
      render();
    },
    signal,
  });

  // Drag Controller #2: S4 Candidate Offer -> Hand Slot (6px tap threshold -> tap opens detail ONLY!)
  const abortSupplyDrag = attachZeroThrashDrag<string>({
    root: appRoot,
    sourceSelector: '[data-v5-draft-offer]',
    dropSelector: '[data-v5-draft-slot]',
    mode: 'offer-to-slot',
    readSourceData: (el) => el.dataset.v5DraftOffer || null,
    readDropData: (el) => el.dataset.v5DraftSlot || null,
    getGhostLabel: (_el, cid) => `⇄ ${BATTLE_CARD_BY_ID[cid]?.shortName || ''}`,
    onTap: (el, cid) => {
      audio.playTap();
      returnFocusSelector = el.dataset.focusKey ? `[data-focus-key="${el.dataset.focusKey}"]` : null;
      modal = { kind: 'detail', cardId: cid, allowSwapSelect: true };
      render();
    },
    onDrop: (offerCid, slotStr) => {
      const slotIdx = Number.parseInt(slotStr, 10);
      if (!BATTLE_CARD_BY_ID[offerCid] || !Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx > 5) return;
      audio.playSwap();
      draftMode = 'swap';
      draftOfferCardId = offerCid;
      draftReplaceSlotIdx = slotIdx;
      render();
    },
    signal,
  });

  appRoot.addEventListener(
    'input',
    (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      const v5Input = target.getAttribute('data-v5-input');
      if (v5Input === 'bgm-volume' || v5Input === 'sfx-volume') {
        const val = Math.max(0, Math.min(100, Number((target as HTMLInputElement).value) || 0));
        profile = {
          ...profile,
          settings: {
            ...profile.settings,
            bgmVolume: v5Input === 'bgm-volume' ? val : profile.settings.bgmVolume,
            sfxVolume: v5Input === 'sfx-volume' ? val : profile.settings.sfxVolume,
          },
        };
        saveV5Profile(profile);
        audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);
        const span =
          v5Input === 'bgm-volume'
            ? appRoot.querySelector<HTMLElement>('[data-v5-bgm-val]')
            : appRoot.querySelector<HTMLElement>('[data-v5-sfx-val]');
        if (span) {
          span.textContent = `${val}%`;
        }
      }
    },
    { signal }
  );

  document.addEventListener(
    'keydown',
    (ev) => {
      if (!appRoot.isConnected) return;
      if (ev.key === 'Escape') {
        if (modal) {
          ev.preventDefault();
          const prevFocus = returnFocusSelector;
          modal = null;
          returnFocusSelector = null;
          renderModalOnly();
          if (!modal && game.phase === 'battle' && !atHome && !atCodex && s3PausedByModal) {
            s3PausedByModal = false;
            if (!s3CutinActive && !s3VictoryToastShown) scheduleS3Next(100);
          }
          if (!modal) focusSelector(prevFocus);
          return;
        }
        if (game.phase === 'prep' && inWorkshop && keyboardGrabSlot !== null) {
          ev.preventDefault();
          keyboardGrabSlot = null;
          render();
          return;
        }
        if (game.phase === 'post_floor_supply' && (draftOfferCardId !== null || draftReplaceSlotIdx !== null)) {
          ev.preventDefault();
          draftOfferCardId = null;
          draftReplaceSlotIdx = null;
          render();
          return;
        }
      }

      const target = ev.target as HTMLElement | null;
      if (!target || modal) return;

      // S2-B Keyboard Navigation & Grab/Arrow Swap
      const workshopEl = target.closest<HTMLElement>('[data-v5-workshop-slot]');
      if (workshopEl && game.phase === 'prep' && inWorkshop) {
        const idx = Number.parseInt(workshopEl.dataset.v5WorkshopSlot || '', 10);
        if (!Number.isInteger(idx)) return;
        if (ev.key === ' ' || ev.key === 'Spacebar') {
          ev.preventDefault();
          audio.playTap();
          keyboardGrabSlot = keyboardGrabSlot === idx ? null : idx;
          render();
          focusSelector(`[data-v5-workshop-slot="${idx}"]`);
          return;
        }
        if (ev.key === 'Enter') {
          ev.preventDefault();
          if (keyboardGrabSlot !== null) {
            if (keyboardGrabSlot !== idx) {
              audio.playSwap();
              game = swapRunSlots(game, keyboardGrabSlot, idx);
              persistRun(true);
            }
            keyboardGrabSlot = null;
            render();
            focusSelector(`[data-v5-workshop-slot="${idx}"]`);
          } else {
            audio.playTap();
            modal = { kind: 'detail', cardId: game.formation[idx] };
            returnFocusSelector = `[data-v5-workshop-slot="${idx}"]`;
            render();
          }
          return;
        }
        if (
          (keyboardGrabSlot === idx || ev.shiftKey) &&
          (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown')
        ) {
          ev.preventDefault();
          let nextIdx = idx;
          if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') && idx > 0) nextIdx = idx - 1;
          else if ((ev.key === 'ArrowRight' || ev.key === 'ArrowDown') && idx < 5) nextIdx = idx + 1;
          if (nextIdx !== idx) {
            audio.playSwap();
            motionDirector?.flipReorder(
              appRoot,
              '[data-v5-workshop-slot]',
              (el) => el.dataset.battleCardId,
              () => {
                game = swapRunSlots(game, idx, nextIdx);
                keyboardGrabSlot = keyboardGrabSlot !== null ? nextIdx : null;
                workshopFocusIdx = nextIdx;
                persistRun(true);
                render();
              }
            );
            focusSelector(`[data-v5-workshop-slot="${nextIdx}"]`);
          }
          return;
        }
      }

      // S4 Keyboard A11y Swap: Tab -> Offer (Enter selects offer) -> Tab -> Hand Slot (Enter assigns slot)
      const offerBtn = target.closest<HTMLElement>('[data-v5-draft-offer]');
      if (offerBtn && game.phase === 'post_floor_supply' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        const cid = offerBtn.dataset.v5DraftOffer || '';
        if (BATTLE_CARD_BY_ID[cid]) {
          audio.playTap();
          draftMode = 'swap';
          draftOfferCardId = draftOfferCardId === cid ? null : cid;
          render();
          focusSelector(`[data-v5-draft-offer="${cid}"]`);
        }
        return;
      }

      const handBtn = target.closest<HTMLElement>('[data-v5-draft-slot]');
      if (handBtn && game.phase === 'post_floor_supply' && (ev.key === 'Enter' || ev.key === ' ')) {
        ev.preventDefault();
        const idx = Number.parseInt(handBtn.dataset.v5DraftSlot || '', 10);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 5) {
          audio.playTap();
          draftReplaceSlotIdx = draftReplaceSlotIdx === idx ? null : idx;
          render();
          focusSelector(`[data-v5-draft-slot="${idx}"]`);
        }
      }
    },
    { signal }
  );

    appRoot.addEventListener(
      'click',
      async (ev) => {
        const target = ev.target as HTMLElement | null;
        if (!target) return;

        const interactiveBtn = target.closest<HTMLElement>('button:not(:disabled), [role="button"]');
        if (interactiveBtn && target.closest('.battle-shell')) {
          motionDirector?.emitButtonBurst(interactiveBtn, ev.clientX, ev.clientY);
        }

      // S4 Hand Slot click (pointer detail=0 clicks should only act if offer pending; tap with no offer opens detail!)
      const draftSlotEl = target.closest<HTMLElement>('[data-v5-draft-slot]');
      if (draftSlotEl && game.phase === 'post_floor_supply' && draftMode === 'swap' && ev.detail > 0) {
        const idx = Number.parseInt(draftSlotEl.dataset.v5DraftSlot || '', 10);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 5) {
          audio.playTap();
          if (draftOfferCardId !== null) {
            draftReplaceSlotIdx = draftReplaceSlotIdx === idx ? null : idx;
            render();
          } else {
            returnFocusSelector = `[data-v5-draft-slot="${idx}"]`;
            modal = { kind: 'detail', cardId: game.formation[idx] };
            render();
          }
          return;
        }
      }

      if (target.closest('[data-v5-github-link]')) {
        audio.playTap();
        return;
      }

      const actionEl = target.closest<HTMLElement>('[data-v5-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.v5Action || '';
      const inS3Battle = game.phase === 'battle' && !atHome && !atCodex;
      const syncModalOnly = () => {
        renderModalOnly();
      };
      const syncUi = () => {
        if (inS3Battle) renderModalOnly();
        else render();
      };
      audio.startBgm();

      if (action === 'close-modal-backdrop' && target !== actionEl) return;

      if (action === 'close-modal' || action === 'close-modal-backdrop') {
        audio.playModalClose();
        const prev = returnFocusSelector;
        modal = null;
        returnFocusSelector = null;
        renderModalOnly();
        if (inS3Battle && s3PausedByModal) {
          s3PausedByModal = false;
          if (!s3CutinActive && !s3VictoryToastShown) scheduleS3Next(100);
        }
        focusSelector(prev);
        return;
      }

      if (action === 'open-settings') {
        audio.playModalOpen();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        if (inS3Battle && !s3Paused && playbackTimerId !== null) {
          window.clearTimeout(playbackTimerId);
          playbackTimerId = null;
          s3PausedByModal = true;
        }
        modal = { kind: 'settings' };
        syncModalOnly();
        return;
      }

      if (action === 'open-howto') {
        audio.playModalOpen();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        modal = { kind: 'howto' };
        syncModalOnly();
        return;
      }

      if (action === 'open-boss-intel') {
        audio.playModalOpen();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        const bossId = (actionEl.dataset.bossId || 'boss_1') as BossId;
        const floor = Number.parseInt(actionEl.dataset.floor || '1', 10) || 1;
        if (inS3Battle && !s3Paused && playbackTimerId !== null) {
          window.clearTimeout(playbackTimerId);
          playbackTimerId = null;
          s3PausedByModal = true;
        }
        modal = { kind: 'boss_intel', bossId, floor };
        syncModalOnly();
        return;
      }

      if (action === 'open-detail') {
        audio.playModalOpen();
        const cid = actionEl.dataset.cardId;
        if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        modal = {
          kind: 'detail',
          cardId: cid,
          allowSwapSelect: actionEl.dataset.allowSwapSelect === 'true',
        };
        syncModalOnly();
        return;
      }

      if (action === 'open-device-detail') {
        audio.playModalOpen();
        const did = (actionEl.dataset.deviceId || '') as DeviceId;
        if (!did || !DEVICES[did]) return;
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        if (inS3Battle && !s3Paused && playbackTimerId !== null) {
          window.clearTimeout(playbackTimerId);
          playbackTimerId = null;
          s3PausedByModal = true;
        }
        modal = { kind: 'device_detail', deviceId: did };
        syncModalOnly();
        return;
      }

      if (action === 'arm-swap-from-detail') {
        const cid = actionEl.dataset.cardId;
        if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
        audio.playTap();
        draftMode = 'swap';
        draftOfferCardId = cid;
        modal = null;
        render();
        return;
      }

      if (action === 'copy-victory-report') {
        const devNames = game.devices.length > 0 ? game.devices.map((did) => DEVICES[did].name.replace(/（.*）/, '')).join(' / ') : '未装备';
        const report = [
          `《轴伊模拟器》现实爬塔第 ${game.floor} 层战报`,
          `累计输出 ${game.totalDmgRun} · 峰值倍率 ×${game.peakComboRun.toFixed(2)} · 22:00 闪回 ${game.totalFlashbacksRun} 次`,
          `卡组：${game.formation.map((cid) => BATTLE_CARD_BY_ID[cid].shortName).join(' / ')}`,
          `外设：${devNames}`,
          `祝你今晚也拥有温柔的 22:00 回忆 · ${BATTLE_GOODNIGHT_DANMAKU[0]}`,
        ].join('\n');
        try {
          if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('Clipboard unavailable');
          }
          await navigator.clipboard.writeText(report);
          victoryCopyState = 'copied';
        } catch {
          victoryCopyState = 'failed';
        }
        render();
        return;
      }

      if (action === 'poke-desk-orange') {
        audio.playTap();
        motionDirector?.playSpotlightPulse('gold');
        const orangeLines = [
          '橘皮微酸，今晚一起去爬塔吧 ♪',
          '刚擦亮的橘子，22:00 准时开播！',
          '点一下小橘，今晚手感稳稳的 ✨',
        ];
        const line = orangeLines[orangePokeIdx % orangeLines.length];
        orangePokeIdx += 1;
        const orangeSprite = actionEl.querySelector<HTMLElement>('.v5-px-orange-svg') || actionEl;
        if (
          !profile.settings.reducedMotion &&
          typeof orangeSprite.animate === 'function'
        ) {
          orangeSprite.animate(
            [
              { transform: 'translate3d(0, 2px, 0) scale(1)' },
              { transform: 'translate3d(0, -6px, 0) scale(1.16)', offset: 0.45 },
              { transform: 'translate3d(0, 2px, 0) scale(1)' },
            ],
            { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
        showS0ZhouxinBubble(line);
        scheduleS0IdleEasterEgg();
        return;
      }

      if (action === 'set-skin') {
        audio.playTabSwitch();
        const nextSkin = actionEl.dataset.v5SkinVal === 'flowers' ? 'flowers' : 'library';
        profile = { ...profile, settings: { ...profile.settings, skin: nextSkin } };
        saveV5Profile(profile);
        syncUi();
        motionDirector?.playSpotlightPulse(nextSkin === 'flowers' ? 'flowers' : 'gold');
        const joiEl = appRoot.querySelector<HTMLElement>('[data-v5-character="joi"]');
        if (joiEl && !profile.settings.reducedMotion && typeof joiEl.animate === 'function') {
          joiEl.animate(
            [
              { transform: 'translate3d(0, 6px, 0) scale(0.94)', opacity: 0.7 },
              { transform: 'translate3d(0, -2px, 0) scale(1.03)', opacity: 1, offset: 0.6 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            ],
            { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
        scheduleS0IdleEasterEgg();
        return;
      }

      if (action === 'toggle-high-refresh') {
        audio.playTap();
        profile = {
          ...profile,
          settings: { ...profile.settings, highRefresh: !profile.settings.highRefresh },
        };
        saveV5Profile(profile);
        syncUi();
        return;
      }

      if (action === 'toggle-reduced-motion') {
        audio.playTap();
        profile = {
          ...profile,
          settings: { ...profile.settings, reducedMotion: !profile.settings.reducedMotion },
        };
        saveV5Profile(profile);
        syncUi();
        return;
      }

      if (action === 'set-flashback-mode') {
        audio.playTap();
        const m = (actionEl.dataset.mode || 'highlight') as FlashbackPreference;
        profile = { ...profile, settings: { ...profile.settings, flashbackMode: m } };
        saveV5Profile(profile);
        syncUi();
        return;
      }

      if (action === 'toggle-mute') {
        const muted = audio.toggleMute();
        profile = { ...profile, settings: { ...profile.settings, muted } };
        saveV5Profile(profile);
        if (!muted) audio.startBgm();
        syncUi();
        return;
      }

      if (action === 'reset-profile') {
        audio.playTap();
        clearTimers();
        hideS3Cutin();
        s3Refs = null;
        profile = resetV5Profile();
        audio.setMuted(profile.settings.muted);
        audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);
        atHome = true;
        atCodex = false;
        inWorkshop = false;
        modal = null;
        render();
        return;
      }

      if (action === 'open-codex') {
        audio.playTap();
        transitionScreen(() => {
          atCodex = true;
          codexPage = 0;
        });
        return;
      }

      if (action === 'codex-tab') {
        audio.playTabSwitch();
        const t = actionEl.dataset.tab;
        codexTab = t === 'devices' ? 'devices' : t === 'bosses' ? 'bosses' : 'cards';
        codexPage = 0;
        render();
        motionDirector?.animateSubtreeCards(appRoot, '.v5-codex-card, .v5-codex-list-card', 'deal');
        return;
      }

      if (action === 'codex-filter') {
        audio.playTabSwitch();
        const f = actionEl.dataset.filter || 'all';
        if (f === 'all' || f === 'barrage' || f === 'echo' || f === 'amp' || f === 'guard' || f === 'high') {
          codexFilter = f;
          codexPage = 0;
          render();
          motionDirector?.animateSubtreeCards(appRoot, '.v5-codex-card', 'deal');
        }
        return;
      }

      if (action === 'codex-prev') {
        audio.playCarouselStep();
        codexPage = Math.max(0, codexPage - 1);
        render();
        motionDirector?.animateSubtreeCards(appRoot, '.v5-codex-card', 'slide-right');
        return;
      }

      if (action === 'codex-next') {
        audio.playCarouselStep();
        const maxPage = Math.max(0, Math.ceil(getFilteredCodexCards().length / 9) - 1);
        codexPage = Math.min(maxPage, codexPage + 1);
        render();
        motionDirector?.animateSubtreeCards(appRoot, '.v5-codex-card', 'slide-left');
        return;
      }

      if (action === 'start-stream' || action === 'restart-new-seed') {
        audio.playTap();
        clearTimers();
        game = restartNewSeed();
        selectedStarterPackId = null;
        inWorkshop = false;
        keyboardGrabSlot = null;
        resetSupplySelections();
        victoryCopyState = 'idle';
        transitionScreen(() => {
          atHome = false;
          atCodex = false;
        });
        return;
      }

      if (action === 'resume-run') {
        const saved = hydrateSavedRun(profile.savedRun);
        if (!saved) return;
        audio.playTap();
        game = saved;
        inWorkshop = false;
        keyboardGrabSlot = null;
        resetSupplySelections();
        if (game.phase === 'battle') {
          if (!game.lastResult) game = startNightBattle(game);
          startBattlePlayback();
        } else {
          transitionScreen(() => {
            atHome = false;
            atCodex = false;
          });
        }
        return;
      }

      if (action === 'go-home') {
        audio.playTap();
        clearTimers();
        hideS3Cutin();
        s3Refs = null;
        transitionScreen(() => {
          atHome = true;
          atCodex = false;
          inWorkshop = false;
        });
        return;
      }

      if (action === 'pick-starter') {
        const pid = (actionEl.dataset.battleStarter || '') as StarterPackId;
        if (!STARTER_PACKS[pid]) return;
        audio.playCassetteSelect();
        const nextSel = selectedStarterPackId === pid ? null : pid;
        selectedStarterPackId = nextSel;
        render();
        if (nextSel) {
          motionDirector?.playSpotlightPulse('cyan');
          const selEl = appRoot.querySelector<HTMLElement>(`[data-battle-starter="${nextSel}"]`);
          if (selEl && !profile.settings.reducedMotion && typeof selEl.animate === 'function') {
            selEl.animate(
              [
                { transform: 'translate3d(0, 6px, 0) scale(0.95)' },
                { transform: 'translate3d(0, -4px, 0) scale(1.04)', offset: 0.45 },
                { transform: 'translate3d(0, -3px, 0) scale(1)' },
              ],
              { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          }
          motionDirector?.animateSubtreeCards(appRoot, '.v5-s1-dock-card', 'flip');
        }
        return;
      }

      if (action === 'confirm-starter') {
        if (!selectedStarterPackId) return;
        audio.playSwap();
        game = chooseStarterPack(game, selectedStarterPackId);
        recordEncountered(game.formation);
        persistRun(true);
        selectedStarterPackId = null;
        inWorkshop = false;
        transitionScreen(() => {
          atHome = false;
        });
        return;
      }

      if (action === 'enter-workshop') {
        audio.playTap();
        keyboardGrabSlot = null;
        const requestedIdx = Number.parseInt(actionEl.dataset.v5FocusIdx || '0', 10);
        workshopFocusIdx = Number.isInteger(requestedIdx) && requestedIdx >= 0 && requestedIdx <= 5 ? requestedIdx : 0;
        workshopEntryFormation = [...game.formation];
        transitionScreen(() => {
          inWorkshop = true;
        });
        return;
      }

      if (action === 'workshop-focus-prev') {
        stepWorkshopFocus(-1);
        return;
      }

      if (action === 'workshop-focus-next') {
        stepWorkshopFocus(1);
        return;
      }

      if (action === 'workshop-focus-idx') {
        const idx = Number.parseInt(actionEl.dataset.v5FocusIdx || '0', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 5 || idx === workshopFocusIdx) return;
        const delta: -1 | 1 = idx > workshopFocusIdx ? 1 : -1;
        workshopFocusIdx = (idx + (delta > 0 ? 5 : 1)) % 6;
        stepWorkshopFocus(delta);
        return;
      }

      if (action === 'workshop-move-left' && workshopFocusIdx > 0) {
        audio.playSwap();
        motionDirector?.flipReorder(
          appRoot,
          '[data-v5-workshop-slot]',
          (el) => el.dataset.battleCardId,
          () => {
            game = swapRunSlots(game, workshopFocusIdx, workshopFocusIdx - 1);
            workshopFocusIdx -= 1;
            persistRun(true);
            render();
          }
        );
        return;
      }

      if (action === 'workshop-move-right' && workshopFocusIdx < 5) {
        audio.playSwap();
        motionDirector?.flipReorder(
          appRoot,
          '[data-v5-workshop-slot]',
          (el) => el.dataset.battleCardId,
          () => {
            game = swapRunSlots(game, workshopFocusIdx, workshopFocusIdx + 1);
            workshopFocusIdx += 1;
            persistRun(true);
            render();
          }
        );
        return;
      }

      if (action === 'workshop-reset-order' && workshopEntryFormation) {
        const entryForm = workshopEntryFormation;
        audio.playSwap();
        motionDirector?.flipReorder(
          appRoot,
          '[data-v5-workshop-slot]',
          (el) => el.dataset.battleCardId,
          () => {
            game = {
              ...game,
              formation: [...entryForm] as BattleRunState['formation'],
            };
            workshopFocusIdx = 0;
            keyboardGrabSlot = null;
            persistRun(true);
            render();
          }
        );
        return;
      }

      if (action === 'exit-workshop') {
        audio.playTap();
        keyboardGrabSlot = null;
        transitionScreen(() => {
          inWorkshop = false;
        });
        return;
      }

      if (action === 'start-battle') {
        audio.playTap();
        inWorkshop = false;
        keyboardGrabSlot = null;
        game = startNightBattle(game);
        startBattlePlayback();
        return;
      }

      if (action === 'set-speed') {
        audio.playTap();
        speed = actionEl.dataset.battleSpeed === '2' ? 2 : 1;
        if (s3Refs) {
          s3Refs.speed1Btn?.classList.toggle('is-active', speed === 1);
          s3Refs.speed1Btn?.setAttribute('aria-pressed', speed === 1 ? 'true' : 'false');
          s3Refs.speed2Btn?.classList.toggle('is-active', speed === 2);
          s3Refs.speed2Btn?.setAttribute('aria-pressed', speed === 2 ? 'true' : 'false');
        } else {
          render();
        }
        return;
      }

      if (action === 'toggle-pause') {
        audio.playTap();
        s3Paused = !s3Paused;
        if (s3Refs?.pauseBtn) {
          s3Refs.pauseBtn.classList.toggle('is-active', s3Paused);
          s3Refs.pauseBtn.dataset.paused = s3Paused ? 'true' : 'false';
          s3Refs.pauseBtn.setAttribute('aria-pressed', s3Paused ? 'true' : 'false');
          s3Refs.pauseBtn.setAttribute('aria-label', s3Paused ? '继续演出' : '暂停演出');
        }
        if (s3Refs?.dockPauseBtn) {
          s3Refs.dockPauseBtn.dataset.paused = s3Paused ? 'true' : 'false';
          s3Refs.dockPauseBtn.classList.toggle('is-active', s3Paused);
          const lbl = s3Refs.dockPauseBtn.querySelector('[data-s3-dock-pause-label]');
          if (lbl) lbl.textContent = s3Paused ? '继续' : '暂停';
        }
        if (s3Paused) {
          if (playbackTimerId !== null) {
            window.clearTimeout(playbackTimerId);
            playbackTimerId = null;
          }
        } else if (!s3CutinActive && !s3VictoryToastShown && !s3PausedByModal) {
          scheduleS3Next(80);
        }
        return;
      }

      if (action === 'fast-forward') {
        if (s3VictoryToastShown) {
          finishBattleAndTransition();
          return;
        }
        clearTimers();
        hideS3Cutin();
        const res = game.lastResult;
        if (res?.win && s3Refs) {
          updateS3Hp(res.remainingHp);
          if (s3Refs.moodEl) s3Refs.moodEl.textContent = MOOD_LABEL[res.finalState.mood];
          if (s3Refs.comboEl) s3Refs.comboEl.textContent = `×${res.finalState.combo.toFixed(2)}`;
          if (s3Refs.shieldsEl) s3Refs.shieldsEl.textContent = String(res.finalState.shieldStacks);
          if (s3Refs.carryEl) s3Refs.carryEl.textContent = `${res.finalState.carryDmg}`;
          if (s3Refs.barrageEl) s3Refs.barrageEl.textContent = String(res.finalState.barrageHits);
          if (s3Refs.echoEl) s3Refs.echoEl.textContent = String(res.finalState.echoCount);
          revealS3VictoryToast();
          return;
        }
        finishBattleAndTransition();
        return;
      }

      if (action === 'enter-victory-summary') {
        finishBattleAndTransition();
        return;
      }

      if (action === 'retry-prep') {
        audio.playTap();
        game = retryNightPrep(game);
        persistRun(true);
        inWorkshop = false;
        transitionScreen(() => {});
        return;
      }

      if (action === 'rollback-draft') {
        audio.playTap();
        game = rollbackToPreviousDraft(game);
        resetSupplySelections();
        persistRun(true);
        transitionScreen(() => {});
        return;
      }

      if (action === 'go-draft') {
        audio.playTap();
        game = enterPostNightDraft(game);
        resetSupplySelections();
        persistRun(true);
        transitionScreen(() => {});
        return;
      }

      if (action === 'draft-mode') {
        audio.playTabSwitch();
        draftMode = actionEl.dataset.mode === 'upgrade' ? 'upgrade' : 'swap';
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        draftUpgradeSlotIdx = null;
        render();
        motionDirector?.animateSubtreeCards(
          appRoot,
          '.v5-s4-offer-card, .v5-s4-hand-btn, .v5-s4-upg-hero, .v5-s4-dev-btn',
          'deal'
        );
        return;
      }

      if (action === 'cancel-draft-pick') {
        audio.playTap();
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        render();
        return;
      }

      if (action === 'pick-upgrade-slot') {
        audio.playUpgradeChime();
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 5) return;
        draftUpgradeSlotIdx = draftUpgradeSlotIdx === idx ? null : idx;
        render();
        if (draftUpgradeSlotIdx !== null) {
          motionDirector?.playSpotlightPulse('forge');
          motionDirector?.animateSubtreeCards(appRoot, '.v5-s4-upg-hero', 'flip');
        }
        return;
      }

      if (action === 'pick-draft-device') {
        audio.playDeviceSelect();
        const did = (actionEl.dataset.battleDeviceOffer || '') as DeviceId;
        if (!DEVICES[did]) return;
        if (draftDeviceChoice?.type === 'equip' && draftDeviceChoice.deviceId === did) {
          draftDeviceChoice = null;
        } else {
          draftDeviceChoice = { type: 'equip', deviceId: did };
        }
        render();
        motionDirector?.animateSubtreeCards(appRoot, '.v5-s4-dev-btn.is-active', 'deal');
        return;
      }

      if (action === 'pick-keep-devices') {
        audio.playTap();
        draftDeviceChoice = draftDeviceChoice?.type === 'keep' ? null : { type: 'keep' };
        render();
        return;
      }

      if (action === 'pick-device-replace-slot') {
        audio.playTap();
        const slot = actionEl.dataset.replaceSlot === '1' ? 1 : 0;
        if (draftDeviceChoice?.type === 'equip') {
          draftDeviceChoice = { ...draftDeviceChoice, replaceSlot: slot };
          render();
        }
        return;
      }

      if (action === 'confirm-draft') {
        if (!draftDeviceChoice) return;
        const full = game.devices.length >= 2;
        if (
          draftDeviceChoice.type === 'equip' &&
          full &&
          draftDeviceChoice.replaceSlot !== 0 &&
          draftDeviceChoice.replaceSlot !== 1
        ) {
          return;
        }
        const devAction: DeviceAction =
          draftDeviceChoice.type === 'keep'
            ? { type: 'keep' }
            : {
                type: 'equip',
                newDeviceId: draftDeviceChoice.deviceId,
                replaceSlot: draftDeviceChoice.replaceSlot,
              };

        if (draftMode === 'swap' && draftOfferCardId && draftReplaceSlotIdx !== null) {
          audio.playSwap();
          game = applyDraftReward(game, {
            cardAction: {
              type: 'swap',
              slotIndex: draftReplaceSlotIdx,
              newCardId: draftOfferCardId,
            },
            deviceAction: devAction,
          });
        } else if (draftMode === 'upgrade' && draftUpgradeSlotIdx !== null) {
          audio.playSwap();
          game = applyDraftReward(game, {
            cardAction: { type: 'upgrade', slotIndex: draftUpgradeSlotIdx },
            deviceAction: devAction,
          });
        } else {
          return;
        }
        recordEncountered(game.formation);
        persistRun(true);
        resetSupplySelections();
        inWorkshop = false;
        transitionScreen(() => {});
        return;
      }

      if (action === 'restart-same-seed') {
        audio.playTap();
        game = restartSameSeed(game);
        persistRun(false);
        resetSupplySelections();
        transitionScreen(() => {
          atHome = false;
          atCodex = false;
        });
      }
    },
    { signal }
  );

  preloadCoreV5Assets();
  preloadCardArtUrls([
    ...game.formation,
    ...(game.draftOffers?.cardOffers || []),
    ...Object.values(STARTER_PACKS).flatMap((p) => p.addCards),
  ]);
  render();

  return () => {
    clearTimers();
    abortWorkshopDrag();
    abortLobbyDrag();
    abortWorkshopSwipe();
    abortSupplyDrag();
    audio.dispose();
    controller.abort();
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
