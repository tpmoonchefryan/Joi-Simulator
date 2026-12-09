// 《困困夜行电台 zzZ》v0.3.2 Deterministic Combat, Draft & Run Engine
// Implements every frozen rule from docs/GDD_v3_slice_spec_candidate.md + Round 22 §3.3 boundaries with zero ambiguity.

import {
  ALL_CARDS_BY_ID,
  STARTER_CARDS,
  SLICE_CARDS,
  DEVICES,
  SPECIAL_EDITIONS,
  SLICE_BOSS_IDS,
  getCompatibleTags,
} from './content_slice_v0.3.mjs';
import {
  seedToInt,
  createStreamRng,
  battleRoll100,
  battleRollUnit,
} from './rng.mjs';

export const RARITY_BY_WEEK = {
  1: { common: 70, rare: 25, epic: 5 },
  2: { common: 45, rare: 40, epic: 15 },
  3: { common: 25, rare: 45, epic: 30 },
  4: { common: 15, rare: 45, epic: 40 },
};

export const OVERTIME_RARITY = {
  1: { rare: 80, epic: 20 },
  2: { rare: 60, epic: 40 },
  3: { rare: 50, epic: 50 },
  4: { rare: 40, epic: 60 },
};

export function getRouteEndgameId(route) {
  if (route === 'overflow') return 'ov_09';
  if (route === 'cold') return 'cd_09';
  if (route === 'repeat') return 'rp_09';
  return null;
}

export function makeCardInstance(cardId, upgradeLevel = 0) {
  const def = ALL_CARDS_BY_ID[cardId];
  if (!def) throw new Error(`Unknown cardId: ${cardId}`);
  return {
    id: def.id,
    route: def.route,
    rarity: def.rarity,
    is_endgame: !!def.is_endgame,
    upgrade_mode: def.upgrade_mode || 'standard',
    upgrade_level: Math.max(0, Math.min(2, upgradeLevel)),
    base_prob: def.base_prob,
    base_relief: def.base_relief,
    effects: def.effects,
  };
}

export function getUpgradedStats(card) {
  const lv = card.upgrade_level || 0;
  if (card.upgrade_mode === 'cold_safe') {
    return {
      prob: card.base_prob,
      relief: card.base_relief * Math.pow(1.5, lv),
    };
  }
  return {
    prob: card.base_prob + lv * 15,
    relief: card.base_relief * Math.pow(1.35, lv),
  };
}

/**
 * §3.3 Boundary 3: Same-slot Lv1 investment inheritance (one-time sunk-cost protection).
 * - Applies ONLY to direct same-slot replacement.
 * - If departing card has upgrade_level >= 1, incoming card inherits at most Lv1 (capped at 2).
 * - Departing card ALWAYS returns to candidate pool at Lv0 (prevents swap-out/swap-back duplication).
 * - NEVER inherits departing card's upgrade_mode, charges, or special states.
 * - Pity swaps obey the exact same rule (no extra free upgrades).
 */
export function applySlotSwap(slots, slotIdx, incomingCard, { slotInheritLv1 = true } = {}) {
  if (slotIdx < 0 || slotIdx >= slots.length) {
    throw new RangeError(`Invalid slotIdx ${slotIdx} for lineup length ${slots.length}`);
  }
  const departing = slots[slotIdx];
  const prevLv = departing.upgrade_level || 0;
  const inheritedLv = slotInheritLv1 && prevLv >= 1 ? 1 : 0;
  const baseIncomingLv = incomingCard.upgrade_level || 0;
  const effLv = Math.min(2, Math.max(baseIncomingLv, inheritedLv));

  const installedCard = ALL_CARDS_BY_ID[incomingCard.id]
    ? makeCardInstance(incomingCard.id, effLv)
    : {
        id: incomingCard.id,
        route: incomingCard.route,
        rarity: incomingCard.rarity,
        is_endgame: !!incomingCard.is_endgame,
        upgrade_mode: incomingCard.upgrade_mode || 'standard',
        upgrade_level: effLv,
        base_prob: incomingCard.base_prob,
        base_relief: incomingCard.base_relief,
        effects: incomingCard.effects,
      };

  const replacedCard = ALL_CARDS_BY_ID[departing.id]
    ? makeCardInstance(departing.id, 0)
    : { ...departing, upgrade_level: 0 };

  const nextSlots = slots.slice();
  nextSlots[slotIdx] = installedCard;
  return { nextSlots, installedCard, replacedCard };
}

/**
 * §3.3 Boundary 2: Deterministic visible-state route commitment for W2 endgame visibility pity.
 * - Commits once lineup holds >= 2 equipped cards of a route (visible state only).
 * - Allows at most `maxRebinds` (default 1) route pivot BEFORE pity fires, only when the new
 *   route strictly leads the currently committed route with >= 2 cards.
 * - Deterministic tie-breaking by leftmost slot appearance order.
 */
export function resolveRouteCommitment(slots, prevState = {}, { maxRebinds = 1 } = {}) {
  const state = {
    committedRoute: prevState.committedRoute || null,
    rebindCount: prevState.rebindCount || 0,
    pityUsed: !!prevState.pityUsed,
  };
  const counts = { overflow: 0, cold: 0, repeat: 0 };
  const firstIdx = { overflow: Infinity, cold: Infinity, repeat: Infinity };
  for (let i = 0; i < slots.length; i++) {
    const r = slots[i].route;
    if (counts[r] !== undefined) {
      counts[r] += 1;
      if (i < firstIdx[r]) firstIdx[r] = i;
    }
  }

  let bestRoute = null;
  let bestCount = 0;
  for (const r of ['overflow', 'cold', 'repeat']) {
    if (counts[r] > bestCount) {
      bestCount = counts[r];
      bestRoute = r;
    } else if (counts[r] === bestCount && bestCount >= 2) {
      if (state.committedRoute === r) {
        bestRoute = r;
      } else if (state.committedRoute !== bestRoute && firstIdx[r] < firstIdx[bestRoute]) {
        bestRoute = r;
      }
    }
  }

  if (bestCount < 2 || !bestRoute) {
    return state;
  }

  if (!state.committedRoute) {
    return { ...state, committedRoute: bestRoute };
  }

  if (
    !state.pityUsed &&
    bestRoute !== state.committedRoute &&
    state.rebindCount < maxRebinds &&
    counts[bestRoute] > counts[state.committedRoute]
  ) {
    return {
      ...state,
      committedRoute: bestRoute,
      rebindCount: state.rebindCount + 1,
    };
  }

  return state;
}

/**
 * §3.3 Boundary 1: Broadcast lineup uniqueness + deterministic pool-exhaustion fallback.
 * - Excludes ONLY currently equipped card_ids (`ownedCards`) and cards already in this offer.
 * - Swapped-out cards naturally return to the pool and are always instantiated fresh (Lv0 in normal draft).
 * - Pity offers, bridge cards, and overtime offers all obey exact legality checks.
 * - Multi-tier deterministic fallback guarantees bounded execution, zero duplicates, and zero RNG pollution.
 */
