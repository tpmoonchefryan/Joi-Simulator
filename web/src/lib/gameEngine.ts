import {
  BOSSES,
  DEFAULT_ENGINE_OPTS,
  SLICE_BOSS_IDS,
  SPECIAL_EDITIONS,
  STARTER_CARDS,
  analyticalOrderScore,
  applySlotSwap,
  computeEffectiveProb,
  createStreamRng,
  drawDraftOptions,
  drawShopDevices,
  getRouteEndgameId,
  makeCardInstance,
  previewGreedyOrder,
  resolveRouteCommitment,
  selectBossAndTag,
  simulateWeek,
  type CardInstance,
  type SimWeekResult,
} from './simBridge';
import type {
  ActiveRunState,
  CuratedLetterTemplate,
  QuizState,
  WeekSummaryRecord,
} from '../types/game';
import {
  BOSS_INFO_BY_ID,
  CARD_INFO_BY_ID,
  CURATED_QUESTIONS,
  ECONOMY_BASELINE,
  EDITION_INFO_BY_ID,
  LETTER_TEMPLATES,
  PACK_VERSION,
  TAG_INFO_BY_ID,
} from './contentCatalog';

export const DAY_NAMES = ['周二', '周三', '周四', '周五', '周六'];
export const SEGMENT_NAMES: Record<1 | 2 | 3, string> = {
  1: '卡组段',
  2: '提问箱段',
  3: '读弹幕段',
};

export function generateRandomSeed(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `ZZZ-${num}`;
}

export function createNewRun(params: {
  runSeed: string;
  bossMode: 'slice' | 'all';
  enableTag: boolean;
}): { run: ActiveRunState; unlockedQuotes: string[] } {
  const seed = params.runSeed.trim() || generateRandomSeed();
  const bossPool = params.bossMode === 'slice' ? SLICE_BOSS_IDS : BOSSES.map((b) => b.id);
  const { bossId, bossTagId } = selectBossAndTag(seed, bossPool, params.enableTag);

  // Draw non-repeating special editions for W2 and W3 on isolated `setup` stream
  const setupRng = createStreamRng(seed, 'setup', 'editions');
  const availEds = SPECIAL_EDITIONS.slice();
  const weekEditions: Array<string | null> = [null, null, null, null, null];
  for (let w = 2; w <= 3; w++) {
    const idx = setupRng.int(0, availEds.length - 1);
    weekEditions[w] = availEds.splice(idx, 1)[0].id;
  }

  const slots = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  const run: ActiveRunState = {
    version: PACK_VERSION,
    runSeed: seed,
    bossMode: params.bossMode,
    enableTag: params.enableTag,
    bossId,
    bossTagId,
    weekEditions,
    week: 1,
    phase: 'week_intro',
    mondaySeg: 1,
    hp: ECONOMY_BASELINE.initial_hp,
    heat: ECONOMY_BASELINE.initial_heat,
    slots,
    deviceId: null,
    expandedSlot5: false,
    weekTarget: ECONOMY_BASELINE.week_targets[0],
    overtimeTakenThisWeek: false,
    commitState: resolveRouteCommitment(slots, {}, { maxRebinds: 1 }),
    endgameSeenIds: [],
    pityTriggeredSeg: false,
    currentOffer: [],
    selectedCandidateIdx: null,
    segActionDone: false,
    quizState: null,
    askedQuestionIds: [],
    tacticalHintText: null,
    overtimeOffer: [],
    workbenchDeviceOfferIds: [],
    workbenchDeviceTradedThisWeek: false,
    slot5ExpandOffer: null,
    draftStepsConsumed: 0,
    quizStepsConsumed: 0,
    lastWeekResult: null,
    weekHistory: [],
    outcome: 'ongoing',
    replaySpeed: 1,
    replayCursor: 0,
  };

  return { run, unlockedQuotes: [] };
}

export function getActiveEditionId(run: ActiveRunState): string | null {
  return run.week === 4 ? null : run.weekEditions[run.week] || null;
}

