import './battleStyles.css';
import { escapeHtml } from '../assets/assetRegistry.ts';
import {
  ARCHETYPE_META,
  BATTLE_CARD_BY_ID,
  BATTLE_GOODNIGHT_DANMAKU,
  BOSSES,
  DEVICES,
  MOOD_LABEL,
  STARTER_PACKS,
  UPGRADE_DELTA,
} from './battleData.ts';
import { getDefeatCausalDiagnosis } from './battleEngine.ts';
import { BattleAudioSynth } from './battleAudio.ts';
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
  BattleCardId,
  BossId,
  DeviceId,
  StarterPackId,
} from './battleTypes.ts';
import {
  ASSET_REGISTRY_COUNTS,
  getBossSpriteUrl,
  getCardArtUrl,
  getJoiSpriteUrl,
} from './v5Assets.ts';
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
  renderDeviceSprite,
  renderErrorReportDrawer,
  renderHowtoModal,
  renderS0Screen,
  renderS1Screen,
  renderSettingsDrawer,
  renderSingleZhouxin,
  renderUnifiedMic,
} from './v5StageRender.ts';

type ActiveModal =
  | null
  | { kind: 'settings' }
  | { kind: 'howto' }
  | { kind: 'boss_intel'; bossId: BossId; floor: number }
  | { kind: 'detail'; cardId: BattleCardId }
  | { kind: 'error'; cardId: BattleCardId };