export function drawDraftOptions({
  draftRng,
  week,
  count,
  ownedCards,
  deviceId = null,
  specialEditionId = null,
  isOvertime = false,
  overtimeCardLevel = 0,
  forceEndgameCardId = null,
  pool = SLICE_CARDS,
  bridgePool = [],
  extraBridgeCards = 0,
}) {
  const rarityWeights = isOvertime
    ? OVERTIME_RARITY[Math.min(week, 4)]
    : RARITY_BY_WEEK[Math.min(week, 4)];

  const ownedIds = new Set(ownedCards.map((c) => c.id));
  const routeCounts = { overflow: 0, cold: 0, repeat: 0 };
  for (const c of ownedCards) {
    if (routeCounts[c.route] !== undefined) routeCounts[c.route] += 1;
  }
  let domRoute = null;
  let maxCnt = 0;
  for (const r of ['overflow', 'cold', 'repeat']) {
    if (routeCounts[r] > maxCnt) {
      maxCnt = routeCounts[r];
      domRoute = r;
    }
  }

  const lv = isOvertime ? Math.max(0, Math.min(2, overtimeCardLevel)) : 0;
  const picked = [];
  const pickedIds = new Set();
  const routeInOffer = { overflow: 0, cold: 0, repeat: 0 };

  const instantiateFromDef = (def) =>
    ALL_CARDS_BY_ID[def.id]
      ? makeCardInstance(def.id, lv)
      : {
          id: def.id,
          route: def.route,
          rarity: def.rarity,
          is_endgame: !!def.is_endgame,
          upgrade_mode: def.upgrade_mode || 'standard',
          upgrade_level: lv,
          base_prob: def.base_prob,
          base_relief: def.base_relief,
          effects: def.effects,
        };

  // Build effective candidate pool (including optional deterministic bridge cards, all subject to uniqueness)
  const effectivePool = pool.slice();
  if (!isOvertime) {
    for (const bc of bridgePool) effectivePool.push(bc);
    if (extraBridgeCards > 0) {
      for (let b = 0; b < extraBridgeCards; b++) {
        const tmpl = STARTER_CARDS[b % STARTER_CARDS.length];
        effectivePool.push({
          ...tmpl,
          id: `bridge_${b + 1}`,
          route: 'bridge',
          rarity: 'common',
          base_prob: 58,
          base_relief: 15,
        });
      }
    }
  }

  // Pity injection strictly respects lineup uniqueness & pool membership (never forces duplicate)
  if (forceEndgameCardId && !ownedIds.has(forceEndgameCardId) && !pickedIds.has(forceEndgameCardId)) {
    const eg = effectivePool.find((c) => c.id === forceEndgameCardId);
    if (eg) {
      picked.push(instantiateFromDef(eg));
      pickedIds.add(eg.id);
      if (routeInOffer[eg.route] !== undefined) routeInOffer[eg.route] += 1;
    }
  }

  // Strictly bounded loop: each iteration either picks 1 legal card or terminates cleanly via deterministic fallback
  while (picked.length < count) {
    // Tier 1: full rules (unique vs equipped & offer, per-offer route cap <= 2, overtime non-common)
    let candidates = effectivePool.filter((c) => {
      if (pickedIds.has(c.id) || ownedIds.has(c.id)) return false;
      if (!isOvertime && routeInOffer[c.route] !== undefined && routeInOffer[c.route] >= 2) return false;
      if (isOvertime && c.rarity === 'common') return false;
      return true;
    });

    let relaxed = false;
    // Tier 2: relax per-offer route cap / overtime rarity while strictly preserving lineup & offer uniqueness
    if (candidates.length === 0) {
      relaxed = true;
      candidates = effectivePool.filter((c) => !pickedIds.has(c.id) && !ownedIds.has(c.id));
    }

    // Tier 3: deterministic starter fallback if entire slice pool is exhausted (never duplicates equipped ids, never hangs)
    if (candidates.length === 0) {
      const starterFallback = STARTER_CARDS.filter((c) => !pickedIds.has(c.id) && !ownedIds.has(c.id)).sort((a, b) =>
        a.id.localeCompare(b.id)
      );
      if (starterFallback.length === 0) break;
      const chosen = starterFallback[0];
      picked.push(instantiateFromDef(chosen));
      pickedIds.add(chosen.id);
      continue;
    }

    const weightFn = (c) => {
      let w = rarityWeights[c.rarity] || 0;
      if (w <= 0) w = relaxed ? 1 : 0;
      if (w <= 0) return 0;
      if (domRoute && c.route === domRoute) w *= 1.25;
      if (specialEditionId === 'ed_05' && c.route === 'cold') w *= 1.35;
      if (deviceId === 'dev_04' && c.route === 'overflow') w *= 1.15;
      if (deviceId === 'dev_05' && c.route === 'cold') w *= 1.15;
      if (deviceId === 'dev_06' && c.route === 'repeat') w *= 1.15;
      return w;
    };

    const chosen = draftRng.weightedPick(candidates, weightFn);
    picked.push(instantiateFromDef(chosen));
    pickedIds.add(chosen.id);
    if (routeInOffer[chosen.route] !== undefined) routeInOffer[chosen.route] += 1;
  }

  return picked;
}

/**
 * Deterministic shop device sampling using explicit Fisher-Yates shuffle on `draftRng`.
 * Never uses Array.prototype.sort(() => rng.next() - 0.5), guaranteeing cross-engine determinism.
 */
export function drawShopDevices({
  draftRng,
  currentDeviceId = null,
  bannedDeviceId = null,
  count = 2,
  devices = DEVICES,
}) {
  const pool = devices.filter((d) => d.id !== currentDeviceId && d.id !== bannedDeviceId);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(draftRng.next() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(Math.max(0, count), pool.length));
}

// Frozen formula F2: additive percentage points + BUFF_RIGHT_PROB family cap (+90) + single clamp(5, 350)
export function computeEffectiveProb({
  baseProb,
  upgradeProb = 0,
  rightBuffFamily = 0,
  allProbBuff = 0,
  deviceProb = 0,
  editionProb = 0,
  bossProb = 0,
  tagProb = 0,
}) {
  const cappedRight = Math.min(Math.max(0, rightBuffFamily), 90);
  const raw =
    baseProb +
    upgradeProb +
    cappedRight +
    allProbBuff +
    deviceProb +
    editionProb +
    bossProb +
    tagProb;
  return Math.max(5, Math.min(350, raw));
}

export const DEFAULT_ENGINE_OPTS = {
  critFreeBarrage: true,
  critBarrageDmg: 6,
  dev01ProbBonus: 25,
  dev05Variant: 'B', // zero-fixed-barrage cold specialist device
  dev05ColdMult: 1.2, // +20% cold card scaling/proc bonus
  dev05CritBonus: 20, // laugh crit mark +20% chance
  dev05CritMultBonus: 0.2, // laugh crit mark +0.20x crit mult
  dev03Variant: 'T2', // zero-fixed-barrage tempo battery (cold >= 1 && triggers <= 4)
  dev03T2Mult: 1.5, // +50% on next day's first main trigger
  dev02Variant: 'V2', // 2.0x compressed single-hit, 0 free barrage
  dev04ProbBonus: 10,
  dev04ReliefMult: 1.16,
  dev04MinStreak: 1,
  dev06DerivedMult: 1.18, // Stage A restored: 1.15-1.20x derived relief
  dev06MirrorCap: 2, // Stage A restored: max 2 mirror procs/day
  dev06MirrorBarrageDmg: 7, // Stage A restored: 6-8 dmg per mirror proc
  boss05Threshold: 7, // GDD §3.4 baseline (Stage B compares 7th/4HP vs 8th/3HP)
  boss05ThornsHp: 4,
  comboOverflowPct: 0.15, // Stage A restored: +15% day relief on no-cold overflow day
  comboColdBarrageCount: 2, // Stage A restored: 2x8 barrage + next-day x1.32 cold mult
  comboColdBarrageDmg: 8,
  comboColdNextDayMult: 1.32,
  comboRepeatBonus: 50, // Stage A restored: +50 once/week on high-frequency day
  clearBaseHeat: 11, // Stage A/B calibrated heat curve (real budget competition across Slot 5 / Device / Upgrades)
  clearWeekSlope: 2,
  overflowHeatMax: 4,
  ed01ReduceTarget: false,
  ed02OvertimeMult: 0.5,
  enableCombos: true,
  boss04Enabled: true,
  recordEvents: false,
};

/**
 * Simulates a single week (Day 1..totalDays) deterministically with full 7-group mechanism telemetry.
 */