export function getActiveBossId(run: ActiveRunState): string | null {
  return run.week === 4 ? run.bossId : null;
}

export function getEffectiveBossTagId(run: ActiveRunState): string | null {
  return run.week === 4 ? run.bossTagId : null;
}

export function collectQuotesFromCards(cards: CardInstance[]): string[] {
  const out: string[] = [];
  for (const c of cards) {
    const info = CARD_INFO_BY_ID[c.id];
    if (info && 'quote_id' in info && info.quote_id) {
      out.push(info.quote_id);
    }
  }
  return out;
}

export function beginMondaySegment(
  run: ActiveRunState,
  seg: 1 | 2 | 3
): { run: ActiveRunState; unlockedQuotes: string[] } {
  const curEd = getActiveEditionId(run);
  const count = curEd === 'ed_05' ? 4 : 3;

  let commitState = resolveRouteCommitment(run.slots, run.commitState, { maxRebinds: 1 });
  let forceEndgameCardId: string | null = null;
  let pityTriggeredSeg = false;

  if (!commitState.pityUsed && commitState.committedRoute && run.week >= 2 && seg === 2) {
    const candEgId = getRouteEndgameId(commitState.committedRoute);
    if (
      candEgId &&
      !run.endgameSeenIds.includes(candEgId) &&
      !run.slots.some((s) => s.id === candEgId)
    ) {
      forceEndgameCardId = candEgId;
      commitState = { ...commitState, pityUsed: true };
      pityTriggeredSeg = true;
    }
  }

  const draftRng = createStreamRng(run.runSeed, 'draft', `w${run.week}_seg${seg}`);
  const offer = drawDraftOptions({
    draftRng,
    week: run.week,
    count,
    ownedCards: run.slots,
    deviceId: run.deviceId,
    specialEditionId: curEd,
    isOvertime: false,
    forceEndgameCardId,
  });

  const nextSeen = new Set(run.endgameSeenIds);
  for (const c of offer) {
    if (c.is_endgame) nextSeen.add(c.id);
  }

  // Segment 2 includes skippable verbatim_quiz (unless ed_06 skip_quiz)
  let quizState: QuizState | null = null;
  const askedIds = run.askedQuestionIds.slice();
  if (seg === 2 && curEd !== 'ed_06') {
    const quizRng = createStreamRng(run.runSeed, 'quiz', `w${run.week}`);
    const avail = CURATED_QUESTIONS.filter((q) => !askedIds.includes(q.id));
    const pool = avail.length > 0 ? avail : CURATED_QUESTIONS;
    const pickedQ = quizRng.pick(pool);
    askedIds.push(pickedQ.id);
    quizState = {
      questionId: pickedQ.id,
      answered: false,
      selectedIndex: null,
      isCorrect: null,
      skipped: false,
      rewardText: null,
    };
  }

  const nextRun: ActiveRunState = {
    ...run,
    phase: 'monday_seg',
    mondaySeg: seg,
    commitState,
    endgameSeenIds: Array.from(nextSeen),
    pityTriggeredSeg,
    currentOffer: offer,
    selectedCandidateIdx: offer.length > 0 ? 0 : null,
    segActionDone: false,
    quizState,
    askedQuestionIds: askedIds,
    draftStepsConsumed: run.draftStepsConsumed + 1,
    quizStepsConsumed: quizState ? run.quizStepsConsumed + 1 : run.quizStepsConsumed,
  };

  return {
    run: nextRun,
    unlockedQuotes: collectQuotesFromCards(offer),
  };
}

export interface SwapPreviewResult {
  nextSlots: CardInstance[];
  installedCard: CardInstance;
  replacedCard: CardInstance;
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
  inheritedLv1: boolean;
  oldLevel: number;
  chainWarnings: string[];
  routeChangedFrom: string | null;
  routeChangedTo: string | null;
}

