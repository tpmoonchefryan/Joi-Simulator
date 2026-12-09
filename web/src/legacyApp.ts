import './styles.css';
import {
  applySlotSwap,
  createStreamRng,
  drawDraftOptions,
  getUpgradedStats,
  resolveRouteCommitment,
} from './lib/simBridge';
import type { ActiveRunState, SaveEnvelopeV1 } from './types/game';
import {
  escapeHtml,
  renderAvatarSlot,
  renderBossBannerSlot,
  renderDeviceIconSlot,
  renderRouteBadgeSlot,
  type HostAvatarState,
} from './assets/assetRegistry';
import {
  BATTLE_REPORT_POSTERS,
  BOSS_INFO_BY_ID,
  CARD_INFO_BY_ID,
  CONSENSUS_DANMAKU,
  DEVICE_INFO_BY_ID,
  DISCLAIMER_NOTE,
  ECONOMY_BASELINE,
  EDITION_INFO_BY_ID,
  PACK_VERSION,
  QUESTION_BY_ID,
  QUOTE_BY_ID,
  TAG_INFO_BY_ID,
} from './lib/contentCatalog';
import {
  SEGMENT_NAMES,
  beginMondaySegment,
  buildBattleReportText,
  collectQuotesFromCards,
  createNewRun,
  enterOvertimePhase,
  enterWorkbenchPhase,
  executeWeekBattle,
  generateRandomSeed,
  getActiveBossId,
  getActiveEditionId,
  getEffectiveBossTagId,
  getLineupAnalyticalScore,
  getSlotEffectiveProbPreviews,
  getSuggestedOrder,
  previewSlotReplacement,
  renderListenerLetter,
} from './lib/gameEngine';
import { buildQuoteErrorReport } from './lib/quoteCompliance';
import {
  decodeSaveCode,
  loadLocalSave,
  persistLocalSave,
} from './lib/saveSystem';
import { renderCardHtml } from './ui/cardView';
import {
  renderBilibiliComplianceBlock,
  renderCodexScreen,
  renderErrorReportModal,
  renderQuoteDetailModal,
  renderSaveModal,
  renderSlot5ExpandModal,
} from './ui/codexAndModals';
import { flattenReplayEvents, renderReplayScreen } from './ui/replayView';