export function simulateWeek({
  runSeed,
  week,
  slots,
  deviceId = null,
  specialEditionId = null,
  bossId = null,
  bossTagId = null,
  weekTarget,
  hp = 100,
  isFinalWeek = false,
  options = {},
}) {
  const opts =
    !options || options === DEFAULT_ENGINE_OPTS || Object.keys(options).length === 0
      ? DEFAULT_ENGINE_OPTS
      : { ...DEFAULT_ENGINE_OPTS, ...options };
  const seedInt = seedToInt(runSeed);
  const nSlots = slots.length;

  // Special edition week-level modifiers (Boss week does NOT stack special edition)
  const activeEdition = bossId ? null : specialEditionId;
  const totalDays = activeEdition === 'ed_01' ? 4 : 5;
  const allTriggerCap = activeEdition === 'ed_03' ? 2 : Infinity;

  const originalTarget = Math.round(
    activeEdition === 'ed_01' && opts.ed01ReduceTarget ? weekTarget * 0.9 : weekTarget
  );
  let target = originalTarget;
  let progress = 0;
  let curHp = hp;
  let cleared = false;
  let clearDay = 0;
  let abortedByThorns = false;

  // Cross-day state inside the week
  let batteryCharged = false;
  let nextDayColdMult = 1.0;
  let comboRepeatFiredThisWeek = false;

  // Weekly telemetry (covering all 7 Stage B telemetry groups)
  const stats = {
    daysRun: 0,
    totalSlotsScanned: 0,
    totalRelief: 0,
    // Group 1: Overflow
    overflowPeffSlots: 0,
    overflowExtraMainTriggers: 0,
    dev02CompressedSlots: 0,
    consecutiveStreakDist: [0, 0, 0, 0, 0, 0],
    overflowExtraRelief: 0,
    scaleByConsecutiveRelief: 0,
    ov09BonusRelief: 0,
    ov09TotalRelief: 0,
    // Group 2: Cold
    totalColdSlots: 0,
    daysWithColdRelief: 0,
    coldProcRelief: 0,
    scaleByColdRelief: 0,
    cd09BonusRelief: 0,
    cd09TotalRelief: 0,
    // Group 3: Repeat
    totalTriggerEvents: 0,
    totalTriggerScore: 0,
    selfRepeatCount: 0,
    leftRerollCount: 0,
    dev06MirrorCount: 0,
    dev06MirrorBarrageRelief: 0,
    totalBarrageEvents: 0,
    totalBarrageScore: 0,
    totalEchoes: 0,
    echoRelief: 0,
    rp09BonusRelief: 0,
    rp09TotalRelief: 0,
    // Group 4: boss_05
    daysReach7Triggers: 0,
    daysReach8Triggers: 0,
    maxDayTriggerEvents: 0,
    thornsHits: 0,
    thornsHpLost: 0,
    // Group 5: Combos
    combosFired: { overflow: 0, cold: 0, repeat: 0 },
    comboRelief: { overflow: 0, cold: 0, repeat: 0 },
    comboPreconditions: {
      daysNoCold: 0,
      daysHadOverflow: 0,
      daysColdGe2: 0,
      daysHadColdCard: 0,
      daysTriggerGeThresh: 0,
    },
    boss02Triggered: false,
    dayLogs: [],
  };

  // Helper: apply armor if applicable
  const applyArmor = (rawDmg, isPiercingOrCrit) => {
    if (rawDmg <= 0) return 0;
    if (isPiercingOrCrit) return rawDmg;
    let armorEndRatio = 0;
    let armorReduction = 0;
    if (bossId === 'boss_03') {
      armorEndRatio = 0.3;
      armorReduction = 0.35;
    } else if (bossTagId === 'tag_light_armor') {
      armorEndRatio = 0.15;
      armorReduction = 0.25;
    }
    if (armorEndRatio <= 0) return rawDmg;
    const armorBoundary = target * armorEndRatio;
    if (progress >= armorBoundary) return rawDmg;
    const remArmor = armorBoundary - progress;
    const effectiveInside = rawDmg * (1 - armorReduction);
    if (effectiveInside <= remArmor) return effectiveInside;
    const rawUsedForArmor = remArmor / (1 - armorReduction);
    return remArmor + (rawDmg - rawUsedForArmor);
  };

  for (let day = 1; day <= totalDays; day++) {
    stats.daysRun = day;
    const todayColdMult = nextDayColdMult;
    nextDayColdMult = 1.0;

    // Daily counters
    let eventId = 0;
    let roundTriggerEvents = 0;
    let roundTriggerScore = 0;
    let roundColdSlots = 0;
    let consecutiveSuccessSlots = 0;
    let streakBroken = false;
    let roundEchoes = 0;
    let roundBarrageEvents = 0;
    let roundBarrageScore = 0;
    let dayRelief = 0;
    let dayColdRelief = 0;
    let dayRerollCount = 0;
    let hadOverflowToday = false;
    let coldCardTriggersToday = 0;
    let firstCritBlockedToday = false;
    const recordEvents = opts.recordEvents === true;
    const dayEvents = recordEvents ? [] : null;

    // Per-slot daily trackers
    const slotRealTriggers = new Array(nSlots).fill(0);
    const slotRepeatCount = new Array(nSlots).fill(0);
    const rightBuffFamily = new Array(nSlots).fill(0);
    const allProbBuff = new Array(nSlots).fill(0);
    const deviceRightBuff = new Array(nSlots).fill(0);

    // Device daily trackers
    let dev05Procs = 0;
    let dev06Procs = 0;
    let pendingCritBonus = 0;
    let pendingCritMultBonus = 0;
    let batteryConsumedToday = false;

    // Boss daily target selections (counter-based RNG!)
    let boss04SealedSlot = -1;
    if (bossId === 'boss_04' && opts.boss04Enabled && nSlots >= 3) {
      const midCount = nSlots - 2;
      boss04SealedSlot = 1 + Math.floor(battleRollUnit(seedInt, week, day, 0, 0, 'boss_check') * midCount);
    }
    let boss06DebuffedSlot = -1;
    if (bossId === 'boss_06') {
      const eligible = [];
      for (let s = 0; s < nSlots; s++) {
        if (slots[s].rarity === 'common' || slots[s].rarity === 'rare') eligible.push(s);
      }
      if (eligible.length > 0) {
        const idx = Math.floor(battleRollUnit(seedInt, week, day, 0, 1, 'boss_check') * eligible.length);
        boss06DebuffedSlot = eligible[idx];
      }
    }

    const emitBarrage = (count, dmgEach, countsForRoute4) => {
      let totalDealt = 0;
      for (let b = 0; b < count; b++) {
        roundBarrageEvents += 1;
        if (countsForRoute4) roundBarrageScore += 1;
        let dmg = dmgEach;
        if (bossTagId === 'tag_barrage_dampen' && roundBarrageEvents >= 5) {
          dmg = Math.max(2, dmg - 2);
        }
        // Barrages ignore armor independently
        progress += dmg;
        dayRelief += dmg;
        stats.totalRelief += dmg;
        totalDealt += dmg;
      }
      return totalDealt;
    };

    const calcSlotEffProb = (slotIdx, dev04ActiveNow, outBreakdown = null) => {
      const card = slots[slotIdx];
      const upg = getUpgradedStats(card);
      const upgradeProb = upg.prob - card.base_prob;

      let deviceProb = deviceRightBuff[slotIdx];
      if (dev04ActiveNow && deviceId === 'dev_04' && slotIdx >= opts.dev04MinStreak) {
        deviceProb += opts.dev04ProbBonus;
      }

      let editionProb = 0;
      if (activeEdition === 'ed_04' && day <= 2) editionProb -= 15;

      let bossProb = 0;
      if (bossId === 'boss_01' && (day === 2 || day === 4)) bossProb -= 12;
      if (bossId === 'boss_06' && slotIdx === boss06DebuffedSlot) bossProb -= 25;

      let tagProb = 0;
      if (bossTagId === 'tag_early_eight' && slotIdx === 0) tagProb -= 15;
      if (bossTagId === 'tag_day1_chill' && day === 1) tagProb -= 12;

      const rawRightBuff = rightBuffFamily[slotIdx];
      const pEff = computeEffectiveProb({
        baseProb: card.base_prob,
        upgradeProb,
        rightBuffFamily: rawRightBuff,
        allProbBuff: allProbBuff[slotIdx],
        deviceProb,
        editionProb,
        bossProb,
        tagProb,
      });

      if (outBreakdown) {
        outBreakdown.baseProb = card.base_prob;
        outBreakdown.upgradeProb = upgradeProb;
        outBreakdown.rightBuffFamily = rawRightBuff;
        outBreakdown.cappedRightBuff = Math.min(Math.max(0, rawRightBuff), 90);
        outBreakdown.allProbBuff = allProbBuff[slotIdx];
        outBreakdown.deviceProb = deviceProb;
        outBreakdown.editionProb = editionProb;
        outBreakdown.bossProb = bossProb;
        outBreakdown.tagProb = tagProb;
        outBreakdown.pEff = pEff;
      }

      return pEff;
    };

    // Execute a single real trigger event (main, repeat_self, or reroll_left)
    const executeRealTrigger = ({
      slotIdx,
      triggerKind, // 'main' | 'repeat_self' | 'reroll_left'
      isOverflowExtraHit = false,
      dev02Mult = 1.0,
      dev02BonusBarrage = 0,
      dev02SuppressDerived = false,
      dev04ActiveNow = false,
      consumeBatteryNow = false,
      derivedMeta = null,
    }) => {
      if (abortedByThorns) return null;
      if (slotRealTriggers[slotIdx] >= allTriggerCap) return null;

      const card = slots[slotIdx];
      const upg = getUpgradedStats(card);
      const isSealed = slotIdx === boss04SealedSlot;

      // Step 1: assign eventId, increment real trigger count BEFORE boss_05 check (F3)
      slotRealTriggers[slotIdx] += 1;
      eventId += 1;
      roundTriggerEvents += 1;
      roundTriggerScore += 1;

      if (triggerKind === 'repeat_self') stats.selfRepeatCount += 1;
      else if (triggerKind === 'reroll_left') stats.leftRerollCount += 1;

      const thornsHit = bossId === 'boss_05' && roundTriggerEvents >= opts.boss05Threshold;
      if (thornsHit) {
        curHp -= opts.boss05ThornsHp;
        stats.thornsHits += 1;
        stats.thornsHpLost += opts.boss05ThornsHp;
        if (recordEvents) {
          dayEvents.push({
            step: 'boss_thorns',
            day,
            slotIdx,
            cardId: card.id,
            eventId,
            roundTriggerEvents,
            threshold: opts.boss05Threshold,
            thorns: {
              hpLost: opts.boss05ThornsHp,
              reliefMult: 0.5,
              hpAfter: curHp,
            },
          });
        }
      }

      // Step 2: compute main relief packet
      let basePart = upg.relief * dev02Mult;
      if (consumeBatteryNow) {
        const bMult =
          opts.dev03Variant === 'T1'
            ? 1.5
            : opts.dev03Variant === 'T2'
              ? (opts.dev03T2Mult ?? 1.5)
              : 1.6;
        basePart *= bMult;
      }
      if (dev04ActiveNow && deviceId === 'dev_04' && slotIdx >= opts.dev04MinStreak) {
        basePart *= opts.dev04ReliefMult;
      }
      if (deviceId === 'dev_06' && (triggerKind === 'repeat_self' || triggerKind === 'reroll_left')) {
        basePart *= opts.dev06DerivedMult;
      }
      if (isSealed) basePart *= 1.3;
      if (bossTagId === 'tag_day1_chill' && day >= 4) basePart *= 1.1;
      if (bossTagId === 'tag_slot_tax') {
        basePart *= slotIdx === nSlots - 1 ? 0.85 : 1.08;
      }

      let bonusRelief = 0;
      let isPiercingBonus = false;
      let rawScaleConsec = 0;
      let rawOv09Bonus = 0;
      let rawScaleCold = 0;
      let rawCd09Bonus = 0;
      let rawRp09Bonus = 0;
      let rawColdComboDelta = 0;

      for (let e = 0; e < card.effects.length; e++) {
        const ef = card.effects[e];
        if (ef.type === 'SCALE_BY_CONSECUTIVE') {
          const v = consecutiveSuccessSlots * ef.per_slot;
          bonusRelief += v;
          rawScaleConsec += v;
        } else if (ef.type === 'ENDGAME_OVERFLOW_STREAK') {
          const idx = Math.min(consecutiveSuccessSlots, ef.table.length - 1);
          const v = ef.table[idx];
          bonusRelief += v;
          rawOv09Bonus += v;
        } else if (ef.type === 'SCALE_BY_COLD') {
          if (roundColdSlots > 0) coldCardTriggersToday += 1;
          const coldDevMult = deviceId === 'dev_05' && opts.dev05Variant === 'B' ? opts.dev05ColdMult : 1.0;
          const noCombo = roundColdSlots * ef.per_cold * coldDevMult;
          const v = noCombo * todayColdMult;
          bonusRelief += v;
          rawScaleCold += v;
          if (todayColdMult > 1.0) rawColdComboDelta += v - noCombo;
        } else if (ef.type === 'ENDGAME_COLD_BURST') {
          if (roundColdSlots > 0) coldCardTriggersToday += 1;
          const coldDevMult = deviceId === 'dev_05' && opts.dev05Variant === 'B' ? opts.dev05ColdMult : 1.0;
          const noCombo = roundColdSlots * ef.per_cold * coldDevMult;
          const v = noCombo * todayColdMult;
          bonusRelief += v;
          rawCd09Bonus += v;
          if (todayColdMult > 1.0) rawColdComboDelta += v - noCombo;
          if (ef.piercing) isPiercingBonus = true;
        } else if (ef.type === 'ENDGAME_TRIGGER_SCORE') {
          const s = roundTriggerScore;
          const t1 = Math.min(s, ef.tier1_max) * ef.tier1_val;
          const t2 = Math.max(0, Math.min(s, ef.tier2_max) - ef.tier1_max) * ef.tier2_val;
          const v = Math.min(t1 + t2, ef.cap);
          bonusRelief += v;
          rawRp09Bonus += v;
        }
      }

      // Step 3: crit check
      const critChance = Math.min(60, 8 + pendingCritBonus);
      const critMultBonus = pendingCritMultBonus;
      pendingCritBonus = 0;
      pendingCritMultBonus = 0;

      const critRoll = battleRoll100(seedInt, week, day, slotIdx, eventId, 'crit');
      const rolledCrit = critRoll <= critChance;
      let isCritRelief = false;
      let critEmitsBarrage = false;
      if (rolledCrit) {
        critEmitsBarrage = opts.critFreeBarrage;
        if (bossTagId === 'tag_first_crit_block' && !firstCritBlockedToday) {
          firstCritBlockedToday = true;
          isCritRelief = false;
        } else {
          isCritRelief = true;
        }
      }

      const rawMainPreMult = basePart + (isPiercingBonus ? 0 : bonusRelief);
      let totalMain = rawMainPreMult;
      let piercingPart = isPiercingBonus ? bonusRelief : 0;

      let multFactor = 1.0;
      if (isCritRelief) {
        const cMult = 2.0 + critMultBonus;
        totalMain *= cMult;
        piercingPart *= cMult;
        multFactor *= cMult;
      }
      if (thornsHit) {
        totalMain *= 0.5;
        piercingPart *= 0.5;
        multFactor *= 0.5;
      }

      const appliedMain = applyArmor(totalMain, isCritRelief);
      const armorRatio = totalMain > 0 ? appliedMain / totalMain : 1.0;
      const packetApplied = appliedMain + piercingPart;
      progress += packetApplied;
      dayRelief += packetApplied;
      stats.totalRelief += packetApplied;

      // Attribute applied relief to telemetry buckets accurately
      if (isOverflowExtraHit) {
        stats.overflowExtraRelief += packetApplied;
      } else if (dev02Mult > 1.0) {
        stats.overflowExtraRelief += basePart * ((dev02Mult - 1.0) / dev02Mult) * multFactor * armorRatio;
      }
      if (rawScaleConsec > 0) stats.scaleByConsecutiveRelief += rawScaleConsec * multFactor * armorRatio;
      if (rawOv09Bonus > 0) stats.ov09BonusRelief += rawOv09Bonus * multFactor * armorRatio;
      if (rawScaleCold > 0) {
        const appliedSc = rawScaleCold * multFactor * armorRatio;
        stats.scaleByColdRelief += appliedSc;
        dayColdRelief += appliedSc;
      }
      if (rawCd09Bonus > 0) {
        const appliedCd09 = rawCd09Bonus * multFactor * (isPiercingBonus ? 1.0 : armorRatio);
        stats.cd09BonusRelief += appliedCd09;
        dayColdRelief += appliedCd09;
      }
      if (rawColdComboDelta > 0) {
        stats.comboRelief.cold += rawColdComboDelta * multFactor * (isPiercingBonus ? 1.0 : armorRatio);
      }
      if (rawRp09Bonus > 0) stats.rp09BonusRelief += rawRp09Bonus * multFactor * armorRatio;

      if (card.id === 'ov_09') stats.ov09TotalRelief += packetApplied;
      else if (card.id === 'cd_09') stats.cd09TotalRelief += packetApplied;
      else if (card.id === 'rp_09') stats.rp09TotalRelief += packetApplied;

      const traceEffects = recordEvents ? [] : null;
      const traceBarrages = recordEvents ? [] : null;

      // Battery bonus barrage (device barrage -> roundBarrageEvents ONLY)
      if (consumeBatteryNow) {
        const bDmg = opts.dev03Variant === 'T1' ? 6 : opts.dev03Variant === 'T2' ? 0 : 8;
        if (bDmg > 0) {
          const dealt = emitBarrage(1, bDmg, false);
          if (recordEvents) traceBarrages.push({ source: 'dev_03', count: 1, dmgEach: bDmg, dealt, countsForRoute4: false });
        }
      }
      // dev_02 bonus barrage (device barrage -> roundBarrageEvents ONLY)
      if (dev02BonusBarrage > 0) {
        const dealt = emitBarrage(1, dev02BonusBarrage, false);
        if (recordEvents) traceBarrages.push({ source: 'dev_02', count: 1, dmgEach: dev02BonusBarrage, dealt, countsForRoute4: false });
      }
      // Crit free barrage (crit barrage -> roundBarrageEvents ONLY)
      if (critEmitsBarrage) {
        const dealt = emitBarrage(1, opts.critBarrageDmg, false);
        if (recordEvents) traceBarrages.push({ source: 'crit', count: 1, dmgEach: opts.critBarrageDmg, dealt, countsForRoute4: false });
      }

      // Card-initiated barrages & healing
      let healedAmount = 0;
      for (let e = 0; e < card.effects.length; e++) {
        const ef = card.effects[e];
        if (ef.type === 'SPAWN_BARRAGE') {
          const dealt = emitBarrage(ef.count, ef.damage_each, true);
          if (isOverflowExtraHit) stats.overflowExtraRelief += dealt;
          if (recordEvents) {
            traceBarrages.push({ source: 'card', count: ef.count, dmgEach: ef.damage_each, dealt, countsForRoute4: true });
            traceEffects.push({ type: 'SPAWN_BARRAGE', count: ef.count, damage_each: ef.damage_each, dealt });
          }
        } else if (ef.type === 'HEAL_HP') {
          const prevHp = curHp;
          curHp = Math.min(100, curHp + ef.amount);
          healedAmount += curHp - prevHp;
          if (recordEvents) traceEffects.push({ type: 'HEAL_HP', amount: ef.amount, actualHeal: curHp - prevHp });
        } else if (recordEvents) {
          traceEffects.push({ type: ef.type });
        }
      }

      let triggerEventRecord = null;
      if (recordEvents) {
        triggerEventRecord = {
          step: triggerKind === 'main' ? 'main_hit' : 'derived_trigger',
          day,
          slotIdx,
          cardId: card.id,
          triggerKind,
          eventId,
          isOverflowExtraHit,
          isSealed,
          dev02Mult,
          consumeBatteryNow,
          dev04ActiveNow,
          derivedMeta,
          relief: {
            basePart,
            bonusRelief,
            isPiercingBonus,
            totalMain,
            piercingPart,
            appliedMain,
            packetApplied,
            barrageDealt: traceBarrages.reduce((acc, b) => acc + b.dealt, 0),
          },
          crit: {
            chance: critChance,
            roll: critRoll,
            rolled: rolledCrit,
            blockedByTag: rolledCrit && !isCritRelief,
            isCritRelief,
            mult: isCritRelief ? 2.0 + critMultBonus : 1.0,
          },
          thorns: thornsHit
            ? { hit: true, hpLost: opts.boss05ThornsHp, reliefMult: 0.5 }
            : { hit: false, hpLost: 0, reliefMult: 1.0 },
          dev06Mirror: null,
          effects: traceEffects,
          barrages: traceBarrages,
          healedAmount,
          roundTriggerEvents,
          roundTriggerScore,
          progressAfter: progress,
          hpAfter: curHp,
        };
        dayEvents.push(triggerEventRecord);
      }

      // Immediate Boss05 HP <= 0 termination (GPT Round 18 F3: finish this event's relief packet, then abort!)
      if (curHp <= 0) {
        abortedByThorns = true;
        return triggerEventRecord || true;
      }

      // ON_NTH_TRIGGER_ECHO checks (reads roundTriggerEvents, max 3/day, does NOT add trigger events or barrages)
      if (roundEchoes < 3) {
        for (let s = 0; s < nSlots && roundEchoes < 3; s++) {
          const efList = slots[s].effects;
          for (let e = 0; e < efList.length && roundEchoes < 3; e++) {
            const ef = efList[e];
            if (ef.type === 'ON_NTH_TRIGGER_ECHO' && roundTriggerEvents % ef.nth === 0) {
              roundEchoes += 1;
              let echoDmg = ef.damage;
              const echoCritRoll = battleRoll100(seedInt, week, day, s, 100 + roundEchoes, 'crit');
              const echoCrit = echoCritRoll <= 8;
              let echoIsCrit = false;
              if (echoCrit) {
                if (bossTagId === 'tag_first_crit_block' && !firstCritBlockedToday) {
                  firstCritBlockedToday = true;
                } else {
                  echoDmg *= 2.0;
                  echoIsCrit = true;
                }
              }
              const appliedEcho = applyArmor(echoDmg, echoIsCrit);
              progress += appliedEcho;
              dayRelief += appliedEcho;
              stats.totalRelief += appliedEcho;
              stats.echoRelief += appliedEcho;
              if (recordEvents) {
                dayEvents.push({
                  step: 'echo',
                  day,
                  slotIdx: s,
                  cardId: slots[s].id,
                  sourceEventId: eventId,
                  roundEchoes,
                  nth: ef.nth,
                  relief: appliedEcho,
                  crit: {
                    chance: 8,
                    roll: echoCritRoll,
                    rolled: echoCrit,
                    blockedByTag: echoCrit && !echoIsCrit,
                    isCritRelief: echoIsCrit,
                  },
                  progressAfter: progress,
                });
              }
            }
          }
        }
      }

      // Right-neighbor & All-right probability buffs ONLY on main trigger & NOT sealed by boss_04
      if (triggerKind === 'main' && !isSealed) {
        for (let e = 0; e < card.effects.length; e++) {
          const ef = card.effects[e];
          if (ef.type === 'BUFF_RIGHT_PROB' && slotIdx + 1 < nSlots) {
            rightBuffFamily[slotIdx + 1] += ef.delta_prob;
          } else if (ef.type === 'BUFF_ALL_PROB') {
            for (let k = slotIdx + 1; k < nSlots; k++) {
              allProbBuff[k] += ef.delta_prob;
            }
          }
        }
      }

      // Derived triggers (disabled if boss_04 sealed or dev_02 suppressed extra derived)
      if (!isSealed && !dev02SuppressDerived && !abortedByThorns) {
        for (let e = 0; e < card.effects.length && !abortedByThorns; e++) {
          const ef = card.effects[e];
          if (
            ef.type === 'REPEAT_SELF_CHANCE' &&
            (triggerKind === 'main' || triggerKind === 'repeat_self') &&
            slotRepeatCount[slotIdx] < 2 &&
            slotRealTriggers[slotIdx] < allTriggerCap
          ) {
            const rIdx = slotRepeatCount[slotIdx];
            const repeatRoll = battleRoll100(seedInt, week, day, slotIdx, rIdx, 'repeat_self');
            if (repeatRoll <= ef.chance) {
              slotRepeatCount[slotIdx] += 1;
              const childEvent = executeRealTrigger({
                slotIdx,
                triggerKind: 'repeat_self',
                dev04ActiveNow,
                derivedMeta: recordEvents ? { sourceSlotIdx: slotIdx, chance: ef.chance, chanceRoll: repeatRoll } : null,
              });
              if (childEvent && !abortedByThorns && deviceId === 'dev_06' && dev06Procs < opts.dev06MirrorCap) {
                dev06Procs += 1;
                stats.dev06MirrorCount += 1;
                roundTriggerScore += 1; // mirror score ONLY (never triggers boss_05 / combo / echo)
                const mirrorDealt = emitBarrage(1, opts.dev06MirrorBarrageDmg, false);
                stats.dev06MirrorBarrageRelief += mirrorDealt;
                if (recordEvents && typeof childEvent === 'object') {
                  childEvent.dev06Mirror = {
                    mirrorIndex: dev06Procs,
                    barrageDmg: opts.dev06MirrorBarrageDmg,
                    relief: mirrorDealt,
                    roundTriggerScore,
                  };
                }
              }
            }
          } else if (
            ef.type === 'TRIGGER_LEFT_CHANCE' &&
            triggerKind === 'main' &&
            slotIdx > 0 &&
            dayRerollCount < 4 &&
            slotRealTriggers[slotIdx - 1] < allTriggerCap
          ) {
            const rerollChanceRoll = battleRoll100(seedInt, week, day, slotIdx, dayRerollCount, 'reroll_left');
            if (rerollChanceRoll <= ef.chance) {
              dayRerollCount += 1;
              const leftProb = calcSlotEffProb(slotIdx - 1, false);
              const leftRoll = battleRoll100(seedInt, week, day, slotIdx - 1, 50 + dayRerollCount, 'main_roll');
              if (leftRoll <= Math.min(100, leftProb)) {
                const childEvent = executeRealTrigger({
                  slotIdx: slotIdx - 1,
                  triggerKind: 'reroll_left',
                  dev04ActiveNow: false,
                  derivedMeta: recordEvents
                    ? { sourceSlotIdx: slotIdx, chance: ef.chance, chanceRoll: rerollChanceRoll, leftProb, leftRoll }
                    : null,
                });
                if (childEvent && !abortedByThorns && deviceId === 'dev_06' && dev06Procs < opts.dev06MirrorCap) {
                  dev06Procs += 1;
                  stats.dev06MirrorCount += 1;
                  roundTriggerScore += 1;
                  const mirrorDealt = emitBarrage(1, opts.dev06MirrorBarrageDmg, false);
                  stats.dev06MirrorBarrageRelief += mirrorDealt;
                  if (recordEvents && typeof childEvent === 'object') {
                    childEvent.dev06Mirror = {
                      mirrorIndex: dev06Procs,
                      barrageDmg: opts.dev06MirrorBarrageDmg,
                      relief: mirrorDealt,
                      roundTriggerScore,
                    };
                  }
                }
              }
            }
          }
        }
      }

      return triggerEventRecord || true;
    };

    // ==================== MAIN LEFT-TO-RIGHT SCAN ====================
    for (let i = 0; i < nSlots && !abortedByThorns; i++) {
      stats.totalSlotsScanned += 1;
      const dev04ActiveNow =
        deviceId === 'dev_04' && i >= opts.dev04MinStreak && !streakBroken && consecutiveSuccessSlots >= opts.dev04MinStreak;
      const pBreakdown = recordEvents ? {} : null;
      const pEff = calcSlotEffProb(i, dev04ActiveNow, pBreakdown);

      if (pEff > 100) stats.overflowPeffSlots += 1;

      // Rule replacement (dev_02) runs BEFORE caps
      let mainCount = 0;
      let dev02Mult = 1.0;
      let dev02BonusBarrage = 0;
      let dev02SuppressDerived = false;
      let scanRoll = null;
      let scanRollType = null;

      if (deviceId === 'dev_02' && pEff > 100) {
        hadOverflowToday = true;
        stats.dev02CompressedSlots += 1;
        mainCount = 1;
        const maxMult = opts.dev02Variant === 'V2' ? 2.0 : 2.5;
        dev02Mult = Math.min(pEff / 100, maxMult);
        dev02BonusBarrage = opts.dev02Variant === 'V2' ? 0 : 8;
        dev02SuppressDerived = true;
        scanRollType = 'dev02_compress';
      } else if (pEff > 100) {
        const guaranteed = Math.floor(pEff / 100);
        const rem = pEff - guaranteed * 100;
        let extra = 0;
        if (rem > 0) {
          scanRoll = battleRoll100(seedInt, week, day, i, 0, 'overflow_rem');
          extra = scanRoll <= rem ? 1 : 0;
          scanRollType = 'overflow_rem';
        } else {
          scanRollType = 'guaranteed_only';
        }
        mainCount = guaranteed + extra;
        if (mainCount >= 2) hadOverflowToday = true;
      } else {
        scanRoll = battleRoll100(seedInt, week, day, i, 0, 'main_roll');
        scanRollType = 'main_roll';
        mainCount = scanRoll <= pEff ? 1 : 0;
      }

      // Apply all_trigger_cap (ed_03: 2)
      const preCapMainCount = mainCount;
      mainCount = Math.min(mainCount, Math.max(0, allTriggerCap - slotRealTriggers[i]));
      if (mainCount >= 2) stats.overflowExtraMainTriggers += mainCount - 1;

      if (recordEvents) {
        dayEvents.push({
          step: 'slot_scan',
          day,
          slotIdx: i,
          cardId: slots[i].id,
          pEff,
          pBreakdown,
          roll: scanRoll,
          rollType: scanRollType,
          mainCount,
          preCapMainCount,
          outcome: mainCount === 0 ? 'cold' : scanRollType === 'dev02_compress' ? 'compressed' : mainCount >= 2 ? 'overflow' : 'success',
          dev04ActiveNow,
        });
      }

      if (mainCount === 0) {
        // Lock main-scan cold
        roundColdSlots += 1;
        streakBroken = true;

        // Card ON_COLD_PROC (GDD §3.4: secondary effect coefficients do NOT scale with upgrade level)
        const card = slots[i];
        const coldEffects = recordEvents ? [] : null;
        let coldProcTotalRelief = 0;
        for (let e = 0; e < card.effects.length; e++) {
          const ef = card.effects[e];
          if (ef.type === 'ON_COLD_PROC') {
            coldCardTriggersToday += 1;
            const coldDevMult = deviceId === 'dev_05' && opts.dev05Variant === 'B' ? opts.dev05ColdMult : 1.0;
            const noComboDmg = ef.relief * coldDevMult;
            const coldDmg = noComboDmg * todayColdMult;
            const appliedCold = applyArmor(coldDmg, false);
            progress += appliedCold;
            dayRelief += appliedCold;
            stats.totalRelief += appliedCold;
            stats.coldProcRelief += appliedCold;
            dayColdRelief += appliedCold;
            coldProcTotalRelief += appliedCold;
            if (todayColdMult > 1.0 && coldDmg > 0) {
              stats.comboRelief.cold += appliedCold * ((coldDmg - noComboDmg) / coldDmg);
            }
            let healedHp = 0;
            if (ef.heal_hp) {
              const prevHp = curHp;
              curHp = Math.min(100, curHp + ef.heal_hp);
              healedHp = curHp - prevHp;
            }
            let barrageDealt = 0;
            if (ef.barrage_count) {
              barrageDealt = emitBarrage(ef.barrage_count, ef.barrage_dmg, true);
              stats.coldProcRelief += barrageDealt;
              dayColdRelief += barrageDealt;
              coldProcTotalRelief += barrageDealt;
            }
            if (recordEvents) {
              coldEffects.push({
                type: 'ON_COLD_PROC',
                appliedCold,
                healedHp,
                barrageDealt,
                todayColdMult,
                coldDevMult,
              });
            }
          }
        }

        // dev_01: independent device right buff
        let dev01RightBuff = 0;
        if (deviceId === 'dev_01' && i + 1 < nSlots) {
          deviceRightBuff[i + 1] += opts.dev01ProbBonus;
          dev01RightBuff = opts.dev01ProbBonus;
        }

        // dev_05 variants
        let dev05Event = null;
        if (deviceId === 'dev_05') {
          const v = opts.dev05Variant;
          const cap = v === 'C' ? 1 : v === 'A' ? 2 : 3;
          if (dev05Procs < cap) {
            dev05Procs += 1;
            if (v === 'orig' || v === 'C') {
              const bDealt = emitBarrage(1, 8, false);
              pendingCritBonus = 35;
              if (recordEvents) dev05Event = { variant: v, procIdx: dev05Procs, barrageDealt: bDealt, pendingCritBonus };
            } else if (v === 'A') {
              const bDealt = emitBarrage(1, 8, false);
              if (recordEvents) dev05Event = { variant: v, procIdx: dev05Procs, barrageDealt: bDealt };
            } else if (v === 'B') {
              pendingCritBonus = opts.dev05CritBonus;
              pendingCritMultBonus = opts.dev05CritMultBonus;
              if (recordEvents) dev05Event = { variant: v, procIdx: dev05Procs, pendingCritBonus, pendingCritMultBonus };
            }
          }
        }

        if (recordEvents) {
          dayEvents.push({
            step: 'cold_proc',
            day,
            slotIdx: i,
            cardId: card.id,
            relief: coldProcTotalRelief,
            effects: coldEffects,
            dev01RightBuff,
            dev05Event,
            roundColdSlots,
            progressAfter: progress,
            hpAfter: curHp,
          });
        }
      } else {
        // Lock main-scan success
        if (!streakBroken) consecutiveSuccessSlots += 1;

        for (let m = 0; m < mainCount && !abortedByThorns; m++) {
          let consumeBatteryNow = false;
          if (deviceId === 'dev_03' && batteryCharged && !batteryConsumedToday && m === 0) {
            consumeBatteryNow = true;
            batteryConsumedToday = true;
          }
          executeRealTrigger({
            slotIdx: i,
            triggerKind: 'main',
            isOverflowExtraHit: m >= 1,
            dev02Mult: m === 0 ? dev02Mult : 1.0,
            dev02BonusBarrage: m === 0 ? dev02BonusBarrage : 0,
            dev02SuppressDerived,
            dev04ActiveNow,
            consumeBatteryNow,
          });
        }
      }
    }

    // Record daily counters
    const streakBin = Math.min(consecutiveSuccessSlots, 5);
    stats.consecutiveStreakDist[streakBin] += 1;
    if (roundTriggerEvents >= 7) stats.daysReach7Triggers += 1;
    if (roundTriggerEvents >= 8) stats.daysReach8Triggers += 1;
    if (roundTriggerEvents > stats.maxDayTriggerEvents) stats.maxDayTriggerEvents = roundTriggerEvents;

    stats.totalTriggerEvents += roundTriggerEvents;
    stats.totalTriggerScore += roundTriggerScore;
    stats.totalColdSlots += roundColdSlots;
    stats.totalBarrageEvents += roundBarrageEvents;
    stats.totalBarrageScore += roundBarrageScore;
    stats.totalEchoes += roundEchoes;

    if (abortedByThorns) {
      if (dayColdRelief > 0) stats.daysWithColdRelief += 1;
      if (recordEvents) {
        dayEvents.push({
          step: 'day_end',
          day,
          clearedToday: false,
          abortedByThorns: true,
          roundTriggerEvents,
          roundTriggerScore,
          roundColdSlots,
          consecutiveSuccessSlots,
          dayRelief,
          progress,
          target,
          hp: curHp,
        });
      }
      const logEntry = {
        day,
        roundTriggerEvents,
        roundTriggerScore,
        roundColdSlots,
        consecutiveSuccessSlots,
        dayRelief,
        progress,
        hp: curHp,
      };
      if (recordEvents) logEntry.events = dayEvents;
      stats.dayLogs.push(logEntry);
      break;
    }

    // ==================== END OF DAY 6 STEPS ====================
    // Step 2: dev_03 atomic expire-then-charge (GPT Round 18 F5)
    if (deviceId === 'dev_03') {
      const prevCharged = batteryCharged;
      batteryCharged = false;
      if (progress < target) {
        const cond =
          opts.dev03Variant === 'T1'
            ? roundTriggerEvents <= 2
            : opts.dev03Variant === 'T2'
              ? roundColdSlots >= 1 && roundTriggerEvents <= 4
              : roundTriggerEvents <= 4;
        if (cond) batteryCharged = true;
      }
      if (recordEvents) {
        dayEvents.push({
          step: 'dev03_refresh',
          day,
          prevCharged,
          batteryConsumedToday,
          nextCharged: batteryCharged,
          progress,
          target,
          roundColdSlots,
          roundTriggerEvents,
        });
      }
    }

    // Combo preconditions telemetry
    const repeatThreshold = nSlots >= 5 ? 8 : 7;
    if (roundColdSlots === 0) stats.comboPreconditions.daysNoCold += 1;
    if (hadOverflowToday) stats.comboPreconditions.daysHadOverflow += 1;
    if (roundColdSlots >= 2) stats.comboPreconditions.daysColdGe2 += 1;
    if (coldCardTriggersToday >= 2) stats.comboPreconditions.daysHadColdCard += 1;
    if (roundTriggerEvents >= repeatThreshold) stats.comboPreconditions.daysTriggerGeThresh += 1;

    // Step 3: End-of-day pure-combat Combos
    if (opts.enableCombos) {
      if (roundColdSlots === 0 && hadOverflowToday) {
        const bonus = dayRelief * opts.comboOverflowPct;
        progress += bonus;
        dayRelief += bonus;
        stats.totalRelief += bonus;
        stats.combosFired.overflow += 1;
        stats.comboRelief.overflow += bonus;
        if (recordEvents) {
          dayEvents.push({
            step: 'combo',
            day,
            comboId: 'combo_overflow',
            relief: bonus,
            progressAfter: progress,
          });
        }
      }
      if (roundColdSlots >= 2 && coldCardTriggersToday >= 2) {
        const bDealt = emitBarrage(opts.comboColdBarrageCount, opts.comboColdBarrageDmg, false);
        dayColdRelief += bDealt;
        stats.comboRelief.cold += bDealt;
        nextDayColdMult = opts.comboColdNextDayMult;
        stats.combosFired.cold += 1;
        if (recordEvents) {
          dayEvents.push({
            step: 'combo',
            day,
            comboId: 'combo_cold',
            relief: bDealt,
            nextDayColdMult,
            progressAfter: progress,
          });
        }
      }
      if (!comboRepeatFiredThisWeek && roundTriggerEvents >= repeatThreshold) {
        comboRepeatFiredThisWeek = true;
        progress += opts.comboRepeatBonus;
        dayRelief += opts.comboRepeatBonus;
        stats.totalRelief += opts.comboRepeatBonus;
        stats.combosFired.repeat += 1;
        stats.comboRelief.repeat += opts.comboRepeatBonus;
        if (recordEvents) {
          dayEvents.push({
            step: 'combo',
            day,
            comboId: 'combo_repeat',
            relief: opts.comboRepeatBonus,
            progressAfter: progress,
          });
        }
      }
    }

    if (dayColdRelief > 0) stats.daysWithColdRelief += 1;

    // Step 4 & 5: Day 3 boss_02 check AFTER Day 3 relief settles (GPT Round 18 §5)
    if (day === 3 && bossId === 'boss_02' && progress < target * 0.55) {
      const targetBefore = target;
      target += Math.round(originalTarget * 0.2);
      stats.boss02Triggered = true;
      if (recordEvents) {
        dayEvents.push({
          step: 'boss02_check',
          day,
          triggered: true,
          progress,
          targetBefore,
          targetAfter: target,
        });
      }
    } else if (recordEvents && day === 3 && bossId === 'boss_02') {
      dayEvents.push({
        step: 'boss02_check',
        day,
        triggered: false,
        progress,
        targetBefore: target,
        targetAfter: target,
      });
    }

    // Step 6: Clear check
    const clearedToday = progress >= target;
    if (recordEvents) {
      dayEvents.push({
        step: 'day_end',
        day,
        clearedToday,
        abortedByThorns: false,
        roundTriggerEvents,
        roundTriggerScore,
        roundColdSlots,
        consecutiveSuccessSlots,
        dayRelief,
        progress,
        target,
        hp: curHp,
      });
    }
    const logEntry = {
      day,
      roundTriggerEvents,
      roundTriggerScore,
      roundColdSlots,
      consecutiveSuccessSlots,
      dayRelief,
      progress,
      hp: curHp,
    };
    if (recordEvents) logEntry.events = dayEvents;
    stats.dayLogs.push(logEntry);

    if (clearedToday) {
      cleared = true;
      clearDay = day;
      break;
    }
  }

  // Week-end resolution (HP & heat delta)
  let heatGain = 0;
  let hpLost = 0;
  let runDefeated = false;

  if (abortedByThorns) {
    runDefeated = true;
  } else if (cleared) {
    const remainingDays = Math.max(0, totalDays - clearDay);
    const overflow = Math.max(0, progress - target);
    const baseClear = opts.clearBaseHeat + week * opts.clearWeekSlope;
    const earlyBonus = remainingDays * 3;
    const overflowBonus = Math.floor(Math.min(overflow / Math.max(1, target), 1.0) * opts.overflowHeatMax);
    heatGain = baseClear + earlyBonus + overflowBonus;
  } else if (isFinalWeek) {
    runDefeated = true;
  } else {
    const rem = Math.max(0, target - progress);
    hpLost = Math.max(8, Math.min(65, Math.ceil((45 * rem) / Math.max(1, target))));
    curHp -= hpLost;
    if (curHp <= 0) {
      runDefeated = true;
    } else {
      heatGain = 8; // Fixed non-final failure stipend (only if HP > 0!)
    }
  }

  return {
    cleared,
    clearDay,
    totalDays,
    abortedByThorns,
    runDefeated,
    progress,
    target,
    originalTarget,
    hp: curHp,
    hpLost,
    heatGain,
    stats,
  };
}