export function previewSlotReplacement(
  run: ActiveRunState,
  slotIdx: number,
  candidate: CardInstance
): SwapPreviewResult {
  const curEd = getActiveEditionId(run);
  const curBoss = getActiveBossId(run);
  const tagId = getEffectiveBossTagId(run);

  const scoreBefore = analyticalOrderScore(
    run.slots,
    run.deviceId,
    curBoss,
    curEd,
    DEFAULT_ENGINE_OPTS,
    tagId
  );

  const { nextSlots, installedCard, replacedCard } = applySlotSwap(run.slots, slotIdx, candidate, {
    slotInheritLv1: true,
  });

  const scoreAfter = analyticalOrderScore(
    nextSlots,
    run.deviceId,
    curBoss,
    curEd,
    DEFAULT_ENGINE_OPTS,
    tagId
  );

  const chainWarnings: string[] = [];
  const oldDef = run.slots[slotIdx];
  if (
    oldDef.effects.some((e) => e.type === 'BUFF_RIGHT_PROB' || e.type === 'BUFF_ALL_PROB') &&
    !candidate.effects.some((e) => e.type === 'BUFF_RIGHT_PROB' || e.type === 'BUFF_ALL_PROB')
  ) {
    chainWarnings.push('替换后将失去该槽位对右侧的概率传递垫话');
  }
  if (
    slotIdx + 1 < run.slots.length &&
    run.slots[slotIdx + 1].effects.some((e) => e.type === 'TRIGGER_LEFT_CHANCE')
  ) {
    chainWarnings.push(`右侧 ${slotIdx + 2} 号位「左邻重骰」的联动目标将变更为新卡`);
  }
  if (oldDef.upgrade_mode !== candidate.upgrade_mode) {
    chainWarnings.push(
      `强化模式不继承：旧卡(${oldDef.upgrade_mode}) → 新卡(${candidate.upgrade_mode})`
    );
  }

  const nextCommit = resolveRouteCommitment(nextSlots, run.commitState, { maxRebinds: 1 });
  const routeChangedFrom =
    nextCommit.committedRoute !== run.commitState.committedRoute
      ? run.commitState.committedRoute
      : null;
  const routeChangedTo =
    nextCommit.committedRoute !== run.commitState.committedRoute
      ? nextCommit.committedRoute
      : null;

  return {
    nextSlots,
    installedCard,
    replacedCard,
    scoreBefore,
    scoreAfter,
    scoreDelta: scoreAfter - scoreBefore,
    inheritedLv1: (oldDef.upgrade_level || 0) >= 1,
    oldLevel: oldDef.upgrade_level || 0,
    chainWarnings,
    routeChangedFrom,
    routeChangedTo,
  };
}

export function enterOvertimePhase(
  run: ActiveRunState
): { run: ActiveRunState; unlockedQuotes: string[] } {
  const curEd = getActiveEditionId(run);
  const draftRng = createStreamRng(run.runSeed, 'draft', `w${run.week}_ot`);
  const otOffer = drawDraftOptions({
    draftRng,
    week: run.week,
    count: 2,
    ownedCards: run.slots,
    deviceId: run.deviceId,
    specialEditionId: curEd,
    isOvertime: true,
    overtimeCardLevel: 0,
  });

  const nextSeen = new Set(run.endgameSeenIds);
  for (const c of otOffer) {
    if (c.is_endgame) nextSeen.add(c.id);
  }

  return {
    run: {
      ...run,
      phase: 'overtime',
      overtimeOffer: otOffer,
      selectedCandidateIdx: otOffer.length > 0 ? 0 : null,
      endgameSeenIds: Array.from(nextSeen),
      draftStepsConsumed: run.draftStepsConsumed + 1,
    },
    unlockedQuotes: collectQuotesFromCards(otOffer),
  };
}

export function enterWorkbenchPhase(run: ActiveRunState): ActiveRunState {
  const draftRng = createStreamRng(run.runSeed, 'draft', `w${run.week}_shop`);
  const shopDevices = drawShopDevices({
    draftRng,
    currentDeviceId: run.deviceId,
    count: 2,
  });

  return {
    ...run,
    phase: 'workbench',
    workbenchDeviceOfferIds: shopDevices.map((d) => d.id),
    workbenchDeviceTradedThisWeek: false,
    slot5ExpandOffer: null,
    selectedCandidateIdx: null,
    draftStepsConsumed: run.draftStepsConsumed + 1,
  };
}