export function mountLegacyApp(appRoot: HTMLElement): () => void {
  appRoot.className = '';
  const controller = new AbortController();
  const { signal } = controller;

  interface UiTransientState {
    seedInput: string;
    bossMode: 'slice' | 'all';
    enableTag: boolean;
    previewSwapSlotIdx: number | null;
    workbenchSwapFromIdx: number | null;
    replayDayFilter: number | 'cursor';
    codexOpen: boolean;
    codexFilter: 'unlocked' | 'all';
    codexSearch: string;
    saveModalOpen: boolean;
    saveImportText: string;
    saveFeedback: string | null;
    quoteDetailModal: { quoteId: string; displayedText: string } | null;
    errorReportModal: {
      quoteId: string;
      displayedText: string;
      userNote: string;
      copied: boolean;
    } | null;
    toastText: string | null;
  }

  let saveState: SaveEnvelopeV1 = loadLocalSave();
  let ui: UiTransientState = {
    seedInput: saveState.activeRun?.runSeed || generateRandomSeed(),
    bossMode: saveState.activeRun?.bossMode || 'slice',
    enableTag: saveState.activeRun?.enableTag || false,
    previewSwapSlotIdx: null,
    workbenchSwapFromIdx: null,
    replayDayFilter: 'cursor',
    codexOpen: false,
    codexFilter: 'unlocked',
    codexSearch: '',
    saveModalOpen: false,
    saveImportText: '',
    saveFeedback: null,
    quoteDetailModal: null,
    errorReportModal: null,
    toastText: null,
  };

  let replayTimerId: number | null = null;
  let goodnightTimerId: number | null = null;

  function stopTimers(): void {
    if (replayTimerId !== null) {
      window.clearInterval(replayTimerId);
      replayTimerId = null;
    }
    if (goodnightTimerId !== null) {
      window.clearTimeout(goodnightTimerId);
      goodnightTimerId = null;
    }
  }

  function showToast(msg: string): void {
    ui.toastText = msg;
    render();
    window.setTimeout(() => {
      if (ui.toastText === msg) {
        ui.toastText = null;
        render();
      }
    }, 2400);
  }

  function unlockQuotes(quoteIds: string[]): void {
    if (quoteIds.length === 0) return;
    const set = new Set(saveState.unlockedQuoteIds);
    let changed = false;
    for (const id of quoteIds) {
      if (id && QUOTE_BY_ID[id] && !set.has(id)) {
        set.add(id);
        changed = true;
      }
    }
    if (changed) {
      saveState = persistLocalSave({
        ...saveState,
        unlockedQuoteIds: Array.from(set),
      });
    }
  }

  function setActiveRun(nextRun: ActiveRunState | null): void {
    saveState = persistLocalSave({
      ...saveState,
      activeRun: nextRun,
    });
  }

  function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function getCurrentAvatarState(run: ActiveRunState | null): HostAvatarState {
    if (!run || run.phase === 'title') return 'idle';
    if (run.phase === 'overtime') return 'overtime';
    if (run.phase === 'goodnight') return 'goodnight';
    if (run.phase === 'settlement') return run.outcome === 'win' ? 'win' : 'lose';
    if (run.commitState.committedRoute === 'cold') return 'cold';
    if (run.commitState.committedRoute === 'overflow') return 'hyped';
    return 'idle';
  }

  function renderTopHud(run: ActiveRunState | null): string {
    return `
      <header class="top-hud">
        <div class="hud-row">
          <div class="hud-brand">
            <span>📻 困困夜行电台 zzZ</span>
            <span class="mini-pill">${escapeHtml(PACK_VERSION)}</span>
          </div>
          <div class="hud-actions">
            <button type="button" class="icon-btn" data-action="open-codex">📚 图鉴(${saveState.unlockedQuoteIds.length})</button>
            <button type="button" class="icon-btn" data-action="open-save-modal">💾 存档</button>
            ${
              run && run.phase !== 'title'
                ? `<button type="button" class="icon-btn" data-action="go-title">🏠</button>`
                : ''
            }
          </div>
        </div>
        ${
          run && run.phase !== 'title'
            ? `<div class="hud-stats">
                 <span class="stat-pill week">W${run.week}/4 · 目标 ${run.weekTarget}</span>
                 <span class="stat-pill hp">❤️ ${run.hp} HP</span>
                 <span class="stat-pill heat">🔥 ${run.heat} 热度</span>
                 <span class="stat-pill">Seed: ${escapeHtml(run.runSeed)}</span>
               </div>`
            : ''
        }
      </header>
    `;
  }

  function renderTitlePhase(): string {
    const existing = saveState.activeRun && saveState.activeRun.outcome === 'ongoing' ? saveState.activeRun : null;
    return `
      ${renderAvatarSlot('idle', '非官方免费同人 · 纯静态零后端深夜电台 Roguelike')}

      <div class="panel">
        <div class="panel-header">
          <div>
            <h1 class="panel-title">《困困夜行电台 zzZ》MVP Demo</h1>
            <div class="panel-sub">虚拟主播 轴伊 Joi（VirtuaReal）非官方免费同人游戏</div>
          </div>
        </div>
        <div class="notice-box warn">
          ${escapeHtml(DISCLAIMER_NOTE)} · 本版本为纯文字/几何色块占位 Demo（无外部图片），核心战斗与抽卡 100% 复用确定性引擎。
        </div>
        ${
          existing
            ? `<button type="button" class="btn btn-amber btn-block" data-action="resume-run">
                 ▶ 继续未完成对局（第 ${existing.week} 周 · ${existing.hp} HP · ${existing.heat}🔥）
               </button>`
            : ''
        }
      </div>

      <div class="panel">
        <h2 class="panel-title">挑战 Seed 与开播设置</h2>
        <div class="seed-row">
          <input type="text" class="input" id="seed-input" value="${escapeHtml(ui.seedInput)}" placeholder="输入挑战 Seed..." />
          <button type="button" class="btn btn-secondary" data-action="random-seed">🎲 随机</button>
          <button type="button" class="btn btn-ghost" data-action="copy-seed">复制</button>
        </div>

        <div>
          <div class="muted" style="margin-bottom:6px;">关底 Boss 池模式：</div>
          <div class="toggle-group">
            <button type="button" class="toggle-btn ${ui.bossMode === 'slice' ? 'active' : ''}" data-action="set-boss-mode" data-mode="slice">
              <strong>切片标准池</strong><br><span class="muted">boss_02 / 03 / 05</span>
            </button>
            <button type="button" class="toggle-btn ${ui.bossMode === 'all' ? 'active' : ''}" data-action="set-boss-mode" data-mode="all">
              <strong>v1.0 全池 (6 Boss)</strong><br><span class="muted">含幽灵 / 判官 / 复制体</span>
            </button>
          </div>
        </div>

        <div>
          <div class="muted" style="margin-bottom:6px;">Boss 兼容词条（6×6 黑名单过滤）：</div>
          <div class="toggle-group">
            <button type="button" class="toggle-btn ${!ui.enableTag ? 'active' : ''}" data-action="set-tag-mode" data-tag="0">
              <strong>标准无词条</strong><br><span class="muted">对照基线推荐</span>
            </button>
            <button type="button" class="toggle-btn ${ui.enableTag ? 'active' : ''}" data-action="set-tag-mode" data-tag="1">
              <strong>开启明牌词条</strong><br><span class="muted">W4 Boss 额外规则变体</span>
            </button>
          </div>
        </div>

        <button type="button" class="btn btn-primary btn-block" data-action="start-new-run">🎙️ 开启四周深夜电台</button>
      </div>

      <div class="panel">
        <div class="hud-row">
          <button type="button" class="btn btn-secondary btn-block" data-action="open-codex">📚 原话图鉴 (${saveState.unlockedQuoteIds.length})</button>
          <button type="button" class="btn btn-secondary btn-block" data-action="open-save-modal">💾 导入/导出存档</button>
        </div>
      </div>
    `;
  }

  function renderWeekIntroPhase(run: ActiveRunState): string {
    const edId = getActiveEditionId(run);
    const edInfo = edId ? EDITION_INFO_BY_ID[edId] : null;
    const bossInfo = BOSS_INFO_BY_ID[run.bossId];
    const tagInfo = run.bossTagId ? TAG_INFO_BY_ID[run.bossTagId] : null;
    const prevSummary = run.weekHistory[run.weekHistory.length - 1];

    let letterHtml = '';
    if (run.week >= 2 && prevSummary) {
      const letter = renderListenerLetter(prevSummary, 'cross_week', run.bossId);
      letterHtml = `
        <div class="panel">
          <div class="panel-header">
            <h3 class="panel-title">✉️ 上周听众来信（${escapeHtml(letter.template.emotion)}）</h3>
          </div>
          <div class="notice-box fictional">
            🎭 ${escapeHtml(letter.fictionalNote)}
          </div>
          <div style="font-size:13px;line-height:1.65;">${escapeHtml(letter.renderedText)}</div>
        </div>
      `;
    } else {
      letterHtml = `
        <div class="panel">
          <h3 class="panel-title">📡 第 1 周开播 · 实时弹幕热场</h3>
          <div class="danmaku-strip">
            ${CONSENSUS_DANMAKU.opening_danmaku.map((d) => `<span class="danmaku-chip">${escapeHtml(d.text)}</span>`).join('')}
          </div>
          <div class="muted">起手已装配 4 张常规垫话卡，初始热度 15🔥 · 100 HP。</div>
        </div>
      `;
    }

    return `
      ${renderAvatarSlot(getCurrentAvatarState(run))}
      ${letterHtml}

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">📅 第 ${run.week} 周节目预告</h2>
          <span class="stat-pill week">目标压力 ${run.weekTarget}</span>
        </div>
        <div class="muted">四周压力阶梯：[180 → 440 → 860 → 1440]（当前第 ${run.week} 周）</div>
        ${
          edInfo
            ? `<div class="notice-box warn">
                 <strong>🎬 本周特殊场次：${escapeHtml(edInfo.name)}</strong> <span class="mini-pill">真实录播 ${escapeHtml(edInfo.date)}</span><br>
                 ${escapeHtml(edInfo.rule_desc)}
               </div>`
            : run.week === 4
              ? `<div class="notice-box danger">⚔️ 关底 Boss 周！不叠加特殊场次。</div>`
              : `<div class="muted">本周为常规周一～周六电台周（5 个回放日）。</div>`
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${run.week === 4 ? '🚨 本周关底 Boss 正面迎战' : '🔭 W4 关底 Boss 明牌预告'}</h3>
        </div>
        ${renderBossBannerSlot({
          bossId: run.bossId,
          bossName: bossInfo?.name || run.bossId,
          bossDesc: bossInfo?.mechanic_desc || '',
          tagName: tagInfo?.name || null,
          tagDesc: tagInfo?.desc || null,
          isCurrentBossWeek: run.week === 4,
        })}
        ${
          run.bossId === 'boss_05'
            ? `<div class="notice-box danger">⚠️ 走廊反震提醒：单日第 7 次真实触发起，每次触发扣 4 HP 且主解压减半！请留意阵容触发频次。</div>`
            : ''
        }
      </div>
    `;
  }

  function renderMondaySegPhase(run: ActiveRunState): string {
    const edId = getActiveEditionId(run);
    const segName = SEGMENT_NAMES[run.mondaySeg];
    const selectedCand =
      run.selectedCandidateIdx !== null ? run.currentOffer[run.selectedCandidateIdx] || null : null;

    let quizHtml = '';
    if (run.mondaySeg === 2) {
      if (edId === 'ed_06') {
        quizHtml = `<div class="panel"><div class="notice-box">🎬 LIVE 后场次规则生效：本周跳过提问箱原话真假题。</div></div>`;
      } else if (run.quizState) {
        const q = QUESTION_BY_ID[run.quizState.questionId];
        const trueQuote = q ? QUOTE_BY_ID[q.true_quote_id] : null;
        if (q) {
          quizHtml = `
            <div class="panel">
              <div class="panel-header">
                <h3 class="panel-title">📮 提问箱插播：历史原话真假题（可跳过）</h3>
                ${
                  !run.quizState.answered && !run.quizState.skipped
                    ? `<button type="button" class="btn btn-sm btn-ghost" data-action="skip-quiz">跳过真题</button>`
                    : ''
                }
              </div>
              <div style="font-size:13px;font-weight:600;">${escapeHtml(q.prompt)}</div>
              <div class="muted">${escapeHtml(DISCLAIMER_NOTE)} · 答题不消耗任何战斗随机数。</div>
              ${
                run.quizState.skipped
                  ? `<div class="muted">已跳过本题，可专心挑选下方卡组。</div>`
                  : `<div class="slot-grid">
                       ${q.options
                         .map((opt, idx) => {
                           let cls = 'quiz-option';
                           if (run.quizState?.answered) {
                             if (opt.is_verbatim) cls += ' correct';
                             else if (run.quizState.selectedIndex === idx) cls += ' wrong';
                           }
                           return `<button type="button" class="${cls}" ${run.quizState?.answered ? 'disabled' : ''} data-action="answer-quiz" data-idx="${idx}">${idx + 1}. ${escapeHtml(opt.text)}</button>`;
                         })
                         .join('')}
                     </div>`
              }
              ${
                run.quizState.answered
                  ? `<div class="notice-box ${run.quizState.isCorrect ? '' : 'warn'}">
                       ${run.quizState.isCorrect ? '🎉 考据命中！' : '💡 差一点！'} ${escapeHtml(run.quizState.rewardText || '')}
                     </div>
                     ${renderBilibiliComplianceBlock(trueQuote, trueQuote?.verbatim_quote || '')}`
                  : ''
              }
            </div>
          `;
        }
      }
    }

    let swapPreviewHtml = '';
    if (selectedCand && ui.previewSwapSlotIdx !== null && run.slots[ui.previewSwapSlotIdx]) {
      const prev = previewSlotReplacement(run, ui.previewSwapSlotIdx, selectedCand);
      const deltaSign = prev.scoreDelta >= 0 ? '+' : '';
      const oldInfo = CARD_INFO_BY_ID[run.slots[ui.previewSwapSlotIdx].id];
      const newInfo = CARD_INFO_BY_ID[selectedCand.id];
      swapPreviewHtml = `
        <div class="panel" style="border-color:var(--accent-cyan);">
          <div class="panel-header">
            <h3 class="panel-title">🔍 替换预览：#${ui.previewSwapSlotIdx + 1}「${escapeHtml(oldInfo?.name || '')}」→「${escapeHtml(newInfo?.name || '')}」</h3>
          </div>
          <div class="card-stats-row">
            <span class="stat-chip">期望日解压 ${prev.scoreBefore.toFixed(1)} → ${prev.scoreAfter.toFixed(1)} (${deltaSign}${prev.scoreDelta.toFixed(1)})</span>
            <span class="stat-chip">${prev.inheritedLv1 ? `Lv${prev.oldLevel} → 继承 Lv1` : '无继承 (Lv0)'}</span>
          </div>
          <div class="muted">⚠️ 仅继承 Lv1 等级投资，绝不继承旧卡的 upgrade_mode 或充能状态；离场旧卡重置为 Lv0 回归卡池。</div>
          ${prev.chainWarnings.map((w) => `<div class="notice-box warn">${escapeHtml(w)}</div>`).join('')}
          ${
            prev.routeChangedTo
              ? `<div class="notice-box">🎯 路线承诺变更：${escapeHtml(prev.routeChangedFrom || '未定')} → ${escapeHtml(prev.routeChangedTo)}</div>`
              : ''
          }
          <button type="button" class="btn btn-primary btn-block" data-action="confirm-seg-swap" data-slot="${ui.previewSwapSlotIdx}">确认换入 #${ui.previewSwapSlotIdx + 1} 号槽</button>
        </div>
      `;
    }

    return `
      ${renderAvatarSlot(getCurrentAvatarState(run), `周一 · 段落 ${run.mondaySeg}/3：${segName}`)}

      ${quizHtml}

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">周一 ${run.mondaySeg}/3 · ${segName}</h2>
            <div class="panel-sub">${edId === 'ed_05' ? '提问箱专场：4 选 1（冷场卡权重 ×1.35）' : '常规 3 选 1 · 选中一张后点击下方槽位预览替换'}</div>
          </div>
          ${
            run.commitState.committedRoute
              ? renderRouteBadgeSlot(run.commitState.committedRoute)
              : ''
          }
        </div>

        ${
          run.pityTriggeredSeg
            ? `<div class="notice-box warn">✨ 路线共鸣保底触发：已将本路线终局核心卡放入候选（仅保证可见，绝不强迫换入）。</div>`
            : ''
        }

        <div class="slot-grid">
          ${run.currentOffer
            .map((card, idx) =>
              renderCardHtml({
                card,
                isSelected: run.selectedCandidateIdx === idx,
                isPityInjected: run.pityTriggeredSeg && card.is_endgame,
                footerHtml: `<button type="button" class="btn btn-sm ${run.selectedCandidateIdx === idx ? 'btn-primary' : 'btn-secondary'} btn-block" data-action="select-candidate" data-idx="${idx}">${run.selectedCandidateIdx === idx ? '已选中（点下方槽位替换）' : '选择这张卡'}</button>`,
              })
            )
            .join('')}
        </div>
      </div>

      ${swapPreviewHtml}

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">当前节目单槽位（点击槽位预览替换）</h3>
        </div>
        <div class="slot-grid">
          ${run.slots
            .map((card, slotIdx) =>
              renderCardHtml({
                card,
                slotIdx,
                isSelected: ui.previewSwapSlotIdx === slotIdx,
                compactQuote: true,
                footerHtml: selectedCand
                  ? `<button type="button" class="btn btn-sm btn-secondary btn-block" data-action="preview-seg-swap" data-slot="${slotIdx}">预览替换 #${slotIdx + 1} 号位</button>`
                  : '',
              })
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderOvertimePhase(run: ActiveRunState): string {
    const edId = getActiveEditionId(run);
    const penaltyPct = edId === 'ed_02' ? 0.04 : 0.08;
    const newTarget = Math.round(run.weekTarget * (1 + penaltyPct));
    const selectedCand =
      run.selectedCandidateIdx !== null ? run.overtimeOffer[run.selectedCandidateIdx] || null : null;

    let swapPreviewHtml = '';
    if (selectedCand && ui.previewSwapSlotIdx !== null && run.slots[ui.previewSwapSlotIdx]) {
      const prev = previewSlotReplacement(run, ui.previewSwapSlotIdx, selectedCand);
      swapPreviewHtml = `
        <div class="panel" style="border-color:var(--accent-rose);">
          <h3 class="panel-title">🌙 加播替换预览（#${ui.previewSwapSlotIdx + 1} 号位）</h3>
          <div class="card-stats-row">
            <span class="stat-chip">期望日解压 ${prev.scoreBefore.toFixed(1)} → ${prev.scoreAfter.toFixed(1)}</span>
            <span class="stat-chip">本周目标 ${run.weekTarget} → ${newTarget}</span>
          </div>
          ${prev.chainWarnings.map((w) => `<div class="notice-box warn">${escapeHtml(w)}</div>`).join('')}
          <button type="button" class="btn btn-danger btn-block" data-action="confirm-overtime-swap" data-slot="${ui.previewSwapSlotIdx}">确认熬夜加播（目标涨至 ${newTarget}）</button>
        </div>
      `;
    }

    return `
      ${renderAvatarSlot('overtime')}

      <div class="panel">
        <h2 class="panel-title">🌙 熬夜加时明牌二选一（方案 A）</h2>
        <div class="toggle-group">
          <div class="panel" style="padding:10px;">
            <strong>准点收播</strong>
            <div class="muted">直接获得 <strong>+${ECONOMY_BASELINE.overtime_ontime_heat}🔥</strong> 热度，本周目标压力保持 <strong>${run.weekTarget}</strong> 不变。</div>
            <button type="button" class="btn btn-amber btn-block" data-action="choose-ontime">准点收播 (+8🔥)</button>
          </div>
          <div class="panel" style="padding:10px;">
            <strong>熬夜加播</strong>
            <div class="muted">从下方 2 张 <strong>Lv0 高稀有明牌</strong> 中选 1 张换入，代价是本周目标压力 <strong>+${Math.round(penaltyPct * 100)}%</strong>（→ ${newTarget}）${edId === 'ed_02' ? '（微早版减半）' : ''}。</div>
          </div>
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title">加播高稀有明牌（Lv0 · 2 选 1）</h3>
        <div class="slot-grid">
          ${run.overtimeOffer
            .map((card, idx) =>
              renderCardHtml({
                card,
                isSelected: run.selectedCandidateIdx === idx,
                footerHtml: `<button type="button" class="btn btn-sm ${run.selectedCandidateIdx === idx ? 'btn-primary' : 'btn-secondary'} btn-block" data-action="select-candidate" data-idx="${idx}">${run.selectedCandidateIdx === idx ? '已选中（点下方槽位预览）' : '选中此明牌'}</button>`,
              })
            )
            .join('')}
        </div>
      </div>

      ${swapPreviewHtml}

      <div class="panel">
        <h3 class="panel-title">选择加播替换槽位</h3>
        <div class="slot-grid">
          ${run.slots
            .map((card, slotIdx) =>
              renderCardHtml({
                card,
                slotIdx,
                compactQuote: true,
                isSelected: ui.previewSwapSlotIdx === slotIdx,
                footerHtml: selectedCand
                  ? `<button type="button" class="btn btn-sm btn-secondary btn-block" data-action="preview-seg-swap" data-slot="${slotIdx}">预览加播替换 #${slotIdx + 1}</button>`
                  : '',
              })
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderWorkbenchPhase(run: ActiveRunState): string {
    const edId = getActiveEditionId(run);
    const pEffs = getSlotEffectiveProbPreviews(run);
    const curScore = getLineupAnalyticalScore(run);
    const curDev = run.deviceId ? DEVICE_INFO_BY_ID[run.deviceId] : null;
    const baseDevPrice = edId === 'ed_06' ? 6 : 10;
    const effectiveDevCost = run.deviceId ? Math.max(0, baseDevPrice - 5) : baseDevPrice;

    return `
      ${renderAvatarSlot(getCurrentAvatarState(run), '下播前整理台 · 强化 / 买设备 / 扩第5槽 / 无限调序')}

      <div class="panel">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">🎛️ 节目单站位（无限重排）</h2>
            <div class="panel-sub">当前期望日解压评分：<strong>${curScore.toFixed(1)}</strong> · 目标 ${run.weekTarget}</div>
          </div>
          <button type="button" class="btn btn-sm btn-secondary" data-action="apply-suggested-order">✨ 参考站位</button>
        </div>
        <div class="muted">提示：垫话放左侧、收尾放右侧。点「选定交换」后再点另一张卡即可互换，或用 ← / → 移位。</div>

        <div class="slot-grid">
          ${run.slots
            .map((card, idx) => {
              const nextLv = card.upgrade_level + 1;
              const upgCost = card.upgrade_level === 0 ? 12 : card.upgrade_level === 1 ? 20 : null;
              const curStats = getUpgradedStats(card);
              const nextStats = upgCost !== null ? getUpgradedStats({ ...card, upgrade_level: nextLv }) : null;
              const upgHint =
                upgCost !== null && nextStats
                  ? card.upgrade_mode === 'cold_safe'
                    ? `概率不变(${curStats.prob}%), 解压 ${curStats.relief.toFixed(1)}→${nextStats.relief.toFixed(1)} (×1.50)`
                    : `概率 ${curStats.prob}%→${nextStats.prob}% (+15%), 解压 ${curStats.relief.toFixed(1)}→${nextStats.relief.toFixed(1)} (×1.35)`
                  : '已达最高等级 Lv2';

              const isSwapSource = ui.workbenchSwapFromIdx === idx;
              const swapLabel =
                ui.workbenchSwapFromIdx === null
                  ? '交换'
                  : isSwapSource
                    ? '取消交换'
                    : `换到 #${ui.workbenchSwapFromIdx + 1}`;

              const footerHtml = `
                <div style="display:flex;flex-direction:column;gap:6px;width:100%;">
                  <div class="muted">${escapeHtml(upgHint)}${card.effects.some((e) => e.type === 'ON_COLD_PROC') ? ' · ON_COLD_PROC 副效果不随等级成长' : ''}</div>
                  <div class="hud-row">
                    <div class="hud-actions">
                      <button type="button" class="btn btn-sm btn-ghost" ${idx === 0 ? 'disabled' : ''} data-action="move-slot" data-idx="${idx}" data-dir="-1">←</button>
                      <button type="button" class="btn btn-sm btn-ghost" ${idx === run.slots.length - 1 ? 'disabled' : ''} data-action="move-slot" data-idx="${idx}" data-dir="1">→</button>
                      <button type="button" class="btn btn-sm ${isSwapSource ? 'btn-primary' : 'btn-ghost'}" data-action="swap-slot-tap" data-idx="${idx}">${swapLabel}</button>
                    </div>
                    ${
                      upgCost !== null
                        ? `<button type="button" class="btn btn-sm btn-amber" ${run.heat < upgCost ? 'disabled' : ''} data-action="upgrade-slot" data-idx="${idx}">强化 Lv${nextLv} (${upgCost}🔥)</button>`
                        : `<span class="mini-pill">Lv2 满级</span>`
                    }
                  </div>
                </div>
              `;

              return renderCardHtml({
                card,
                slotIdx: idx,
                pEffPreview: pEffs[idx]?.pEff,
                pEffNotes: pEffs[idx]?.notes,
                isSelected: isSwapSource,
                footerHtml,
              });
            })
            .join('')}
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">🔌 扩充第 5 节目槽</h3>
          <span class="mini-pill">${run.expandedSlot5 ? '已扩槽 (5/5)' : `未扩槽 (4/5) · ${ECONOMY_BASELINE.expand_slot_5_cost}🔥`}</span>
        </div>
        ${
          run.expandedSlot5
            ? `<div class="muted">本局第 5 槽已开启（整局限 1 次）。</div>`
            : `<button type="button" class="btn btn-secondary btn-block" ${run.heat < ECONOMY_BASELINE.expand_slot_5_cost ? 'disabled' : ''} data-action="expand-slot-5">
                 扩充第 5 槽并立即 3 选 1 补位（${ECONOMY_BASELINE.expand_slot_5_cost}🔥）
               </button>`
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">🎚️ 设备商店（每周限 1 次成功买换）</h3>
          <span class="mini-pill">${run.workbenchDeviceTradedThisWeek ? '本周已交易' : `可交易 · 净费 ${effectiveDevCost}🔥`}</span>
        </div>
        <div class="muted">
          当前设备：${curDev ? `${renderDeviceIconSlot(curDev.id)} <strong>${escapeHtml(curDev.name)}</strong> — ${escapeHtml(curDev.rule_desc)}` : '未装备（购入 10🔥，换购返 5🔥；LIVE 后减 4🔥）'}
        </div>
        <div class="slot-grid">
          ${run.workbenchDeviceOfferIds
            .map((dId) => {
              const dev = DEVICE_INFO_BY_ID[dId];
              if (!dev) return '';
              const delta = getLineupAnalyticalScore(run, run.slots, dev.id) - curScore;
              const disabled = run.workbenchDeviceTradedThisWeek || run.heat < effectiveDevCost;
              return `
                <div class="card-box">
                  <div class="hud-row">
                    <div style="display:flex;align-items:center;gap:8px;">
                      ${renderDeviceIconSlot(dev.id)}
                      <div>
                        <strong>${escapeHtml(dev.name)}</strong>
                        <div class="muted">${escapeHtml(dev.positioning)} · 期望日解压 ${delta >= 0 ? '+' : ''}${delta.toFixed(1)}</div>
                      </div>
                    </div>
                    <button type="button" class="btn btn-sm btn-amber" ${disabled ? 'disabled' : ''} data-action="buy-device" data-device-id="${escapeHtml(dev.id)}">
                      ${run.deviceId ? `换购 ${effectiveDevCost}🔥` : `购入 ${effectiveDevCost}🔥`}
                    </button>
                  </div>
                  <div class="muted">${escapeHtml(dev.rule_desc)}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderGoodnightPhase(): string {
    return `
      ${renderAvatarSlot('goodnight')}
      <div class="panel" style="text-align:center;padding:20px 14px;">
        <h2 class="panel-title">🌙 晚安！下播！</h2>
        <div class="muted" style="margin:6px 0 12px;">轴芯已接管周二～周六陪伴服回放…</div>
        <div class="danmaku-strip" style="justify-content:center;margin-bottom:14px;">
          ${CONSENSUS_DANMAKU.goodnight_danmaku
            .slice(0, 8)
            .map((d) => `<span class="danmaku-chip">${escapeHtml(d.text)}</span>`)
            .join('')}
        </div>
        <button type="button" class="btn btn-primary btn-block" data-action="enter-replay-now">查看周二～周六自动回放</button>
      </div>
    `;
  }

  function renderSettlementPhase(run: ActiveRunState): string {
    const isWin = run.outcome === 'win';
    const lastSummary = run.weekHistory[run.weekHistory.length - 1];
    const poster = BATTLE_REPORT_POSTERS.find((p) => p.outcome === (isWin ? 'win' : 'lose'));
    const letter = lastSummary
      ? renderListenerLetter(lastSummary, isWin ? 'win_ending' : 'lose_ending', run.bossId)
      : null;
    const reportText = buildBattleReportText(run);

    return `
      ${renderAvatarSlot(isWin ? 'win' : 'lose')}

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">${isWin ? '🎉 四周深夜电台收官通关！' : `💤 第 ${run.week} 周结束，先关灯休息`}</h2>
          <span class="stat-pill">${isWin ? 'VICTORY' : 'ENDED'}</span>
        </div>
        ${
          poster
            ? `<div class="card-quote">“${escapeHtml(poster.tagline)}” <span class="muted">(${escapeHtml(poster.quote_id || poster.source_label || '')})</span></div>`
            : ''
        }
        ${
          letter
            ? `<div class="notice-box fictional">🎭 ${escapeHtml(letter.fictionalNote)}</div>
               <div style="font-size:13px;line-height:1.65;">${escapeHtml(letter.renderedText)}</div>`
            : ''
        }
      </div>

      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">📋 战报摘要（可分享 / 复盘）</h3>
        </div>
        <pre class="report-pre">${escapeHtml(reportText)}</pre>
        <div class="hud-row">
          <button type="button" class="btn btn-primary btn-block" data-action="copy-battle-report">复制战报</button>
          <button type="button" class="btn btn-secondary btn-block" data-action="download-battle-report">下载战报 .txt</button>
        </div>
        <div class="hud-row">
          <button type="button" class="btn btn-ghost btn-block" data-action="open-codex">📚 原话图鉴</button>
          <button type="button" class="btn btn-ghost btn-block" data-action="open-save-modal">💾 备份存档</button>
        </div>
        <button type="button" class="btn btn-amber btn-block" data-action="start-fresh-from-settlement">🎙️ 用当前 Seed 或新 Seed 再开一局</button>
      </div>
    `;
  }

  function renderBottomBar(run: ActiveRunState | null): string {
    if (ui.codexOpen) return '';
    if (!run || run.phase === 'title') return '';

    if (run.phase === 'week_intro') {
      return `<div class="bottom-bar"><button type="button" class="btn btn-primary btn-block" data-action="begin-monday">开始第 ${run.week} 周 · 周一卡组段</button></div>`;
    }
    if (run.phase === 'monday_seg') {
      return `<div class="bottom-bar"><button type="button" class="btn btn-amber btn-block" data-action="skip-monday-seg">本段不换卡 · 领取 +${ECONOMY_BASELINE.non_swap_heat_bonus}🔥</button></div>`;
    }
    if (run.phase === 'workbench') {
      return `<div class="bottom-bar"><button type="button" class="btn btn-primary btn-block" data-action="sign-off-goodnight">🌙 【晚安！下播！】开始周二～周六回放</button></div>`;
    }
    if (run.phase === 'replay' && run.lastWeekResult) {
      const total = flattenReplayEvents(run.lastWeekResult).length;
      const finished = run.replayCursor >= total;
      if (!finished) {
        return `<div class="bottom-bar"><button type="button" class="btn btn-amber btn-block" data-action="replay-skip">跳过剩余动画 · 立即看周结算</button></div>`;
      }
      const res = run.lastWeekResult;
      if (res.runDefeated || (run.week === 4 && res.cleared)) {
        return `<div class="bottom-bar"><button type="button" class="btn btn-primary btn-block" data-action="finish-week-to-settlement">进入终局片尾结算</button></div>`;
      }
      return `<div class="bottom-bar"><button type="button" class="btn btn-primary btn-block" data-action="advance-next-week">收下 +${res.heatGain}🔥 · 进入第 ${run.week + 1} 周</button></div>`;
    }
    return '';
  }

  function render(): void {
    const root = appRoot;
    if (!root) return;
    const run = saveState.activeRun;

    let bodyHtml = '';
    if (ui.codexOpen) {
      bodyHtml = renderCodexScreen({
        unlockedQuoteIds: saveState.unlockedQuoteIds,
        filterMode: ui.codexFilter,
        searchQuery: ui.codexSearch,
      });
    } else if (!run || run.phase === 'title') {
      bodyHtml = renderTitlePhase();
    } else if (run.phase === 'week_intro') {
      bodyHtml = renderWeekIntroPhase(run);
    } else if (run.phase === 'monday_seg') {
      bodyHtml = renderMondaySegPhase(run);
    } else if (run.phase === 'overtime') {
      bodyHtml = renderOvertimePhase(run);
    } else if (run.phase === 'workbench') {
      bodyHtml = renderWorkbenchPhase(run);
    } else if (run.phase === 'goodnight') {
      bodyHtml = renderGoodnightPhase();
    } else if (run.phase === 'replay') {
      bodyHtml = renderReplayScreen(run, ui.replayDayFilter);
    } else if (run.phase === 'settlement') {
      bodyHtml = renderSettlementPhase(run);
    }

    let modalHtml = '';
    if (run?.slot5ExpandOffer && run.slot5ExpandOffer.length > 0) {
      modalHtml = renderSlot5ExpandModal(run, run.slot5ExpandOffer);
    } else if (ui.errorReportModal) {
      modalHtml = renderErrorReportModal(ui.errorReportModal);
    } else if (ui.quoteDetailModal) {
      modalHtml = renderQuoteDetailModal(ui.quoteDetailModal);
    } else if (ui.saveModalOpen) {
      modalHtml = renderSaveModal({
        save: saveState,
        importText: ui.saveImportText,
        feedbackMsg: ui.saveFeedback,
      });
    }

    root.innerHTML = `
      <div class="phone-shell">
        ${renderTopHud(run)}
        <main class="main-scroll">
          ${ui.toastText ? `<div class="notice-box">${escapeHtml(ui.toastText)}</div>` : ''}
          ${bodyHtml}
        </main>
        ${renderBottomBar(run)}
      </div>
      ${modalHtml}
    `;
  }

  function startReplayLoop(): void {
    stopTimers();
    const run = saveState.activeRun;
    if (!run || run.phase !== 'replay' || !run.lastWeekResult) return;
    const total = flattenReplayEvents(run.lastWeekResult).length;
    if (run.replayCursor >= total) return;

    const intervalMs = run.replaySpeed === 2 ? 220 : 480;
    replayTimerId = window.setInterval(() => {
      const cur = saveState.activeRun;
      if (!cur || cur.phase !== 'replay' || !cur.lastWeekResult) {
        stopTimers();
        return;
      }
      const maxLen = flattenReplayEvents(cur.lastWeekResult).length;
      if (cur.replayCursor >= maxLen) {
        stopTimers();
        return;
      }
      setActiveRun({ ...cur, replayCursor: cur.replayCursor + 1 });
      render();
      if (cur.replayCursor + 1 >= maxLen) {
        stopTimers();
      }
    }, intervalMs);
  }

  function advanceAfterMondaySeg(runAfterAction: ActiveRunState): void {
    ui.previewSwapSlotIdx = null;
    if (runAfterAction.mondaySeg < 3) {
      const nextSeg = (runAfterAction.mondaySeg + 1) as 1 | 2 | 3;
      const { run, unlockedQuotes } = beginMondaySegment(runAfterAction, nextSeg);
      unlockQuotes(unlockedQuotes);
      setActiveRun(run);
    } else {
      const { run, unlockedQuotes } = enterOvertimePhase(runAfterAction);
      unlockQuotes(unlockedQuotes);
      setActiveRun(run);
    }
    render();
  }

  function archiveCompletedRun(run: ActiveRunState, outcome: 'win' | 'lose'): ActiveRunState {
    const finished: ActiveRunState = {
      ...run,
      phase: 'settlement',
      outcome,
    };
    const alreadyLogged = saveState.runHistory.some(
      (h) => h.runSeed === run.runSeed && h.weekReached === run.week && h.outcome === outcome
    );
    const nextHistory = alreadyLogged
      ? saveState.runHistory
      : [
          ...saveState.runHistory,
          {
            runSeed: run.runSeed,
            outcome,
            weekReached: run.week,
            bossId: run.bossId,
            bossTagId: run.bossTagId,
            hpEnd: run.hp,
            finishedAt: new Date().toISOString(),
            lineupIds: run.slots.map((s) => s.id),
            deviceId: run.deviceId,
          },
        ];
    saveState = persistLocalSave({
      ...saveState,
      activeRun: finished,
      runHistory: nextHistory,
    });
    return finished;
  }

  document.addEventListener('input', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.id === 'seed-input') {
      ui.seedInput = (target as HTMLInputElement).value;
    } else if (target.id === 'codex-search-input') {
      ui.codexSearch = (target as HTMLInputElement).value;
      render();
      const el = document.getElementById('codex-search-input') as HTMLInputElement | null;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    } else if (target.id === 'save-code-import') {
      ui.saveImportText = (target as HTMLTextAreaElement).value;
    } else if (target.id === 'error-report-note' && ui.errorReportModal) {
      ui.errorReportModal.userNote = (target as HTMLTextAreaElement).value;
      ui.errorReportModal.copied = false;
    }
  }, { signal });

  document.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement | null;
    if (!target || target.id !== 'save-file-input') return;
    const file = target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const restored = decodeSaveCode(text);
        saveState = persistLocalSave(restored);
        ui.saveFeedback = '✅ 已从 .json 文件成功恢复存档！';
        ui.codexOpen = false;
        render();
      } catch (err) {
        ui.saveFeedback = `❌ 导入失败：${err instanceof Error ? err.message : String(err)}`;
        render();
      }
    };
    reader.readAsText(file);
  }, { signal });

  document.addEventListener('click', async (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const run = saveState.activeRun;

    switch (action) {
      case 'random-seed': {
        ui.seedInput = generateRandomSeed();
        render();
        break;
      }
      case 'copy-seed': {
        try {
          await navigator.clipboard.writeText(ui.seedInput);
          showToast(`已复制 Seed：${ui.seedInput}`);
        } catch {
          showToast(`当前 Seed：${ui.seedInput}`);
        }
        break;
      }
      case 'set-boss-mode': {
        ui.bossMode = target.dataset.mode === 'all' ? 'all' : 'slice';
        render();
        break;
      }
      case 'set-tag-mode': {
        ui.enableTag = target.dataset.tag === '1';
        render();
        break;
      }
      case 'start-new-run': {
        stopTimers();
        const { run: newRun } = createNewRun({
          runSeed: ui.seedInput,
          bossMode: ui.bossMode,
          enableTag: ui.enableTag,
        });
        ui.seedInput = newRun.runSeed;
        ui.previewSwapSlotIdx = null;
        ui.workbenchSwapFromIdx = null;
        ui.codexOpen = false;
        setActiveRun(newRun);
        render();
        break;
      }
      case 'resume-run': {
        if (run) {
          ui.codexOpen = false;
          render();
          if (run.phase === 'replay') startReplayLoop();
        }
        break;
      }
      case 'go-title': {
        stopTimers();
        if (run) {
          ui.seedInput = run.runSeed;
          setActiveRun({ ...run, phase: 'title' });
        }
        render();
        break;
      }
      case 'begin-monday': {
        if (!run) return;
        const { run: nextRun, unlockedQuotes } = beginMondaySegment(run, 1);
        unlockQuotes(unlockedQuotes);
        ui.previewSwapSlotIdx = null;
        setActiveRun(nextRun);
        render();
        break;
      }
      case 'select-candidate': {
        if (!run) return;
        const idx = Number(target.dataset.idx);
        ui.previewSwapSlotIdx = null;
        setActiveRun({ ...run, selectedCandidateIdx: idx });
        render();
        break;
      }
      case 'preview-seg-swap': {
        ui.previewSwapSlotIdx = Number(target.dataset.slot);
        render();
        break;
      }
      case 'confirm-seg-swap': {
        if (!run || run.selectedCandidateIdx === null) return;
        const cand = run.currentOffer[run.selectedCandidateIdx];
        const slotIdx = Number(target.dataset.slot);
        if (!cand) return;
        const { nextSlots } = applySlotSwap(run.slots, slotIdx, cand, { slotInheritLv1: true });
        const nextCommit = resolveRouteCommitment(nextSlots, run.commitState, { maxRebinds: 1 });
        unlockQuotes(collectQuotesFromCards([cand]));
        advanceAfterMondaySeg({
          ...run,
          slots: nextSlots,
          commitState: nextCommit,
        });
        break;
      }
      case 'skip-monday-seg': {
        if (!run) return;
        advanceAfterMondaySeg({
          ...run,
          heat: run.heat + ECONOMY_BASELINE.non_swap_heat_bonus,
        });
        break;
      }
      case 'skip-quiz': {
        if (!run || !run.quizState) return;
        setActiveRun({
          ...run,
          quizState: { ...run.quizState, skipped: true },
        });
        render();
        break;
      }
      case 'answer-quiz': {
        if (!run || !run.quizState || run.quizState.answered) return;
        const q = QUESTION_BY_ID[run.quizState.questionId];
        if (!q) return;
        const idx = Number(target.dataset.idx);
        const opt = q.options[idx];
        const isCorrect = !!opt?.is_verbatim;
        const heatReward = isCorrect ? 2 : 1;
        const rewardText = isCorrect
          ? '获得考据奖励 +2🔥 热度！并解锁该原话条目。'
          : '获得参与提示 +1🔥 热度：建议将垫话类卡放在左槽、终局收尾卡放在右槽。';
        unlockQuotes([q.true_quote_id]);
        setActiveRun({
          ...run,
          heat: run.heat + heatReward,
          quizState: {
            ...run.quizState,
            answered: true,
            selectedIndex: idx,
            isCorrect,
            rewardText,
          },
        });
        render();
        break;
      }
      case 'choose-ontime': {
        if (!run) return;
        const wbRun = enterWorkbenchPhase({
          ...run,
          heat: run.heat + ECONOMY_BASELINE.overtime_ontime_heat,
          overtimeTakenThisWeek: false,
        });
        ui.previewSwapSlotIdx = null;
        setActiveRun(wbRun);
        render();
        break;
      }
      case 'confirm-overtime-swap': {
        if (!run || run.selectedCandidateIdx === null) return;
        const cand = run.overtimeOffer[run.selectedCandidateIdx];
        const slotIdx = Number(target.dataset.slot);
        if (!cand) return;
        const edId = getActiveEditionId(run);
        const penaltyPct = edId === 'ed_02' ? 0.04 : 0.08;
        const newTarget = Math.round(run.weekTarget * (1 + penaltyPct));
        const { nextSlots } = applySlotSwap(run.slots, slotIdx, cand, { slotInheritLv1: true });
        const nextCommit = resolveRouteCommitment(nextSlots, run.commitState, { maxRebinds: 1 });
        unlockQuotes(collectQuotesFromCards([cand]));
        const wbRun = enterWorkbenchPhase({
          ...run,
          slots: nextSlots,
          commitState: nextCommit,
          weekTarget: newTarget,
          overtimeTakenThisWeek: true,
        });
        ui.previewSwapSlotIdx = null;
        setActiveRun(wbRun);
        render();
        break;
      }
      case 'move-slot': {
        if (!run) return;
        const idx = Number(target.dataset.idx);
        const dir = Number(target.dataset.dir);
        const swapIdx = idx + dir;
        if (swapIdx < 0 || swapIdx >= run.slots.length) return;
        const next = run.slots.slice();
        [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
        ui.workbenchSwapFromIdx = null;
        setActiveRun({ ...run, slots: next });
        render();
        break;
      }
      case 'swap-slot-tap': {
        if (!run) return;
        const idx = Number(target.dataset.idx);
        if (ui.workbenchSwapFromIdx === null) {
          ui.workbenchSwapFromIdx = idx;
          render();
          break;
        }
        if (ui.workbenchSwapFromIdx === idx) {
          ui.workbenchSwapFromIdx = null;
          render();
          break;
        }
        const next = run.slots.slice();
        [next[ui.workbenchSwapFromIdx], next[idx]] = [next[idx], next[ui.workbenchSwapFromIdx]];
        ui.workbenchSwapFromIdx = null;
        setActiveRun({ ...run, slots: next });
        render();
        break;
      }
      case 'apply-suggested-order': {
        if (!run) return;
        const ordered = getSuggestedOrder(run);
        ui.workbenchSwapFromIdx = null;
        setActiveRun({ ...run, slots: ordered });
        showToast('已按当前可见属性调整为参考站位');
        break;
      }
      case 'upgrade-slot': {
        if (!run) return;
        const idx = Number(target.dataset.idx);
        const card = run.slots[idx];
        if (!card || card.upgrade_level >= 2) return;
        const cost = card.upgrade_level === 0 ? 12 : 20;
        if (run.heat < cost) return;
        const nextSlots = run.slots.slice();
        nextSlots[idx] = { ...card, upgrade_level: card.upgrade_level + 1 };
        setActiveRun({
          ...run,
          heat: run.heat - cost,
          slots: nextSlots,
        });
        render();
        break;
      }
      case 'buy-device': {
        if (!run || run.workbenchDeviceTradedThisWeek) return;
        const devId = target.dataset.deviceId;
        if (!devId) return;
        const edId = getActiveEditionId(run);
        const basePrice = edId === 'ed_06' ? 6 : 10;
        const cost = run.deviceId ? Math.max(0, basePrice - 5) : basePrice;
        if (run.heat < cost) return;
        setActiveRun({
          ...run,
          heat: run.heat - cost,
          deviceId: devId,
          workbenchDeviceTradedThisWeek: true,
        });
        render();
        break;
      }
      case 'expand-slot-5': {
        if (!run || run.expandedSlot5 || run.heat < ECONOMY_BASELINE.expand_slot_5_cost) return;
        const draftRng = createStreamRng(run.runSeed, 'draft', `w${run.week}_slot5`);
        const fillOffer = drawDraftOptions({
          draftRng,
          week: run.week,
          count: 3,
          ownedCards: run.slots,
          deviceId: run.deviceId,
          specialEditionId: null,
          isOvertime: false,
        });
        const nextSeen = new Set(run.endgameSeenIds);
        for (const c of fillOffer) {
          if (c.is_endgame) nextSeen.add(c.id);
        }
        unlockQuotes(collectQuotesFromCards(fillOffer));
        setActiveRun({
          ...run,
          heat: run.heat - ECONOMY_BASELINE.expand_slot_5_cost,
          expandedSlot5: true,
          slot5ExpandOffer: fillOffer,
          endgameSeenIds: Array.from(nextSeen),
          draftStepsConsumed: run.draftStepsConsumed + 1,
        });
        render();
        break;
      }
      case 'pick-slot5-card': {
        if (!run || !run.slot5ExpandOffer) return;
        const idx = Number(target.dataset.idx);
        const chosen = run.slot5ExpandOffer[idx];
        if (!chosen) return;
        const nextSlots = [...run.slots, chosen];
        const nextCommit = resolveRouteCommitment(nextSlots, run.commitState, { maxRebinds: 1 });
        unlockQuotes(collectQuotesFromCards([chosen]));
        setActiveRun({
          ...run,
          slots: nextSlots,
          commitState: nextCommit,
          slot5ExpandOffer: null,
        });
        render();
        break;
      }
      case 'sign-off-goodnight': {
        if (!run) return;
        stopTimers();
        const { run: battleRun } = executeWeekBattle(run);
        const gnRun: ActiveRunState = {
          ...battleRun,
          phase: 'goodnight',
        };
        setActiveRun(gnRun);
        ui.replayDayFilter = 'cursor';
        render();
        goodnightTimerId = window.setTimeout(() => {
          const cur = saveState.activeRun;
          if (cur && cur.phase === 'goodnight') {
            setActiveRun({ ...cur, phase: 'replay', replayCursor: 1 });
            render();
            startReplayLoop();
          }
        }, 950);
        break;
      }
      case 'enter-replay-now': {
        if (!run) return;
        stopTimers();
        setActiveRun({ ...run, phase: 'replay', replayCursor: 1 });
        render();
        startReplayLoop();
        break;
      }
      case 'replay-speed': {
        if (!run) return;
        const speed = target.dataset.speed === '2' ? 2 : 1;
        setActiveRun({ ...run, replaySpeed: speed });
        render();
        startReplayLoop();
        break;
      }
      case 'replay-skip': {
        if (!run || !run.lastWeekResult) return;
        stopTimers();
        const total = flattenReplayEvents(run.lastWeekResult).length;
        setActiveRun({ ...run, replayCursor: total });
        render();
        break;
      }
      case 'replay-day-tab': {
        const val = target.dataset.day;
        ui.replayDayFilter = val === 'cursor' ? 'cursor' : Number(val);
        render();
        break;
      }
      case 'finish-week-to-settlement': {
        if (!run || !run.lastWeekResult) return;
        stopTimers();
        const res = run.lastWeekResult;
        const updatedRun: ActiveRunState = {
          ...run,
          hp: res.hp,
          heat: run.heat + res.heatGain,
        };
        const outcome: 'win' | 'lose' = res.runDefeated ? 'lose' : 'win';
        archiveCompletedRun(updatedRun, outcome);
        render();
        break;
      }
      case 'advance-next-week': {
        if (!run || !run.lastWeekResult) return;
        stopTimers();
        const res = run.lastWeekResult;
        const nextWeek = run.week + 1;
        const nextRun: ActiveRunState = {
          ...run,
          week: nextWeek,
          phase: 'week_intro',
          mondaySeg: 1,
          hp: res.hp,
          heat: run.heat + res.heatGain,
          weekTarget: ECONOMY_BASELINE.week_targets[nextWeek - 1] || 1440,
          overtimeTakenThisWeek: false,
          pityTriggeredSeg: false,
          currentOffer: [],
          selectedCandidateIdx: null,
          quizState: null,
          overtimeOffer: [],
          workbenchDeviceOfferIds: [],
          workbenchDeviceTradedThisWeek: false,
          slot5ExpandOffer: null,
          lastWeekResult: null,
          replayCursor: 0,
        };
        setActiveRun(nextRun);
        render();
        break;
      }
      case 'start-fresh-from-settlement': {
        stopTimers();
        ui.seedInput = generateRandomSeed();
        setActiveRun(null);
        render();
        break;
      }
      case 'open-codex': {
        ui.codexOpen = true;
        render();
        break;
      }
      case 'close-codex': {
        ui.codexOpen = false;
        render();
        break;
      }
      case 'codex-filter': {
        ui.codexFilter = target.dataset.mode === 'all' ? 'all' : 'unlocked';
        render();
        break;
      }
      case 'open-quote-detail': {
        const quoteId = target.dataset.quoteId || '';
        const displayedText = target.dataset.displayText || '';
        if (quoteId) unlockQuotes([quoteId]);
        ui.quoteDetailModal = { quoteId, displayedText };
        render();
        break;
      }
      case 'open-error-report': {
        const quoteId = target.dataset.quoteId || '';
        const displayedText = target.dataset.displayText || '';
        ui.quoteDetailModal = null;
        ui.errorReportModal = { quoteId, displayedText, userNote: '', copied: false };
        render();
        break;
      }
      case 'copy-error-report': {
        if (!ui.errorReportModal) return;
        const q = QUOTE_BY_ID[ui.errorReportModal.quoteId] || {
          quote_id: ui.errorReportModal.quoteId,
          quote_tier: 'verbatim',
          askbox_state: 'unknown',
          allow_bilibili_jump: false,
        };
        const payload = buildQuoteErrorReport({
          quote: q,
          packVersion: PACK_VERSION,
          displayedText: ui.errorReportModal.displayedText,
          userNote: ui.errorReportModal.userNote,
        });
        try {
          await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
          ui.errorReportModal.copied = true;
          render();
        } catch {
          showToast('复制失败，请手动全选文本框复制');
        }
        break;
      }
      case 'download-error-report': {
        if (!ui.errorReportModal) return;
        const q = QUOTE_BY_ID[ui.errorReportModal.quoteId] || {
          quote_id: ui.errorReportModal.quoteId,
          quote_tier: 'verbatim',
          askbox_state: 'unknown',
          allow_bilibili_jump: false,
        };
        const payload = buildQuoteErrorReport({
          quote: q,
          packVersion: PACK_VERSION,
          displayedText: ui.errorReportModal.displayedText,
          userNote: ui.errorReportModal.userNote,
        });
        downloadTextFile(
          `joi_quote_report_${payload.quote_id}.json`,
          JSON.stringify(payload, null, 2)
        );
        break;
      }
      case 'open-save-modal': {
        ui.saveModalOpen = true;
        ui.saveFeedback = null;
        render();
        break;
      }
      case 'copy-save-code': {
        const el = document.getElementById('save-code-export') as HTMLTextAreaElement | null;
        if (el) {
          try {
            await navigator.clipboard.writeText(el.value);
            ui.saveFeedback = '✅ 存档码已复制到剪贴板！';
          } catch {
            ui.saveFeedback = '请手动长按或全选上方存档码复制。';
          }
          render();
        }
        break;
      }
      case 'download-save-json': {
        downloadTextFile(
          `joi_radio_zzz_save_${new Date().toISOString().slice(0, 10)}.json`,
          JSON.stringify(saveState, null, 2)
        );
        ui.saveFeedback = '✅ 已触发 .json 存档下载！';
        render();
        break;
      }
      case 'import-save-code': {
        try {
          const restored = decodeSaveCode(ui.saveImportText);
          saveState = persistLocalSave(restored);
          ui.saveFeedback = '✅ 存档恢复成功！';
          ui.codexOpen = false;
          render();
        } catch (err) {
          ui.saveFeedback = `❌ 导入失败：${err instanceof Error ? err.message : String(err)}`;
          render();
        }
        break;
      }
      case 'copy-battle-report': {
        if (!run) return;
        try {
          await navigator.clipboard.writeText(buildBattleReportText(run));
          showToast('✅ 战报已复制到剪贴板');
        } catch {
          showToast('请长按战报文本手动复制');
        }
        break;
      }
      case 'download-battle-report': {
        if (!run) return;
        downloadTextFile(
          `joi_radio_report_${run.runSeed}.txt`,
          buildBattleReportText(run),
          'text/plain;charset=utf-8'
        );
        break;
      }
      case 'close-modal': {
        ui.saveModalOpen = false;
        ui.quoteDetailModal = null;
        ui.errorReportModal = null;
        render();
        break;
      }
    }
  }, { signal });


  render();
  if (saveState.activeRun?.phase === 'replay') {
    startReplayLoop();
  }

  return () => {
    controller.abort();
    stopTimers();
  };
}