/**
 * Deterministic Boss + Compatible Tag selection using isolated `setup` stream.
 * Filters blacklist BEFORE indexing so it NEVER contaminates quiz/draft/battle RNG.
 */
export function selectBossAndTag(runSeed, bossPool = SLICE_BOSS_IDS, enableTag = false) {
  const setupRng = createStreamRng(runSeed, 'setup', 'boss_tag');
  const bossId = setupRng.pick(bossPool);
  if (!enableTag) return { bossId, bossTagId: null };
  const compatible = getCompatibleTags(bossId);
  const tag = setupRng.pick(compatible);
  return { bossId, bossTagId: tag.id };
}

/**
 * Preview-greedy lineup ordering using ONLY visible card stats/roles (NEVER peeks RNG!).
 * Evaluates all N! permutations (24 for 4 slots, 120 for 5 slots) with an analytical expected-value heuristic.
 */
function buildPermIndices(n) {
  const arr = [];
  for (let i = 0; i < n; i++) arr.push(i);
  const res = [];
  const gen = (cur, rem) => {
    if (rem.length === 0) {
      res.push(cur);
      return;
    }
    for (let i = 0; i < rem.length; i++) {
      gen(cur.concat(rem[i]), rem.slice(0, i).concat(rem.slice(i + 1)));
    }
  };
  gen([], arr);
  return res;
}
const PERM_INDICES = [null, buildPermIndices(1), buildPermIndices(2), buildPermIndices(3), buildPermIndices(4), buildPermIndices(5)];
const _rbBuf = new Float64Array(8);
const _abBuf = new Float64Array(8);
const _permSlotBuf = new Array(8);