export function getSlotEffectiveProbPreviews(run: ActiveRunState): Array<{
  pEff: number;
  notes: string[];
}> {
  const curEd = getActiveEditionId(run);
  const curBoss = getActiveBossId(run);
  const tagId = getEffectiveBossTagId(run);

  const rightBuff = new Array(run.slots.length).fill(0);
  const allBuff = new Array(run.slots.length).fill(0);

  return run.slots.map((card, i) => {
    const upgProb = card.upgrade_mode === 'cold_safe' ? 0 : card.upgrade_level * 15;
    let tagProb = 0;
    const notes: string[] = [];
    if (tagId === 'tag_early_eight' && i === 0) {
      tagProb -= 15;
      notes.push('早八侵蚀 -15%');
    }
    if (tagId === 'tag_day1_chill') notes.push('D1 -12%');
    if (curEd === 'ed_04') notes.push('D1-2 -15%');
    if (curBoss === 'boss_01') notes.push('D2/D4 -12%');
    if (curBoss === 'boss_06' && (card.rarity === 'common' || card.rarity === 'rare')) {
      notes.push('AI或点名 -25%');
    }
    if (run.deviceId === 'dev_04' && i >= 1) notes.push('连胜时提词器 +10%');

    const pEff = computeEffectiveProb({
      baseProb: card.base_prob,
      upgradeProb: upgProb,
      rightBuffFamily: rightBuff[i],
      allProbBuff: allBuff[i],
      deviceProb: 0,
      editionProb: 0,
      bossProb: 0,
      tagProb,
    });

    for (const ef of card.effects) {
      if (ef.type === 'BUFF_RIGHT_PROB' && i + 1 < run.slots.length) {
        rightBuff[i + 1] += ef.delta_prob || 0;
      } else if (ef.type === 'BUFF_ALL_PROB') {
        for (let k = i + 1; k < run.slots.length; k++) {
          allBuff[k] += ef.delta_prob || 0;
        }
      }
    }

    return { pEff, notes };
  });
}

export function getLineupAnalyticalScore(
  run: ActiveRunState,
  slotsOverride?: CardInstance[],
  deviceOverride?: string | null
): number {
  return analyticalOrderScore(
    slotsOverride || run.slots,
    deviceOverride !== undefined ? deviceOverride : run.deviceId,
    getActiveBossId(run),
    getActiveEditionId(run),
    DEFAULT_ENGINE_OPTS,
    getEffectiveBossTagId(run)
  );
}

export function getSuggestedOrder(run: ActiveRunState): CardInstance[] {
  return previewGreedyOrder(
    run.slots,
    run.deviceId,
    getActiveBossId(run),
    getActiveEditionId(run),
    DEFAULT_ENGINE_OPTS,
    getEffectiveBossTagId(run)
  );
}

