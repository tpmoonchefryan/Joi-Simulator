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
import { BattleAudioSynth } from './battleAudio.ts';
import {
  applyDraftReward,
  chooseStarterPack,
  completeNightBattle,
  createNewRun,
  deepFreeze,
  enterPostNightDraft,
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
  getBossSpriteUrl,
} from './v5Assets.ts';
import { attachZeroThrashDrag } from './v5DragController.ts';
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
  renderErrorReportDrawer,
  renderHowtoModal,
  renderS0Screen,
  renderS1Screen,
  renderS2LobbyScreen,
  renderS2WorkshopScreen,
  renderS4SupplyScreen,
  renderS5CodexScreen,
  renderS5DefeatScreen,
  renderS5VictoryScreen,
  renderSettingsDrawer,
  renderSingleZhouxin,
} from './v5StageRender.ts';

type ActiveModal =
  | null
  | { kind: 'settings' }
  | { kind: 'howto' }
  | { kind: 'boss_intel'; bossId: BossId; floor: number }
  | { kind: 'detail'; cardId: BattleCardId; allowSwapSelect?: boolean }
  | { kind: 'error'; cardId: BattleCardId };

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

  let atHome = true;
  let atCodex = false;
  let inWorkshop = false;
  let enteringNext = false;

  let game: BattleRunState = createNewRun();
  let selectedStarterPackId: StarterPackId | null = null;
  let keyboardGrabSlot: number | null = null;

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
  let errorNote = '';
  let errorCopyState: 'idle' | 'copied' | 'failed' = 'idle';
  let victoryCopyState: 'idle' | 'copied' | 'failed' = 'idle';
  let speed: 1 | 2 = 1;
  let playbackTimerId: number | null = null;

  const clearTimers = () => {
    if (playbackTimerId !== null) {
      window.clearTimeout(playbackTimerId);
      playbackTimerId = null;
    }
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

  const transitionScreen = (mutate: () => void) => {
    enteringNext = !profile.settings.reducedMotion;
    mutate();
    render();
    enteringNext = false;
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
      return renderS0Screen(profile, hydrateSavedRun(profile.savedRun) !== null, enteringNext);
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
        return renderS2WorkshopScreen({
          floor: game.floor,
          bossId: game.currentBoss.bossId,
          formation: game.formation,
          upgrades: game.upgrades,
          keyboardGrabSlot,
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
      const boss = BOSSES[game.currentBoss.bossId];
      const res = game.lastResult;
      return `
        <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s3">
          <header class="v5-topbar">
            <div class="v5-onair-pill">第 ${game.floor} 层 · 第 1 / 2 轮</div>
            <div class="v5-top-actions">
              <button type="button" class="v5-icon-btn" data-v5-action="set-speed" data-battle-speed="1">${speed === 1 ? '▶ 1×' : '1×'}</button>
              <button type="button" class="v5-icon-btn" data-v5-action="set-speed" data-battle-speed="2">${speed === 2 ? '⏩ 2×' : '2×'}</button>
              <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
            </div>
          </header>

          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:12px;border-radius:14px;background:linear-gradient(180deg,#0e172e 0%,#1c2b4d 60%,#11192e 100%);border:1px solid rgba(148,163,184,0.34);">
            <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;">
              <div style="text-align:right;">
                <div style="font-size:13px;font-weight:900;color:#bae6fd;">《${escapeHtml(boss.name)}》</div>
                <div style="font-size:11px;color:#93c5fd;">${res ? `${res.remainingHp} / ${game.currentBoss.maxHp}` : game.currentBoss.maxHp} · 气氛 ${res ? MOOD_LABEL[res.finalState.mood] : '安静'}</div>
              </div>
              <img class="v5-pixel-svg" style="width:94px;height:84px;" data-asset-slot="bossBannerSlot" src="${escapeHtml(getBossSpriteUrl(game.currentBoss.bossId))}" alt="${escapeHtml(boss.name)}" decoding="async" draggable="false" />
            </div>

            <div style="display:flex;justify-content:flex-start;align-items:flex-end;">
              ${renderSingleZhouxin('battle_idle', 'v5-pixel-svg')}
            </div>
          </div>

          <button type="button" class="v5-cta-primary" data-v5-action="fast-forward">
            ⏭ 快进直达本场结算
          </button>
        </div>
      `;
    }

    if (game.phase === 'post_floor_supply' && game.draftOffers && game.rollbackSnapshot) {
      return renderS4SupplyScreen({
        skin,
        clearedFloor: game.floor,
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
      canRollback: game.rollbackSnapshot !== null,
      rollbackFloor: game.rollbackSnapshot ? game.rollbackSnapshot.floor : null,
      isEntering: enteringNext,
    });
  };

  const renderModal = (): string => {
    if (!modal) return '';
    if (modal.kind === 'settings') return renderSettingsDrawer(profile);
    if (modal.kind === 'howto') return renderHowtoModal();
    if (modal.kind === 'boss_intel') return renderBossIntelModal(modal.bossId, modal.floor);
    if (modal.kind === 'detail') {
      return renderCardDetailDrawer({
        cardId: modal.cardId,
        upgradeCount: game.upgrades[modal.cardId] || 0,
        allowSwapSelect: Boolean(modal.allowSwapSelect),
      });
    }
    return renderErrorReportDrawer({
      cardId: modal.cardId,
      errorNote,
      copyState: errorCopyState,
    });
  };

  function render(): void {
    const s = profile.settings;
    appRoot.innerHTML = `
      <div
        class="battle-shell"
        data-v5-skin="${escapeHtml(s.skin)}"
        data-v5-reduced-motion="${s.reducedMotion ? 'true' : 'false'}"
        data-v5-asset-count="${ASSET_REGISTRY_COUNTS.cardArts186}"
      >
        <div class="v5-stage-viewport">${renderMainBody()}</div>
        ${renderModal()}
      </div>
    `;
  }

  // Drag Controller #1: S2-B 6-Slot Workshop Reorder (6px tap threshold -> tap opens detail!)
  const abortWorkshopDrag = attachZeroThrashDrag<number>({
    root: appRoot,
    sourceSelector: '[data-v5-workshop-slot]',
    dropSelector: '[data-v5-workshop-slot]',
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
      const cid = game.formation[idx];
      returnFocusSelector = el.dataset.focusKey ? `[data-focus-key="${el.dataset.focusKey}"]` : null;
      modal = { kind: 'detail', cardId: cid };
      render();
    },
    onDrop: (srcIdx, dstIdx) => {
      if (srcIdx === dstIdx) return;
      audio.playSwap();
      keyboardGrabSlot = null;
      game = swapRunSlots(game, srcIdx, dstIdx);
      persistRun(true);
      render();
    },
    signal,
  });

  // Drag Controller #2: S4 Candidate Offer -> Hand Slot (6px tap threshold -> tap opens detail ONLY!)
  const abortSupplyDrag = attachZeroThrashDrag<string>({
    root: appRoot,
    sourceSelector: '[data-v5-draft-offer]',
    dropSelector: '[data-v5-draft-slot]',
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
      if (target.id === 'battle-error-note') {
        errorNote = (target as HTMLTextAreaElement).value;
        return;
      }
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
        render();
      }
    },
    { signal }
  );

  appRoot.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape') {
        if (modal) {
          ev.preventDefault();
          const prevFocus = returnFocusSelector;
          if (modal.kind === 'error') {
            modal = { kind: 'detail', cardId: modal.cardId };
          } else {
            modal = null;
            returnFocusSelector = null;
          }
          render();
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
          if (ev.key === 'ArrowLeft' && idx % 2 === 1) nextIdx = idx - 1;
          else if (ev.key === 'ArrowRight' && idx % 2 === 0) nextIdx = idx + 1;
          else if (ev.key === 'ArrowUp' && idx >= 2) nextIdx = idx - 2;
          else if (ev.key === 'ArrowDown' && idx <= 3) nextIdx = idx + 2;
          if (nextIdx !== idx) {
            audio.playSwap();
            game = swapRunSlots(game, idx, nextIdx);
            keyboardGrabSlot = keyboardGrabSlot !== null ? nextIdx : null;
            persistRun(true);
            render();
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

      const actionEl = target.closest<HTMLElement>('[data-v5-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.v5Action || '';

      if (action === 'close-modal-backdrop' && target !== actionEl) return;

      if (action === 'close-modal' || action === 'close-modal-backdrop') {
        audio.playTap();
        const prev = returnFocusSelector;
        modal = null;
        returnFocusSelector = null;
        render();
        focusSelector(prev);
        return;
      }

      if (action === 'open-settings') {
        audio.playTap();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        modal = { kind: 'settings' };
        render();
        return;
      }

      if (action === 'open-howto') {
        audio.playTap();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        modal = { kind: 'howto' };
        render();
        return;
      }

      if (action === 'open-boss-intel') {
        audio.playTap();
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        const bossId = (actionEl.dataset.bossId || 'boss_1') as BossId;
        const floor = Number.parseInt(actionEl.dataset.floor || '1', 10) || 1;
        modal = { kind: 'boss_intel', bossId, floor };
        render();
        return;
      }

      if (action === 'open-detail') {
        audio.playTap();
        const cid = actionEl.dataset.cardId;
        if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
        const fk = actionEl.dataset.focusKey;
        returnFocusSelector = fk ? `[data-focus-key="${fk}"]` : null;
        modal = {
          kind: 'detail',
          cardId: cid,
          allowSwapSelect: actionEl.dataset.allowSwapSelect === 'true',
        };
        render();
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

      if (action === 'open-error-report') {
        audio.playTap();
        const cid = actionEl.dataset.cardId;
        if (!cid || !BATTLE_CARD_BY_ID[cid]) return;
        errorNote = '';
        errorCopyState = 'idle';
        modal = { kind: 'error', cardId: cid };
        render();
        return;
      }

      if (action === 'copy-error-report') {
        const pre = appRoot.querySelector<HTMLElement>('[data-battle-error-sheet] .battle-pre-json');
        const jsonText = pre?.textContent || '';
        try {
          if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
            throw new Error('Clipboard unavailable');
          }
          await navigator.clipboard.writeText(jsonText);
          errorCopyState = 'copied';
        } catch {
          errorCopyState = 'failed';
        }
        render();
        return;
      }

      if (action === 'copy-victory-report') {
        const report = [
          `《轴伊模拟器》现实爬塔第 ${game.floor} 层战报`,
          `本局编号 #${game.seed} · 累计输出 ${game.totalDmgRun} · 峰值倍率 ×${game.peakComboRun.toFixed(2)} · 22:00 闪回 ${game.totalFlashbacksRun} 次`,
          `卡组：${game.formation.map((cid) => BATTLE_CARD_BY_ID[cid].shortName).join(' / ')}`,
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

      if (action === 'set-skin') {
        audio.playTap();
        const nextSkin = actionEl.dataset.v5SkinVal === 'flowers' ? 'flowers' : 'library';
        profile = { ...profile, settings: { ...profile.settings, skin: nextSkin } };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'toggle-high-refresh') {
        audio.playTap();
        profile = {
          ...profile,
          settings: { ...profile.settings, highRefresh: !profile.settings.highRefresh },
        };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'toggle-reduced-motion') {
        audio.playTap();
        profile = {
          ...profile,
          settings: { ...profile.settings, reducedMotion: !profile.settings.reducedMotion },
        };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'set-flashback-mode') {
        audio.playTap();
        const m = (actionEl.dataset.mode || 'highlight') as FlashbackPreference;
        profile = { ...profile, settings: { ...profile.settings, flashbackMode: m } };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'toggle-mute') {
        const muted = audio.toggleMute();
        profile = { ...profile, settings: { ...profile.settings, muted } };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'reset-profile') {
        audio.playTap();
        profile = resetV5Profile();
        audio.setMuted(profile.settings.muted);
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
        audio.playTap();
        const t = actionEl.dataset.tab;
        codexTab = t === 'devices' ? 'devices' : t === 'bosses' ? 'bosses' : 'cards';
        codexPage = 0;
        render();
        return;
      }

      if (action === 'codex-filter') {
        audio.playTap();
        const f = actionEl.dataset.filter || 'all';
        if (f === 'all' || f === 'barrage' || f === 'echo' || f === 'amp' || f === 'guard' || f === 'high') {
          codexFilter = f;
          codexPage = 0;
          render();
        }
        return;
      }

      if (action === 'codex-prev') {
        audio.playTap();
        codexPage = Math.max(0, codexPage - 1);
        render();
        return;
      }

      if (action === 'codex-next') {
        audio.playTap();
        const maxPage = Math.max(0, Math.ceil(getFilteredCodexCards().length / 6) - 1);
        codexPage = Math.min(maxPage, codexPage + 1);
        render();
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
        transitionScreen(() => {
          atHome = false;
          atCodex = false;
        });
        return;
      }

      if (action === 'go-home') {
        audio.playTap();
        clearTimers();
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
        audio.playTap();
        selectedStarterPackId = selectedStarterPackId === pid ? null : pid;
        render();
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
        transitionScreen(() => {
          inWorkshop = true;
        });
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
        transitionScreen(() => {});
        return;
      }

      if (action === 'set-speed') {
        audio.playTap();
        speed = actionEl.dataset.battleSpeed === '2' ? 2 : 1;
        render();
        return;
      }

      if (action === 'fast-forward') {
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
        audio.playTap();
        draftMode = actionEl.dataset.mode === 'upgrade' ? 'upgrade' : 'swap';
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        draftUpgradeSlotIdx = null;
        render();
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
        audio.playTap();
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 5) return;
        draftUpgradeSlotIdx = draftUpgradeSlotIdx === idx ? null : idx;
        render();
        return;
      }

      if (action === 'pick-draft-device') {
        audio.playTap();
        const did = (actionEl.dataset.battleDeviceOffer || '') as DeviceId;
        if (!DEVICES[did]) return;
        if (draftDeviceChoice?.type === 'equip' && draftDeviceChoice.deviceId === did) {
          draftDeviceChoice = null;
        } else {
          draftDeviceChoice = { type: 'equip', deviceId: did };
        }
        render();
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

  render();

  return () => {
    clearTimers();
    abortWorkshopDrag();
    abortSupplyDrag();
    audio.dispose();
    controller.abort();
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