export function mountBattleApp(appRoot: HTMLElement): () => void {
  appRoot.className = 'battle-root-mode';
  const controller = new AbortController();
  const { signal } = controller;
  const audio = new BattleAudioSynth();

  let profile: V5ProfileState = loadV5Profile();
  audio.setMuted(profile.settings.muted);

  let atHome = true;
  let enteringNext = false;
  let game: BattleRunState = createNewRun();
  let selectedStarterPackId: StarterPackId | null = null;
  let selectedPrepSwapSlot: number | null = null;
  let draftMode: 'swap' | 'upgrade' = 'swap';
  let draftOfferCardId: BattleCardId | null = null;
  let draftReplaceSlotIdx: number | null = null;
  let draftUpgradeCardId: BattleCardId | null = null;
  let draftDeviceId: DeviceId | null = null;
  let modal: ActiveModal = null;
  let returnFocusSelector: string | null = null;
  let errorNote = '';
  let errorCopyState: 'idle' | 'copied' | 'failed' = 'idle';
  let speed: 1 | 2 = 1;
  let playbackTimerId: number | null = null;

  const clearTimers = () => {
    if (playbackTimerId !== null) {
      window.clearTimeout(playbackTimerId);
      playbackTimerId = null;
    }
  };

  const focusReturnTarget = () => {
    if (!returnFocusSelector) return;
    const target = appRoot.querySelector<HTMLElement>(returnFocusSelector);
    if (target && typeof target.focus === 'function') {
      target.focus();
    }
    returnFocusSelector = null;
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

  const renderMainBody = (): string => {
    if (atHome) {
      return renderS0Screen(profile, profile.savedRun !== null, enteringNext);
    }

    if (game.phase === 'start_draft') {
      return renderS1Screen({
        skin: profile.settings.skin,
        packOffers: game.packOffers,
        selectedStarterPackId,
        runNumber: game.seed,
        isEntering: enteringNext,
      });
    }

    const bossId: BossId =
      game.night === 1 ? 'boss_1' : game.night === 2 ? 'boss_2' : 'boss_3';
    const boss = BOSSES[bossId];
    const skin = profile.settings.skin;

    if (
      game.phase === 'prep_night1' ||
      game.phase === 'prep_night2' ||
      game.phase === 'prep_night3'
    ) {
      const slotsHtml = game.formation
        .map((cid, idx) => {
          const card = BATTLE_CARD_BY_ID[cid];
          const meta = ARCHETYPE_META[card.archetype];
          const isSel = selectedPrepSwapSlot === idx;
          return `
            <button
              type="button"
              class="v5-slot6-btn ${isSel ? 'is-selected' : ''}"
              data-asset-slot="cardFrameVariant"
              data-route="${escapeHtml(card.archetype)}"
              data-v5-action="pick-prep-slot"
              data-battle-slot-index="${idx}"
              data-battle-card-id="${escapeHtml(cid)}"
              aria-pressed="${isSel ? 'true' : 'false'}"
            >
              <div class="v5-slot6-top">
                <span>#${idx + 1} ${escapeHtml(meta.glyph + meta.shortLabel)}</span>
                <span>${card.baseDmg + (game.upgrades[cid] || 0) * UPGRADE_DELTA}</span>
              </div>
              <div class="v5-slot6-name">${escapeHtml(card.shortName)}</div>
            </button>
          `;
        })
        .join('');

      return `
        <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s2_lobby">
          <header class="v5-topbar">
            <button type="button" class="v5-icon-btn" data-v5-action="go-home">← 首页</button>
            <div class="v5-onair-pill">22:00 直播间 · 第 ${game.night} 层</div>
            <button
              type="button"
              class="v5-icon-btn"
              data-v5-action="open-boss-intel"
              data-boss-id="${escapeHtml(bossId)}"
              data-floor="${game.night}"
              data-focus-key="s2-boss-intel"
            >首领 ⓘ</button>
            <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
          </header>

          <div class="v5-mini-studio-banner">
            <div class="v5-mini-cast">
              <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'idle'))}" alt="轴伊" decoding="async" draggable="false" />
              ${renderUnifiedMic('v5-mini-mic')}
              ${renderSingleZhouxin('call', 'v5-mini-zx')}
            </div>
            <div style="flex:1;min-width:0;font-size:11px;color:#cbd5e1;">
              <div style="font-weight:800;color:#fef3c7;">即将迎战《${escapeHtml(boss.name)}》</div>
              <div style="display:flex;align-items:center;gap:6px;margin-top:2px;">
                <span>已带外设 ${game.devices.length}/2</span>
                ${game.devices.map((did) => renderDeviceSprite(did)).join('')}
              </div>
            </div>
          </div>

          <div class="battle-grid-6">${slotsHtml}</div>

          <button type="button" class="v5-cta-primary" data-v5-action="start-battle">
            ⚡ 带上能量 · 迎战现实
          </button>
        </div>
      `;
    }

    if (
      game.phase === 'battle_night1' ||
      game.phase === 'battle_night2' ||
      game.phase === 'battle_night3'
    ) {
      const res = game.lastResult;
      return `
        <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s3">
          <header class="v5-topbar">
            <div class="v5-onair-pill">第 ${game.night} 层 · 现实连携中</div>
            <div class="v5-top-actions">
              <button type="button" class="v5-icon-btn" data-v5-action="set-speed" data-battle-speed="1">${speed === 1 ? '▶ 1×' : '1×'}</button>
              <button type="button" class="v5-icon-btn" data-v5-action="set-speed" data-battle-speed="2">${speed === 2 ? '⏩ 2×' : '2×'}</button>
            </div>
          </header>

          <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;padding:10px;border-radius:14px;background:linear-gradient(180deg,#0f172a,#1e293b);border:1px solid rgba(148,163,184,0.3);">
            <div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;">
              <div style="text-align:right;">
                <div style="font-size:13px;font-weight:900;color:#bae6fd;">《${escapeHtml(boss.name)}》</div>
                <div style="font-size:11px;color:#93c5fd;">${res ? `${res.remainingHp} / ${boss.maxHp}` : boss.maxHp} · 气氛 ${res ? MOOD_LABEL[res.finalState.mood] : '安静'}</div>
              </div>
              <img class="v5-pixel-svg" style="width:92px;height:82px;" data-asset-slot="bossBannerSlot" src="${escapeHtml(getBossSpriteUrl(bossId))}" alt="${escapeHtml(boss.name)}" decoding="async" draggable="false" />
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

    if (game.phase === 'post_night1_draft' || game.phase === 'post_night2_draft') {
      const offers = game.draftOffers;
      if (!offers) return '';
      const offerCardsHtml = offers.cardOffers
        .map((cid) => {
          const card = BATTLE_CARD_BY_ID[cid];
          const isSel = draftMode === 'swap' && draftOfferCardId === cid;
          return `
            <div class="v5-starter-card ${isSel ? 'is-selected' : ''}" data-route="${escapeHtml(card.archetype)}">
              <div class="v5-row-between">
                <button
                  type="button"
                  class="v5-starter-pick-btn"
                  data-v5-action="pick-draft-offer"
                  data-battle-offer-card="${escapeHtml(cid)}"
                  aria-pressed="${isSel ? 'true' : 'false'}"
                >
                  <strong>${escapeHtml(card.shortName)} (${card.baseDmg})</strong>
                  <span style="font-size:10.5px;color:#cbd5e1;">${escapeHtml(card.compactHint)}</span>
                </button>
                <button
                  type="button"
                  class="v5-icon-btn"
                  data-v5-action="open-detail"
                  data-card-id="${escapeHtml(cid)}"
                  data-focus-key="s4-info-${escapeHtml(cid)}"
                  aria-label="查看详情"
                >ⓘ</button>
              </div>
            </div>
          `;
        })
        .join('');

      const slotsHtml = game.formation
        .map((cid, idx) => {
          const card = BATTLE_CARD_BY_ID[cid];
          const isTarget = draftReplaceSlotIdx === idx || draftUpgradeCardId === cid;
          return `
            <button
              type="button"
              class="v5-slot6-btn ${isTarget ? 'is-selected' : ''}"
              data-route="${escapeHtml(card.archetype)}"
              data-v5-action="pick-draft-slot"
              data-battle-slot-index="${idx}"
              data-battle-card-id="${escapeHtml(cid)}"
            >
              <div class="v5-slot6-top">
                <span>#${idx + 1}</span>
                <span>${card.baseDmg}</span>
              </div>
              <div class="v5-slot6-name">${escapeHtml(card.shortName)}</div>
            </button>
          `;
        })
        .join('');

      const devsHtml = offers.deviceOffers
        .map((did) => {
          const dev = DEVICES[did];
          const isSel = draftDeviceId === did;
          return `
            <button
              type="button"
              class="v5-seg-btn ${isSel ? 'is-active' : ''}"
              style="display:flex;align-items:center;gap:4px;"
              data-v5-action="pick-draft-device"
              data-battle-device-offer="${escapeHtml(did)}"
            >
              ${renderDeviceSprite(did)}
              <span>${escapeHtml(dev.name)}</span>
            </button>
          `;
        })
        .join('');

      const canConfirm =
        draftDeviceId !== null &&
        ((draftMode === 'swap' && draftOfferCardId !== null && draftReplaceSlotIdx !== null) ||
          (draftMode === 'upgrade' && draftUpgradeCardId !== null));

      return `
        <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s4">
          <header class="v5-topbar">
            <div class="v5-onair-pill">22:00 直播间 · 第 ${game.night} 层战后补给</div>
            <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
          </header>

          <div class="v5-row-dual">
            <button type="button" class="v5-seg-btn ${draftMode === 'swap' ? 'is-active' : ''}" data-v5-action="draft-mode" data-mode="swap">⇄ 换入新回忆</button>
            <button type="button" class="v5-seg-btn ${draftMode === 'upgrade' ? 'is-active' : ''}" data-v5-action="draft-mode" data-mode="upgrade">★ 强化 +8</button>
          </div>

          <div style="display:flex;flex-direction:column;gap:5px;overflow:hidden;">${offerCardsHtml}</div>
          <div class="battle-grid-6">${slotsHtml}</div>
          <div class="v5-seg-group">${devsHtml}</div>

          <button type="button" class="v5-cta-primary" data-v5-action="confirm-draft" ${canConfirm ? '' : 'disabled'}>
            🎁 确认补给 · 进入第 ${game.night + 1} 层
          </button>
        </div>
      `;
    }

    const res = game.lastResult;
    const isWin = game.phase === 'night1_victory' || game.phase === 'night2_victory' || game.phase === 'run_victory';
    if (isWin && res) {
      const canNext = game.phase === 'night1_victory' || game.phase === 'night2_victory';
      return `
        <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s5_victory">
          <header class="v5-topbar">
            <div class="v5-onair-pill">ON AIR · 22:00 凯旋纪念</div>
            <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
          </header>

          <div class="v5-mini-studio-banner">
            <div class="v5-mini-cast">
              <img class="v5-pixel-svg v5-mini-joi" data-v5-character="joi" src="${escapeHtml(getJoiSpriteUrl(skin, 'happy'))}" alt="轴伊" decoding="async" draggable="false" />
              ${renderUnifiedMic('v5-mini-mic')}
              ${renderSingleZhouxin('happy', 'v5-mini-zx')}
            </div>
            <div style="font-size:12px;color:#fef3c7;">
              <div><strong>🎉 第 ${game.night} 层突破！《${escapeHtml(boss.name)}》克服成功</strong></div>
              <div style="font-size:11px;color:#cbd5e1;">累计输出 ${res.totalDmg} · ${escapeHtml(BATTLE_GOODNIGHT_DANMAKU.join(' · '))}</div>
            </div>
          </div>

          <div class="v5-cta-row">
            ${
              canNext
                ? `<button type="button" class="v5-cta-primary" data-v5-action="go-draft">🎁 前往第 ${game.night} 层战后补给</button>`
                : `<button type="button" class="v5-cta-primary" data-v5-action="restart-new-seed">🎲 再看一场 22:00 直播开启新爬塔</button>`
            }
          </div>
          <button type="button" class="v5-cta-secondary" data-v5-action="go-home">返回 22:00 首页</button>
        </div>
      `;
    }

    const canRollback = game.phase === 'night2_defeat' || game.phase === 'night3_defeat';
    return `
      <div class="v5-screen-layer ${enteringNext ? 'is-entering' : ''}" data-v5-screen="s5_defeat">
        <header class="v5-topbar">
          <div class="v5-onair-pill">止步第 ${game.night} 层 · 温和复盘</div>
          <button type="button" class="v5-icon-btn" data-v5-action="open-settings" aria-label="设置">⚙️</button>
        </header>

        <div class="battle-sheet-block">
          <span class="battle-sheet-kicker">🌙 回演播间喘口气，零惩罚再试一次吧</span>
          <div>${res ? escapeHtml(getDefeatCausalDiagnosis(res)) : '调整站位后再次出发。'}</div>
        </div>

        <button type="button" class="v5-cta-primary" data-v5-action="retry-prep">↺ 回第 ${game.night} 层调序重战</button>
        ${
          canRollback
            ? `<button type="button" class="v5-cta-secondary" data-v5-action="rollback-draft">🔄 回滚至第 ${game.night - 1} 层战后重挑补给</button>`
            : ''
        }
        <button type="button" class="v5-cta-secondary" data-v5-action="go-home">返回 22:00 首页</button>
      </div>
    `;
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
      if (ev.key === 'Escape' && modal) {
        ev.preventDefault();
        if (modal.kind === 'error') {
          modal = { kind: 'detail', cardId: modal.cardId };
        } else {
          modal = null;
        }
        render();
        if (!modal) focusReturnTarget();
      }
    },
    { signal }
  );

  appRoot.addEventListener(
    'click',
    async (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      const actionEl = target.closest<HTMLElement>('[data-v5-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.v5Action || '';

      if (action === 'close-modal-backdrop' && target !== actionEl) return;

      if (action === 'close-modal' || action === 'close-modal-backdrop') {
        audio.playTap();
        modal = null;
        render();
        focusReturnTarget();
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
        modal = { kind: 'detail', cardId: cid };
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

      if (action === 'set-skin') {
        audio.playTap();
        const nextSkin = actionEl.dataset.v5SkinVal === 'flowers' ? 'flowers' : 'library';
        profile = {
          ...profile,
          settings: { ...profile.settings, skin: nextSkin },
        };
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
        profile = {
          ...profile,
          settings: { ...profile.settings, flashbackMode: m },
        };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'toggle-mute') {
        const muted = audio.toggleMute();
        profile = {
          ...profile,
          settings: { ...profile.settings, muted },
        };
        saveV5Profile(profile);
        render();
        return;
      }

      if (action === 'reset-profile') {
        audio.playTap();
        profile = resetV5Profile();
        audio.setMuted(profile.settings.muted);
        atHome = true;
        modal = null;
        render();
        return;
      }

      if (action === 'start-stream' || action === 'restart-new-seed') {
        audio.playTap();
        clearTimers();
        game = restartNewSeed();
        selectedStarterPackId = null;
        selectedPrepSwapSlot = null;
        transitionScreen(() => {
          atHome = false;
        });
        return;
      }

      if (action === 'go-home') {
        audio.playTap();
        clearTimers();
        transitionScreen(() => {
          atHome = true;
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
        selectedStarterPackId = null;
        transitionScreen(() => {
          atHome = false;
        });
        return;
      }

      if (action === 'pick-prep-slot') {
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        if (!Number.isInteger(idx) || idx < 0 || idx > 5) return;
        if (selectedPrepSwapSlot === null) {
          audio.playTap();
          selectedPrepSwapSlot = idx;
        } else if (selectedPrepSwapSlot === idx) {
          audio.playTap();
          selectedPrepSwapSlot = null;
        } else {
          audio.playSwap();
          game = swapRunSlots(game, selectedPrepSwapSlot, idx);
          selectedPrepSwapSlot = null;
        }
        render();
        return;
      }

      if (action === 'start-battle') {
        audio.playTap();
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
            highestFloor: Math.max(profile.highestFloor, game.night),
          };
          saveV5Profile(profile);
        } else {
          audio.playDefeat();
        }
        transitionScreen(() => {});
        return;
      }

      if (action === 'retry-prep') {
        audio.playTap();
        game = retryNightPrep(game);
        transitionScreen(() => {});
        return;
      }

      if (action === 'rollback-draft') {
        audio.playTap();
        game = rollbackToPreviousDraft(game);
        draftMode = 'swap';
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        draftUpgradeCardId = null;
        draftDeviceId = null;
        transitionScreen(() => {});
        return;
      }

      if (action === 'go-draft') {
        audio.playTap();
        game = enterPostNightDraft(game);
        draftMode = 'swap';
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        draftUpgradeCardId = null;
        draftDeviceId = null;
        transitionScreen(() => {});
        return;
      }

      if (action === 'draft-mode') {
        audio.playTap();
        draftMode = actionEl.dataset.mode === 'upgrade' ? 'upgrade' : 'swap';
        draftOfferCardId = null;
        draftReplaceSlotIdx = null;
        draftUpgradeCardId = null;
        render();
        return;
      }

      if (action === 'pick-draft-offer') {
        audio.playTap();
        const cid = actionEl.dataset.battleOfferCard || '';
        if (!BATTLE_CARD_BY_ID[cid]) return;
        draftMode = 'swap';
        draftOfferCardId = draftOfferCardId === cid ? null : cid;
        render();
        return;
      }

      if (action === 'pick-draft-slot') {
        audio.playTap();
        const idx = Number.parseInt(actionEl.dataset.battleSlotIndex || '', 10);
        const cid = actionEl.dataset.battleCardId || '';
        if (!Number.isInteger(idx) || idx < 0 || idx > 5 || !cid) return;
        if (draftMode === 'upgrade') {
          draftUpgradeCardId = draftUpgradeCardId === cid ? null : cid;
        } else {
          draftReplaceSlotIdx = draftReplaceSlotIdx === idx ? null : idx;
        }
        render();
        return;
      }

      if (action === 'pick-draft-device') {
        audio.playTap();
        const did = (actionEl.dataset.battleDeviceOffer || '') as DeviceId;
        if (!DEVICES[did]) return;
        draftDeviceId = draftDeviceId === did ? null : did;
        render();
        return;
      }

      if (action === 'confirm-draft') {
        if (!draftDeviceId) return;
        audio.playSwap();
        if (draftMode === 'swap' && draftOfferCardId && draftReplaceSlotIdx !== null) {
          game = applyDraftReward(game, {
            cardChoice: { kind: 'swap', cardId: draftOfferCardId, replaceSlotIndex: draftReplaceSlotIdx },
            deviceId: draftDeviceId,
          });
        } else if (draftMode === 'upgrade' && draftUpgradeCardId) {
          game = applyDraftReward(game, {
            cardChoice: { kind: 'upgrade', cardId: draftUpgradeCardId },
            deviceId: draftDeviceId,
          });
        } else {
          return;
        }
        recordEncountered(game.formation);
        transitionScreen(() => {});
      }

      if (action === 'restart-same-seed') {
        audio.playTap();
        game = restartSameSeed(game);
        transitionScreen(() => {
          atHome = false;
        });
      }

      void ASSET_REGISTRY_COUNTS;
    },
    { signal }
  );

  render();

  return () => {
    clearTimers();
    audio.dispose();
    controller.abort();
    appRoot.className = '';
    appRoot.innerHTML = '';
  };
}