export function executeWeekBattle(run: ActiveRunState): {
  run: ActiveRunState;
  result: SimWeekResult;
  summary: WeekSummaryRecord;
} {
  const curEd = getActiveEditionId(run);
  const curBoss = getActiveBossId(run);
  const tagId = getEffectiveBossTagId(run);
  const isFinalWeek = run.week === 4;

  const result = simulateWeek({
    runSeed: run.runSeed,
    week: run.week,
    slots: run.slots,
    deviceId: run.deviceId,
    specialEditionId: curEd,
    bossId: curBoss,
    bossTagId: tagId,
    weekTarget: run.weekTarget,
    hp: run.hp,
    isFinalWeek,
    options: {
      ...DEFAULT_ENGINE_OPTS,
      recordEvents: true,
    },
  });

  // Derive real event-log summary for letters & battle report
  const reliefByCard: Record<string, number> = {};
  let hardestDay = 1;
  let minDayRelief = Infinity;
  for (const log of result.stats.dayLogs) {
    if (log.dayRelief < minDayRelief) {
      minDayRelief = log.dayRelief;
      hardestDay = log.day;
    }
    if (log.events) {
      for (const ev of log.events) {
        if (!ev.cardId) continue;
        if (ev.step === 'main_hit' || ev.step === 'derived_trigger') {
          const rObj = ev.relief as Record<string, number> | undefined;
          const pkt = (rObj?.packetApplied || 0) + (rObj?.barrageDealt || 0);
          reliefByCard[ev.cardId] = (reliefByCard[ev.cardId] || 0) + pkt;
        } else if (ev.step === 'cold_proc') {
          const pkt = typeof ev.relief === 'number' ? ev.relief : 0;
          reliefByCard[ev.cardId] = (reliefByCard[ev.cardId] || 0) + pkt;
        } else if (ev.step === 'echo') {
          const pkt = typeof ev.relief === 'number' ? ev.relief : 0;
          reliefByCard[ev.cardId] = (reliefByCard[ev.cardId] || 0) + pkt;
        }
      }
    }
  }

  let mvpCardId = run.slots[0]?.id || 'st_01';
  let bestCardRelief = -1;
  for (const slot of run.slots) {
    const val = reliefByCard[slot.id] || 0;
    if (val > bestCardRelief) {
      bestCardRelief = val;
      mvpCardId = slot.id;
    }
  }

  let highlightEvent = '稳步推进解压';
  if (result.stats.thornsHits > 0) {
    highlightEvent = `顶住走廊第 7 次反震（触发 ${result.stats.thornsHits} 次）`;
  } else if (result.stats.combosFired.cold > 0) {
    highlightEvent = '冷场反转 Combo 连携';
  } else if (result.stats.combosFired.overflow > 0) {
    highlightEvent = '零冷场溢出连发 Combo';
  } else if (result.stats.combosFired.repeat > 0) {
    highlightEvent = '高频复读 +50 爆发 Combo';
  } else if (result.cleared && result.clearDay <= 3) {
    highlightEvent = `${DAY_NAMES[result.clearDay - 1]}提前清零`;
  } else if (result.stats.coldProcRelief > 40) {
    highlightEvent = '冷场反向解压救场';
  } else if (result.stats.overflowExtraMainTriggers > 0) {
    highlightEvent = `溢出多段连发 ${result.stats.overflowExtraMainTriggers} 次`;
  }

  const summary: WeekSummaryRecord = {
    week: run.week,
    specialEditionId: curEd,
    bossId: curBoss,
    bossTagId: tagId,
    overtimeTaken: run.overtimeTakenThisWeek,
    target: result.target,
    originalTarget: result.originalTarget,
    progress: Math.round(result.progress),
    cleared: result.cleared,
    clearDay: result.clearDay,
    totalDays: result.totalDays,
    hpAfter: result.hp,
    hpLost: result.hpLost,
    heatGain: result.heatGain,
    abortedByThorns: result.abortedByThorns,
    mvpCardId,
    hardestDay,
    highlightEvent,
    combosFired: result.stats.combosFired,
    maxDayTriggerEvents: result.stats.maxDayTriggerEvents,
    coldProcRelief: Math.round(result.stats.coldProcRelief),
    overflowExtraMainTriggers: result.stats.overflowExtraMainTriggers,
    totalTriggerEvents: result.stats.totalTriggerEvents,
    thornsHits: result.stats.thornsHits,
  };

  return {
    run: {
      ...run,
      lastWeekResult: result,
      weekHistory: [...run.weekHistory, summary],
      replayCursor: 0,
    },
    result,
    summary,
  };
}