function _scoreOrderFast(slots, n, deviceId, bossId, editionId, opts, bossTagId) {
  for (let i = 0; i < n; i++) {
    _rbBuf[i] = 0;
    _abBuf[i] = 0;
  }
  let expRelief = 0;
  let expTriggers = 0;
  let expCold = 0;
  let streakProb = 1.0;
  let prevSlotColdProb = 0;
  let pendingCritProb = 0;
  let hadOverflowExp = 0;
  let coldCardCount = 0;
  let prevSingleTriggerVal = 0;
  let prevSlotSuccessProb = 0;
  let allColdSoFar = 1.0;
  let firstHitBaseEv = 0;
  const coldDevMult = deviceId === 'dev_05' && opts.dev05Variant === 'B' ? opts.dev05ColdMult : 1.0;
  const dev02Max = opts.dev02Variant === 'V2' ? 2.0 : 2.5;
  const ed03Cap = editionId === 'ed_03' ? 2 : 4;
  const edProb = editionId === 'ed_04' ? -6 : 0;
  const armorPenalty = bossId === 'boss_03' ? 0.9 : 1.0;
  const isBoss03 = bossId === 'boss_03';
  const isDev01 = deviceId === 'dev_01';
  const isDev02 = deviceId === 'dev_02';
  const isDev03 = deviceId === 'dev_03';
  const isDev04 = deviceId === 'dev_04';
  const isDev05 = deviceId === 'dev_05';
  const isDev06 = deviceId === 'dev_06';
  const d6Mult = isDev06 ? opts.dev06DerivedMult : 1.0;
  let d6MirrorsLeft = isDev06 ? opts.dev06MirrorCap : 0;

  for (let i = 0; i < n; i++) {
    const c = slots[i];
    const lv = c.upgrade_level || 0;
    const isColdSafe = c.upgrade_mode === 'cold_safe';
    const upgProb = isColdSafe ? 0 : lv * 15;
    const upgRel = c.base_relief * (lv === 0 ? 1 : isColdSafe ? (lv === 1 ? 1.5 : 2.25) : (lv === 1 ? 1.35 : 1.8225));

    const devProb =
      (isDev01 && i > 0 ? prevSlotColdProb * opts.dev01ProbBonus : 0) +
      (isDev04 && i >= opts.dev04MinStreak ? streakProb * opts.dev04ProbBonus : 0);
    const tagProb =
      (bossTagId === 'tag_early_eight' && i === 0 ? -15 : 0) +
      (bossTagId === 'tag_day1_chill' ? -2.4 : 0);

    const rb = _rbBuf[i] > 90 ? 90 : _rbBuf[i] < 0 ? 0 : _rbBuf[i];
    let pEff = c.base_prob + upgProb + rb + _abBuf[i] + devProb + edProb + tagProb;
    if (pEff < 5) pEff = 5;
    else if (pEff > 350) pEff = 350;

    const pSuccess = pEff >= 100 ? 1 : pEff * 0.01;
    const pCold = 1 - pSuccess;
    const isDev02Compressed = isDev02 && pEff > 100;
    const rawHits = pEff * 0.01;
    const expMainHits = isDev02Compressed ? 1 : rawHits > ed03Cap ? ed03Cap : rawHits;
    const mult = isDev02Compressed ? (rawHits > dev02Max ? dev02Max : rawHits) : 1.0;
    if (pEff > 100) {
      const ovP = (pEff - 100) * 0.01;
      const clampedOv = ovP > 1 ? 1 : ovP;
      if (clampedOv > hadOverflowExp) hadOverflowExp = clampedOv;
    }

    expTriggers += expMainHits;
    expCold += pCold;
    streakProb *= pSuccess;
    prevSlotColdProb = pCold;
    const pFirstHit = allColdSoFar * pSuccess;
    allColdSoFar *= pCold;

    const dev04RelMult = isDev04 && i >= opts.dev04MinStreak ? 1 + (opts.dev04ReliefMult - 1) * streakProb : 1;
    const slotTaxMult = bossTagId === 'tag_slot_tax' ? (i === n - 1 ? 0.85 : 1.08) : 1.0;
    const baseHit = upgRel * mult * dev04RelMult * slotTaxMult;

    let hitVal = baseHit;
    let singleReTriggerVal = baseHit;
    const effects = c.effects;
    for (let e = 0; e < effects.length; e++) {
      const ef = effects[e];
      const t = ef.type;
      if (t === 'BUFF_RIGHT_PROB') {
        if (i + 1 < n) _rbBuf[i + 1] += ef.delta_prob * (isDev02Compressed ? 1 : expMainHits);
      } else if (t === 'BUFF_ALL_PROB') {
        const addAll = ef.delta_prob * (isDev02Compressed ? 1 : expMainHits);
        for (let k = i + 1; k < n; k++) _abBuf[k] += addAll;
      } else if (t === 'SCALE_BY_CONSECUTIVE') {
        const b = (i + 1) * streakProb * ef.per_slot;
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'ENDGAME_OVERFLOW_STREAK') {
        const idx = i + 1 < ef.table.length ? i + 1 : ef.table.length - 1;
        const b = ef.table[idx] * streakProb;
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'SCALE_BY_COLD') {
        coldCardCount += 1;
        const b = expCold * ef.per_cold * coldDevMult;
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'ENDGAME_COLD_BURST') {
        coldCardCount += 1;
        const b = expCold * ef.per_cold * coldDevMult * (isBoss03 ? 1.15 : 1.0);
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'ENDGAME_TRIGGER_SCORE') {
        const usedMirrors = isDev06 ? opts.dev06MirrorCap - d6MirrorsLeft : 0;
        const effScore = expTriggers + usedMirrors;
        const t1 = (effScore < ef.tier1_max ? effScore : ef.tier1_max) * ef.tier1_val;
        const t2Raw = (effScore < ef.tier2_max ? effScore : ef.tier2_max) - ef.tier1_max;
        const t2 = (t2Raw > 0 ? t2Raw : 0) * ef.tier2_val;
        const tot = t1 + t2;
        const b = tot < ef.cap ? tot : ef.cap;
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'ON_COLD_PROC') {
        coldCardCount += 1;
        expRelief += pCold * ef.relief * coldDevMult * armorPenalty;
        if (ef.barrage_count) {
          expRelief += pCold * ef.barrage_count * ef.barrage_dmg * (isBoss03 ? 1.25 : 1.0);
        }
      } else if (t === 'SPAWN_BARRAGE') {
        const b = ef.count * ef.damage_each * (isBoss03 ? 1.3 : 1.0);
        hitVal += b;
        singleReTriggerVal += b;
      } else if (t === 'REPEAT_SELF_CHANCE') {
        if (!isDev02Compressed) {
          const ch = ef.chance * 0.01;
          const effExtra = (ch + ch * ch) * (editionId === 'ed_03' ? 0.65 : 1.0);
          expTriggers += expMainHits * effExtra;
          const mir = d6MirrorsLeft > 0 ? Math.min(d6MirrorsLeft, expMainHits * effExtra) : 0;
          d6MirrorsLeft -= mir;
          hitVal += singleReTriggerVal * effExtra * d6Mult + (mir / Math.max(1e-6, expMainHits)) * opts.dev06MirrorBarrageDmg;
        }
      } else if (t === 'TRIGGER_LEFT_CHANCE') {
        if (i > 0 && !isDev02Compressed) {
          const extra = ef.chance * 0.01 * prevSlotSuccessProb;
          expTriggers += expMainHits * extra;
          const mir = d6MirrorsLeft > 0 ? Math.min(d6MirrorsLeft, expMainHits * extra) : 0;
          d6MirrorsLeft -= mir;
          hitVal += extra * prevSingleTriggerVal * d6Mult + (mir / Math.max(1e-6, expMainHits)) * opts.dev06MirrorBarrageDmg;
        }
      } else if (t === 'ON_NTH_TRIGGER_ECHO') {
        const ratio = expTriggers / ef.nth;
        const clampedR = ratio < 0.5 ? 0.5 : ratio > 3 ? 3 : ratio;
        hitVal += ((ef.damage * clampedR) / (expMainHits > 1 ? expMainHits : 1)) * 0.45;
      }
    }
    prevSingleTriggerVal = singleReTriggerVal;
    prevSlotSuccessProb = pSuccess;

    const rawCrit = 0.08 + pendingCritProb;
    const critChance = rawCrit > 0.6 ? 0.6 : rawCrit;
    const critExtraMult = pendingCritProb > 0 && isDev05 && opts.dev05Variant === 'B' ? 1.0 + opts.dev05CritMultBonus : 1.0;
    const critEvMult = 1 + critChance * critExtraMult;
    pendingCritProb = pendingCritProb * pCold;
    if (pendingCritProb < 0) pendingCritProb = 0;
    if (isDev05 && (opts.dev05Variant === 'B' || opts.dev05Variant === 'orig' || opts.dev05Variant === 'C')) {
      const cb = opts.dev05Variant === 'B' ? opts.dev05CritBonus * 0.01 : 0.35;
      const nextP = pendingCritProb + pCold * cb;
      pendingCritProb = nextP > cb ? cb : nextP;
    }

    firstHitBaseEv += pFirstHit * baseHit * critEvMult * armorPenalty;
    expRelief += expMainHits * hitVal * critEvMult * armorPenalty;
  }

  if (isDev03) {
    // Days 2..5 (or Days 2..4 under ed_01) can consume a charge banked on the prior day
    const dayShare = editionId === 'ed_01' ? 0.75 : 0.8;
    const pLowTrig4 =
      expTriggers <= 2.6 ? 0.95 : expTriggers >= 6.0 ? 0.05 : 0.95 - ((expTriggers - 2.6) / 3.4) * 0.9;
    if (opts.dev03Variant === 'T2') {
      const pHasCold = 1 - streakProb;
      const pCharge = pHasCold * pLowTrig4;
      expRelief += dayShare * pCharge * firstHitBaseEv * ((opts.dev03T2Mult ?? 1.5) - 1);
    } else if (opts.dev03Variant === 'T1') {
      const pLowTrig2 =
        expTriggers <= 1.2 ? 0.95 : expTriggers >= 4.0 ? 0.05 : 0.95 - ((expTriggers - 1.2) / 2.8) * 0.9;
      expRelief += dayShare * pLowTrig2 * (firstHitBaseEv * 0.5 + 6);
    } else {
      expRelief += dayShare * pLowTrig4 * (firstHitBaseEv * 0.6 + 8);
    }
  }

  if (opts.enableCombos) {
    if (hadOverflowExp > 0 && streakProb > 0.2) {
      expRelief *= 1 + opts.comboOverflowPct * streakProb * hadOverflowExp;
    }
    if (coldCardCount >= 2 && expCold >= 1.45) {
      const rawCp = (expCold - 1.0) / 1.4;
      const coldComboProb = rawCp > 1 ? 1 : rawCp;
      expRelief += coldComboProb * (opts.comboColdBarrageCount * opts.comboColdBarrageDmg + expCold * 24 * (opts.comboColdNextDayMult - 1));
    }
    const repThresh = n >= 5 ? 8 : 7;
    if (expTriggers >= repThresh * 0.72) {
      const rRatio = expTriggers / repThresh;
      expRelief += (opts.comboRepeatBonus / 5) * (rRatio > 1 ? 1 : rRatio);
    }
  }

  const thornsWarn = opts.boss05Threshold - 1.0;
  if (bossId === 'boss_05' && expTriggers > thornsWarn) {
    expRelief -= (expTriggers - thornsWarn) * (opts.boss05ThornsHp * 6.5);
  }
  return expRelief;
}