export function renderListenerLetter(
  summary: WeekSummaryRecord,
  context: 'cross_week' | 'win_ending' | 'lose_ending',
  fallbackBossId: string
): {
  template: CuratedLetterTemplate;
  renderedText: string;
  fictionalNote: string;
} {
  let templateId = 'letter_relaxed';
  if (context === 'lose_ending') {
    templateId = summary.abortedByThorns ? 'letter_regret' : 'letter_recover';
  } else if (!summary.cleared) {
    templateId = summary.hpLost >= 20 ? 'letter_regret' : 'letter_recover';
  } else if (summary.bossId || summary.hpAfter < 75 || summary.clearDay >= summary.totalDays) {
    templateId = 'letter_grateful';
  } else {
    templateId = 'letter_relaxed';
  }

  const template =
    LETTER_TEMPLATES.find((t) => t.id === templateId) || LETTER_TEMPLATES[0];

  const mvpName = CARD_INFO_BY_ID[summary.mvpCardId]?.name || summary.mvpCardId;
  const bossName =
    BOSS_INFO_BY_ID[summary.bossId || fallbackBossId]?.name || '本周压力';
  const clearDayText =
    summary.clearDay > 0
      ? DAY_NAMES[Math.min(summary.clearDay - 1, DAY_NAMES.length - 1)]
      : '周末收官';
  const hardestDayText =
    DAY_NAMES[Math.min(Math.max(0, summary.hardestDay - 1), DAY_NAMES.length - 1)];
  const remainingPressure = String(Math.max(1, Math.round(summary.target - summary.progress)));

  const tagInfo = summary.bossTagId ? TAG_INFO_BY_ID[summary.bossTagId] : null;
  const nextHint = summary.thornsHits > 0
    ? '留意第 7 次触发反震阈值'
    : summary.coldProcRelief > 0
      ? '把冷场救场位提前试下'
      : tagInfo
        ? `关注词条「${tagInfo.name}」`
        : '把垫话卡放到左侧槽位';

  const values: Record<string, string> = {
    week: String(summary.week),
    clear_day: clearDayText,
    mvp_card_name: mvpName,
    highlight_event: summary.highlightEvent,
    boss_name: bossName,
    hardest_day: hardestDayText,
    remaining_pressure: remainingPressure,
    next_hint: nextHint,
  };

  let renderedText = template.template_text;
  for (const [k, v] of Object.entries(values)) {
    renderedText = renderedText.replaceAll(`{${k}}`, v);
  }

  return {
    template,
    renderedText,
    fictionalNote: template.fictional_framing_note,
  };
}

export function buildBattleReportText(run: ActiveRunState): string {
  const boss = BOSS_INFO_BY_ID[run.bossId];
  const tag = run.bossTagId ? TAG_INFO_BY_ID[run.bossTagId] : null;
  const dev = run.deviceId ? run.deviceId : '无设备';
  const lines = [
    `《困困夜行电台 zzZ》战报 · ${PACK_VERSION}`,
    `Seed: ${run.runSeed}`,
    `结局: ${run.outcome === 'win' ? '四周通关' : `第 ${run.week} 周止步`} | 剩余 HP: ${run.hp} | 热度: ${run.heat}🔥`,
    `关底 Boss: ${boss?.name || run.bossId}${tag ? `（词条：${tag.name}）` : ''}`,
    `设备: ${dev}`,
    `终局阵容 (${run.slots.length}槽):`,
    ...run.slots.map((s, idx) => {
      const info = CARD_INFO_BY_ID[s.id];
      return `  ${idx + 1}. [${s.route}] ${info?.name || s.id} (Lv${s.upgrade_level})`;
    }),
    `每周战绩:`,
    ...run.weekHistory.map((w) => {
      const ed = w.specialEditionId ? EDITION_INFO_BY_ID[w.specialEditionId]?.name : null;
      return `  W${w.week}${ed ? `[${ed}]` : ''}: ${w.progress}/${w.target} (${w.cleared ? `第${w.clearDay}天清零` : '未清零'}) HP=${w.hpAfter} | ${w.highlightEvent}`;
    }),
    `注：轴伊 Joi（VirtuaReal）非官方免费同人游戏；*筛选由AI完成，可能存在不准确的情况。`,
  ];
  return lines.join('\n');
}