export function analyticalOrderScore(slots, deviceId, bossId, editionId, options = null, bossTagId = null) {
  const opts = !options || options === DEFAULT_ENGINE_OPTS ? DEFAULT_ENGINE_OPTS : { ...DEFAULT_ENGINE_OPTS, ...options };
  return _scoreOrderFast(slots, slots.length, deviceId, bossId, editionId, opts, bossTagId);
}

export function previewGreedyOrder(slots, deviceId, bossId, editionId, options = null, bossTagId = null) {
  const n = slots.length;
  if (n <= 1) return slots.slice();
  const opts = !options || options === DEFAULT_ENGINE_OPTS ? DEFAULT_ENGINE_OPTS : { ...DEFAULT_ENGINE_OPTS, ...options };
  const perms = PERM_INDICES[n];
  let bestPerm = perms[0];
  let bestScore = -Infinity;
  for (let p = 0; p < perms.length; p++) {
    const idx = perms[p];
    for (let k = 0; k < n; k++) _permSlotBuf[k] = slots[idx[k]];
    const sc = _scoreOrderFast(_permSlotBuf, n, deviceId, bossId, editionId, opts, bossTagId);
    if (sc > bestScore) {
      bestScore = sc;
      bestPerm = idx;
    }
  }
  const out = new Array(n);
  for (let k = 0; k < n; k++) out[k] = slots[bestPerm[k]];
  return out;
}

export { STARTER_CARDS, SLICE_CARDS, DEVICES, SPECIAL_EDITIONS, SLICE_BOSS_IDS };
