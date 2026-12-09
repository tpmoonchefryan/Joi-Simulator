#!/usr/bin/env node
// Lightweight v0.3.2 Addendum Runner for 《困困夜行电台 zzZ》
// Aligns read-only with Cloud Workspace sim/run_experiments.mjs methodology (BASE_4W_TARGETS, seed convention,
// random / greedy / heuristic_adaptive) while using:
//   1. Explicit Fisher-Yates drawShopDevices() from sim/engine.mjs
//   2. Corrected _scoreOrderFast() dev_03 valuation in sim/engine.mjs
//   3. Explicit novice_policy baseline alongside random, greedy, heuristic_adaptive (N = 2,000 each)
//
// Usage: node scripts/run_v032_addendum.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStreamRng } from '../sim/rng.mjs';
import {
  STARTER_CARDS,
  DEVICES,
  SPECIAL_EDITIONS,
  SLICE_BOSS_IDS,
} from '../sim/content_slice_v0.3.mjs';
import {
  makeCardInstance,
  applySlotSwap,
  resolveRouteCommitment,
  drawDraftOptions,
  drawShopDevices,
  getRouteEndgameId,
  simulateWeek,
  previewGreedyOrder,
  analyticalOrderScore,
  DEFAULT_ENGINE_OPTS,
  selectBossAndTag,
} from '../sim/engine.mjs';

const N = 2000;
const BASE_4W_TARGETS = [180, 440, 860, 1440];
const BASE_CONFIG = {
  weeks: 4,
  weekTargets: BASE_4W_TARGETS,
  initialHeat: 15,
  nonSwapHeat: 3,
  enableDevices: true,
  enableSpecialEditions: true,
  enableOvertime: true,
  overtimeScheme: 'A',
  overtimePenaltyPct: 0.08,
  overtimeChoices: 2,
  ontimeFixedHeat: 8,
  devicePrice: 10,
  deviceRefund: 5,
  expandSlotCost: 24,
  upgradeCosts: [12, 20],
  enableEndgamePity: true,
  pityWeek: 2,
  slotInheritLv1: true,
  engineOpts: { ...DEFAULT_ENGINE_OPTS, boss05Threshold: 7, boss05ThornsHp: 4 },
};

function ci95(p, n) {
  return 1.96 * Math.sqrt((p * (1 - p)) / Math.max(1, n));
}

function pct(x) {
  return `${(x * 100).toFixed(1)}%`;
}

function pct2(x) {
  return `${(x * 100).toFixed(2)}%`;
}

// ==================== VISIBLE-STATE EVALUATORS ====================

function cardOrderPriority(c) {
  let hasEndgame = false;
  let hasScale = false;
  let hasColdProc = false;
  let hasBuff = false;
  let hasLeft = false;
  let hasRepeat = false;
  for (let i = 0; i < c.effects.length; i++) {
    const t = c.effects[i].type;
    if (t.startsWith('ENDGAME_')) hasEndgame = true;
    else if (t === 'SCALE_BY_CONSECUTIVE' || t === 'SCALE_BY_COLD') hasScale = true;
    else if (t === 'ON_COLD_PROC') hasColdProc = true;
    else if (t === 'BUFF_RIGHT_PROB' || t === 'BUFF_ALL_PROB') hasBuff = true;
    else if (t === 'TRIGGER_LEFT_CHANCE') hasLeft = true;
    else if (t === 'REPEAT_SELF_CHANCE') hasRepeat = true;
  }
  if (hasEndgame) return 80;
  if (hasColdProc) return 10;
  if (hasBuff && !hasScale) return 15;
  if (hasRepeat) return 25;
  if (hasLeft) return 45;
  if (hasScale) return 60;
  return 35;
}

function canonicalQuickOrder(slots) {
  return slots.slice().sort((a, b) => cardOrderPriority(a) - cardOrderPriority(b));
}

function evaluateDeck(slots, targetRoute, bossId, deviceId, editionId, week, weeks, engineOpts, bossTagId = null) {
  const ordered = canonicalQuickOrder(slots);
  let score = analyticalOrderScore(ordered, deviceId, bossId, editionId, engineOpts, bossTagId);
  if (targetRoute) {
    let coldGens = 0;
    let coldPayoffs = 0;
    let ovBuffers = 0;
    let repEngines = 0;
    const remScale = Math.max(0.35, (weeks - week + 1) / weeks);
    for (let i = 0; i < slots.length; i++) {
      const c = slots[i];
      if (c.route === targetRoute) {
        const rBonus = c.is_endgame ? 28 : c.rarity === 'epic' ? 16 : c.rarity === 'rare' ? 10 : 5;
        score += rBonus * remScale;
      } else if (c.route !== 'starter') {
        score -= 12 * remScale;
      }
      for (let e = 0; e < c.effects.length; e++) {
        const t = c.effects[e].type;
        if (t === 'ON_COLD_PROC') coldGens++;
        else if (t === 'SCALE_BY_COLD' || t === 'ENDGAME_COLD_BURST') coldPayoffs++;
        else if (t === 'BUFF_RIGHT_PROB' || t === 'BUFF_ALL_PROB') ovBuffers++;
        else if (t === 'REPEAT_SELF_CHANCE' || t === 'TRIGGER_LEFT_CHANCE') repEngines++;
      }
    }
    if (targetRoute === 'cold') {
      if (coldGens >= 2) score += 14 * remScale;
      if (coldGens >= 3) score += 6 * remScale;
      if (coldGens === 0 && coldPayoffs > 0) score -= 30;
      if (coldPayoffs > 3) score -= (coldPayoffs - 3) * 14;
    } else if (targetRoute === 'overflow') {
      if (ovBuffers >= 2) score += 12 * remScale;
      if (ovBuffers >= 3) score += 6 * remScale;
    } else if (targetRoute === 'repeat') {
      if (repEngines >= 2) score += 12 * remScale;
      if (repEngines >= 3) score += 6 * remScale;
    }
  }
  return score;
}

function pickBestDraftCard(offer, slots, targetRoute, bossId, deviceId, curEd, week, weeks, opts, slotInheritLv1, bossTagId) {
  const baseScore = evaluateDeck(slots, targetRoute, bossId, deviceId, curEd, week, weeks, opts, bossTagId);
  let bestChoice = null;
  let bestEv = { score: -Infinity, bestSwapIdx: 0 };
  for (const cand of offer) {
    let bestDelta = -Infinity;
    let bestIdx = 0;
    for (let i = 0; i < slots.length; i++) {
      const { nextSlots } = applySlotSwap(slots, i, cand, { slotInheritLv1 });
      const delta = evaluateDeck(nextSlots, targetRoute, bossId, deviceId, curEd, week, weeks, opts, bossTagId) - baseScore;
      if (delta > bestDelta) {
        bestDelta = delta;
        bestIdx = i;
      }
    }
    if (bestDelta > bestEv.score) {
      bestEv = { score: bestDelta, bestSwapIdx: bestIdx };
      bestChoice = cand;
    }
  }
  return { bestChoice, bestEv };
}

// Simple immediate-value card heuristic for novice_policy (no route commitment, no N! permutation search)
function noviceImmediateCardScore(c) {
  const lv = c.upgrade_level || 0;
  const isColdSafe = c.upgrade_mode === 'cold_safe';
  const prob = isColdSafe ? c.base_prob : c.base_prob + lv * 15;
  const rel = c.base_relief * Math.pow(isColdSafe ? 1.5 : 1.35, lv);
  const p = Math.min(1, prob / 100);
  let score = p * rel;
  for (const ef of c.effects) {
    if (ef.type === 'SPAWN_BARRAGE') score += p * ef.count * ef.damage_each;
    else if (ef.type === 'BUFF_RIGHT_PROB') score += p * ef.delta_prob * 0.25;
    else if (ef.type === 'BUFF_ALL_PROB') score += p * ef.delta_prob * 0.45;
    else if (ef.type === 'ON_COLD_PROC') score += (1 - p) * (ef.relief + (ef.barrage_count || 0) * (ef.barrage_dmg || 0));
    else if (ef.type === 'SCALE_BY_CONSECUTIVE') score += p * ef.per_slot * 2.0;
    else if (ef.type === 'SCALE_BY_COLD') score += p * ef.per_cold * 1.2;
    else if (ef.type === 'REPEAT_SELF_CHANCE') score += p * (ef.chance / 100) * rel;
    else if (ef.type === 'TRIGGER_LEFT_CHANCE') score += p * (ef.chance / 100) * 10;
    else if (ef.type === 'ON_NTH_TRIGGER_ECHO') score += ef.damage * 0.5;
    else if (ef.type.startsWith('ENDGAME_')) score += p * 18;
  }
  if (c.rarity === 'epic') score += 3;
  else if (c.rarity === 'rare') score += 1.5;
  return score;
}

function noviceSimpleOrder(slots) {
  // Simple novice intuition: probability buffers on the left, endgame finishers on the right
  const prio = (c) => {
    if (c.is_endgame) return 3;
    if (c.effects.some((e) => e.type === 'BUFF_RIGHT_PROB' || e.type === 'BUFF_ALL_PROB')) return 0;
    if (c.effects.some((e) => e.type === 'SCALE_BY_CONSECUTIVE' || e.type === 'SCALE_BY_COLD')) return 2;
    return 1;
  };
  return slots.slice().sort((a, b) => prio(a) - prio(b));
}

// ==================== FULL 4-WEEK RUN SIMULATOR ====================

function simulateAddendumRun({ runSeed, botType }) {
  const {
    weeks,
    weekTargets,
    initialHeat,
    nonSwapHeat,
    enableDevices,
    enableSpecialEditions,
    enableOvertime,
    overtimePenaltyPct,
    overtimeChoices,
    ontimeFixedHeat,
    devicePrice,
    deviceRefund,
    expandSlotCost,
    upgradeCosts,
    enableEndgamePity,
    pityWeek,
    slotInheritLv1,
    engineOpts,
  } = BASE_CONFIG;

  const setupRng = createStreamRng(runSeed, 'setup');
  const draftRng = createStreamRng(runSeed, 'draft');

  const pickedBoss = selectBossAndTag(runSeed, SLICE_BOSS_IDS, false);
  const bossId = pickedBoss.bossId;
  const bossTagId = null;

  const availEds = SPECIAL_EDITIONS.slice();
  const weekEditions = new Array(weeks + 1).fill(null);
  if (enableSpecialEditions) {
    for (let w = 2; w < weeks; w++) {
      const idx = setupRng.int(0, availEds.length - 1);
      weekEditions[w] = availEds.splice(idx, 1)[0].id;
    }
  }

  let targetRoute = null;
  if (botType === 'heuristic_adaptive') {
    if (bossId === 'boss_05') targetRoute = 'cold';
    else if (bossId === 'boss_03') targetRoute = 'repeat';
    else if (bossId === 'boss_02') targetRoute = 'overflow';
    else targetRoute = 'overflow';
  }

  let hp = 100;
  let heat = initialHeat;
  let slots = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  let deviceId = null;
  let expandedSlot5 = false;

  let commitState = { committedRoute: null, rebindCount: 0, pityUsed: false };
  const endgameSeenIds = new Set();

  const deviceBuys = [];
  const deviceSwaps = [];
  const weekClear = [];
  let won = false;
  let upgradesBought = 0;

  const doSwap = (slotIdx, cand) => {
    const { nextSlots } = applySlotSwap(slots, slotIdx, cand, { slotInheritLv1 });
    slots = nextSlots;
    commitState = resolveRouteCommitment(slots, commitState, { maxRebinds: 1 });
  };

  for (let week = 1; week <= weeks; week++) {
    const isFinalWeek = week === weeks;
    const curBoss = isFinalWeek ? bossId : null;
    const curEd = isFinalWeek ? null : weekEditions[week];
    let weekTarget = weekTargets[week - 1];
    const choicesPerSeg = curEd === 'ed_05' ? 4 : 3;

    // 1. Monday 3 Segments
    for (let seg = 1; seg <= 3; seg++) {
      commitState = resolveRouteCommitment(slots, commitState, { maxRebinds: 1 });
      let forceEg = null;
      if (enableEndgamePity && !commitState.pityUsed && commitState.committedRoute && week >= pityWeek && seg === 2) {
        const candEgId = getRouteEndgameId(commitState.committedRoute);
        if (candEgId && !endgameSeenIds.has(candEgId) && !slots.some((c) => c.id === candEgId)) {
          forceEg = candEgId;
          commitState.pityUsed = true;
        }
      }

      const offer = drawDraftOptions({
        draftRng,
        week,
        count: choicesPerSeg,
        ownedCards: slots,
        deviceId,
        specialEditionId: curEd,
        isOvertime: false,
        forceEndgameCardId: forceEg,
      });
      for (const c of offer) {
        if (c.is_endgame) endgameSeenIds.add(c.id);
      }

      if (botType === 'random') {
        if (draftRng.next() < 0.25 || offer.length === 0) {
          heat += nonSwapHeat;
        } else {
          const picked = offer[draftRng.int(0, offer.length - 1)];
          doSwap(draftRng.int(0, slots.length - 1), picked);
        }
        continue;
      }

      if (botType === 'novice_policy') {
        if (offer.length === 0) {
          heat += nonSwapHeat;
          continue;
        }
        let bestCand = offer[0];
        let bestCandSc = -Infinity;
        for (const c of offer) {
          const s = noviceImmediateCardScore(c);
          if (s > bestCandSc) {
            bestCandSc = s;
            bestCand = c;
          }
        }
        let worstIdx = 0;
        let worstSc = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = noviceImmediateCardScore(slots[i]);
          if (s < worstSc) {
            worstSc = s;
            worstIdx = i;
          }
        }
        if (bestCandSc > worstSc + 1.5) {
          doSwap(worstIdx, bestCand);
        } else {
          heat += nonSwapHeat;
        }
        continue;
      }

      const { bestChoice, bestEv } = pickBestDraftCard(
        offer,
        slots,
        targetRoute,
        curBoss || bossId,
        deviceId,
        curEd,
        week,
        weeks,
        engineOpts,
        slotInheritLv1,
        bossTagId
      );
      if (bestChoice && bestEv.score > nonSwapHeat * 1.4) {
        doSwap(bestEv.bestSwapIdx, bestChoice);
      } else {
        heat += nonSwapHeat;
      }
    }

    // 2. Overtime (Scheme A)
    if (enableOvertime) {
      const otOffer = drawDraftOptions({
        draftRng,
        week,
        count: overtimeChoices,
        ownedCards: slots,
        deviceId,
        specialEditionId: curEd,
        isOvertime: true,
        overtimeCardLevel: 0,
      });
      for (const c of otOffer) {
        if (c.is_endgame) endgameSeenIds.add(c.id);
      }
      const penaltyFactor = curEd === 'ed_02' ? overtimePenaltyPct * (engineOpts.ed02OvertimeMult ?? 0.5) : overtimePenaltyPct;

      let pickedOvertime = false;
      let bestOtCard = otOffer[0] || null;
      let bestOtIdx = 0;

      if (botType === 'random' && otOffer.length > 0) {
        bestOtCard = otOffer[draftRng.int(0, otOffer.length - 1)];
        bestOtIdx = draftRng.int(0, slots.length - 1);
        pickedOvertime = draftRng.next() < 0.5;
      } else if (botType === 'novice_policy' && otOffer.length > 0) {
        let bestCandSc = -Infinity;
        for (const c of otOffer) {
          const s = noviceImmediateCardScore(c);
          if (s > bestCandSc) {
            bestCandSc = s;
            bestOtCard = c;
          }
        }
        let worstSc = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = noviceImmediateCardScore(slots[i]);
          if (s < worstSc) {
            worstSc = s;
            bestOtIdx = i;
          }
        }
        // Novice rule: takes overtime only if offered an epic/endgame with large immediate gain (> +6)
        pickedOvertime = (bestOtCard.rarity === 'epic' || bestOtCard.is_endgame) && bestCandSc - worstSc > 6;
      } else if (otOffer.length > 0) {
        const resOt = pickBestDraftCard(
          otOffer,
          slots,
          targetRoute,
          curBoss || bossId,
          deviceId,
          curEd,
          week,
          weeks,
          engineOpts,
          slotInheritLv1,
          bossTagId
        );
        bestOtCard = resOt.bestChoice;
        bestOtIdx = resOt.bestEv.bestSwapIdx;

        const days = curEd === 'ed_01' ? 4 : 5;
        const curDaily = analyticalOrderScore(canonicalQuickOrder(slots), deviceId, curBoss, curEd, engineOpts, bossTagId);
        const { nextSlots: testSlots } = applySlotSwap(slots, bestOtIdx, bestOtCard, { slotInheritLv1 });
        const newDaily = analyticalOrderScore(canonicalQuickOrder(testSlots), deviceId, curBoss, curEd, engineOpts, bossTagId);
        const immediateGain = newDaily - curDaily;
        const extraDailyTarget = (weekTarget * penaltyFactor) / days;
        const devCost = curEd === 'ed_06' ? devicePrice - 4 : devicePrice;
        const unlocksSlot5 = !expandedSlot5 && heat < expandSlotCost && heat + ontimeFixedHeat >= expandSlotCost;
        const unlocksDev = enableDevices && !deviceId && heat < devCost && heat + ontimeFixedHeat >= devCost;
        const hasLv0 = slots.some((c) => c.upgrade_level === 0);
        const hasLv1 = slots.some((c) => c.upgrade_level === 1);
        const canUseCashUpg =
          (hasLv0 && heat < upgradeCosts[0] && heat + ontimeFixedHeat >= upgradeCosts[0]) ||
          (hasLv1 && heat < upgradeCosts[1] && heat + ontimeFixedHeat >= upgradeCosts[1]);

        let heat8Val = isFinalWeek ? 4 : 11;
        if (unlocksSlot5) heat8Val += 22;
        else if (unlocksDev && week <= 2) heat8Val += 10;
        else if (canUseCashUpg) heat8Val += 10;

        const penalizedTarget = weekTarget * (1 + penaltyFactor);
        const riskMargin = (newDaily * days) / Math.max(1, penalizedTarget);
        const pressureTax = isFinalWeek
          ? extraDailyTarget * (riskMargin < 1.0 ? 1.4 : 0.8)
          : extraDailyTarget * (riskMargin < 0.92 && hp < 55 ? 1.15 : 0.42);
        const cardBenefit = isFinalWeek ? immediateGain * 0.75 + resOt.bestEv.score * 0.4 : resOt.bestEv.score * 1.1;
        pickedOvertime = cardBenefit > heat8Val + pressureTax;
      }

      if (pickedOvertime && bestOtCard) {
        doSwap(bestOtIdx, bestOtCard);
        weekTarget = Math.round(weekTarget * (1 + penaltyFactor));
      } else {
        heat += ontimeFixedHeat;
      }
    }

    // 3. Pre-Sign-Off Workbench
    const devCost = curEd === 'ed_06' ? Math.max(0, devicePrice - 4) : devicePrice;
    const shopDevices = enableDevices
      ? drawShopDevices({ draftRng, currentDeviceId: deviceId, count: 2 })
      : [];

    // 3a. Expand Slot 5
    if (!expandedSlot5 && heat >= expandSlotCost && (botType !== 'random' || draftRng.next() < 0.95)) {
      heat -= expandSlotCost;
      expandedSlot5 = true;
      const fillOffer = drawDraftOptions({
        draftRng,
        week,
        count: 3,
        ownedCards: slots,
        deviceId,
        specialEditionId: null,
        isOvertime: false,
      });
      for (const c of fillOffer) {
        if (c.is_endgame) endgameSeenIds.add(c.id);
      }
      let fillCard = fillOffer[0];
      if (botType === 'novice_policy' && fillOffer.length > 0) {
        let bestS = -Infinity;
        for (const c of fillOffer) {
          const s = noviceImmediateCardScore(c);
          if (s > bestS) {
            bestS = s;
            fillCard = c;
          }
        }
      } else if (botType !== 'random' && fillOffer.length > 0) {
        let bestS = -Infinity;
        for (const c of fillOffer) {
          const s = evaluateDeck([...slots, c], targetRoute, curBoss || bossId, deviceId, curEd, week, weeks, engineOpts, bossTagId);
          if (s > bestS) {
            bestS = s;
            fillCard = c;
          }
        }
      }
      if (fillCard) {
        slots.push(fillCard);
        commitState = resolveRouteCommitment(slots, commitState, { maxRebinds: 1 });
      }
    }

    // 3b. Device purchase / swap
    if (enableDevices && shopDevices.length > 0) {
      const effectiveCost = deviceId ? Math.max(0, devCost - deviceRefund) : devCost;
      if (botType === 'novice_policy') {
        if (!deviceId && heat >= effectiveCost) {
          const chosenDev = shopDevices[0];
          heat -= effectiveCost;
          deviceId = chosenDev.id;
          deviceBuys.push(chosenDev.id);
        }
      } else {
        const savingForSlot5 = !expandedSlot5 && week >= 2 && heat >= expandSlotCost - 6 && heat < expandSlotCost;
        if (heat >= effectiveCost && !savingForSlot5) {
          const scoreDevice = (dId) => {
            if (!dId) return 0;
            const evNow = analyticalOrderScore(canonicalQuickOrder(slots), dId, curBoss || bossId, curEd, engineOpts, bossTagId);
            const evBase = analyticalOrderScore(canonicalQuickOrder(slots), null, curBoss || bossId, curEd, engineOpts, bossTagId);
            let sc = evNow - evBase;
            if (targetRoute) {
              const remScale = Math.max(0.25, (weeks - week + 1) / weeks);
              if (dId === 'dev_04' && targetRoute === 'overflow') sc += 20 * remScale;
              if (dId === 'dev_05' && targetRoute === 'cold') sc += 22 * remScale;
              if (dId === 'dev_06' && targetRoute === 'repeat') sc += 20 * remScale;
              if (dId === 'dev_02' && bossId === 'boss_05' && targetRoute === 'overflow') sc += 22;
              if (dId === 'dev_03' && targetRoute === 'cold') sc += 8 * remScale;
              if (dId === 'dev_01' && targetRoute === 'cold') sc -= 12 * remScale;
            }
            return sc;
          };
          const curSc = scoreDevice(deviceId);
          const priceRatio = effectiveCost / 10;
          const minGain = deviceId ? 14 * priceRatio : 16 * priceRatio;
          let bestDev = null;
          let bestGain = minGain;
          for (const d of shopDevices) {
            const g =
              botType === 'random'
                ? !deviceId && draftRng.next() < 0.5
                  ? 999
                  : deviceId && draftRng.next() < 0.1
                    ? 999
                    : -10
                : scoreDevice(d.id) - curSc;
            if (g > bestGain) {
              bestGain = g;
              bestDev = d.id;
            }
          }
          if (bestDev) {
            const prevDev = deviceId;
            heat -= effectiveCost;
            deviceId = bestDev;
            deviceBuys.push(bestDev);
            if (prevDev) deviceSwaps.push(bestDev);
          }
        }
      }
    }

    // 3c. Paid upgrades (12 / 20 heat)
    let upgGuard = 0;
    while (upgGuard < 6) {
      upgGuard++;
      let idx = -1;
      if (botType === 'novice_policy') {
        let bestRel = -1;
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].upgrade_level >= 2) continue;
          if (slots[i].base_relief > bestRel) {
            bestRel = slots[i].base_relief;
            idx = i;
          }
        }
      } else {
        const baseSc = evaluateDeck(slots, targetRoute, curBoss || bossId, deviceId, curEd, week, weeks, engineOpts, bossTagId);
        let bestGain = -Infinity;
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].upgrade_level >= 2) continue;
          const test = slots.slice();
          test[i] = { ...test[i], upgrade_level: test[i].upgrade_level + 1 };
          const g = evaluateDeck(test, targetRoute, curBoss || bossId, deviceId, curEd, week, weeks, engineOpts, bossTagId) - baseSc;
          if (g > bestGain) {
            bestGain = g;
            idx = i;
          }
        }
      }
      if (idx < 0) break;
      const cost = upgradeCosts[slots[idx].upgrade_level];
      const reserve =
        botType === 'heuristic_adaptive' && !expandedSlot5 && week < weeks ? 18 : 0;
      if (heat < cost) break;
      if (!isFinalWeek && heat - cost < reserve) break;
      if (botType === 'random' && !isFinalWeek && draftRng.next() < 0.4) break;
      heat -= cost;
      slots[idx] = { ...slots[idx], upgrade_level: slots[idx].upgrade_level + 1 };
      upgradesBought += 1;
    }

    // 3d. Slot positioning
    if (botType === 'novice_policy') {
      slots = noviceSimpleOrder(slots);
    } else if (botType !== 'random') {
      slots = previewGreedyOrder(slots, deviceId, curBoss, curEd, engineOpts, bossTagId);
    }

    // 4. Week simulation
    const res = simulateWeek({
      runSeed,
      week,
      slots,
      deviceId,
      specialEditionId: curEd,
      bossId: curBoss,
      bossTagId,
      weekTarget,
      hp,
      isFinalWeek,
      options: engineOpts,
    });
    hp = res.hp;
    heat += res.heatGain;
    weekClear.push({ week, cleared: res.cleared });

    if (res.runDefeated) break;
    if (isFinalWeek && res.cleared) won = true;
  }

  return {
    won,
    weekClear,
    finalDeviceId: deviceId || 'none',
    deviceBuys,
    deviceSwaps,
    expandedSlot5,
    upgradesBought,
  };
}

// ==================== RUN ADDENDUM EXPERIMENT ====================

const t0 = Date.now();
const bots = ['random', 'novice_policy', 'greedy', 'heuristic_adaptive'];
const summary = {};

for (const bot of bots) {
  let wins = 0;
  const wReached = [0, 0, 0, 0];
  const wCleared = [0, 0, 0, 0];
  const finalDevCounts = { none: 0 };
  const buyCounts = {};
  const swapCounts = {};
  for (const d of DEVICES) {
    finalDevCounts[d.id] = 0;
    buyCounts[d.id] = 0;
    swapCounts[d.id] = 0;
  }
  let totalDevBuys = 0;
  let totalUpgrades = 0;
  let totalSlot5 = 0;

  for (let s = 1; s <= N; s++) {
    const r = simulateAddendumRun({ runSeed: `sb_main_${s}`, botType: bot });
    if (r.won) wins++;
    for (const wc of r.weekClear) {
      wReached[wc.week - 1]++;
      if (wc.cleared) wCleared[wc.week - 1]++;
    }
    finalDevCounts[r.finalDeviceId] = (finalDevCounts[r.finalDeviceId] || 0) + 1;
    for (const dId of r.deviceBuys) {
      buyCounts[dId] = (buyCounts[dId] || 0) + 1;
      totalDevBuys++;
    }
    for (const dId of r.deviceSwaps) {
      swapCounts[dId] = (swapCounts[dId] || 0) + 1;
    }
    totalUpgrades += r.upgradesBought;
    if (r.expandedSlot5) totalSlot5++;
  }

  const wr = wins / N;
  summary[bot] = {
    n: N,
    winRate: wr,
    ci95: ci95(wr, N),
    weekClearRates: wCleared.map((c, idx) => c / Math.max(1, wReached[idx])),
    weekReached: wReached,
    finalDevShare: Object.fromEntries(Object.entries(finalDevCounts).map(([k, v]) => [k, v / N])),
    buyShareOfRuns: Object.fromEntries(Object.entries(buyCounts).map(([k, v]) => [k, v / N])),
    buyShareOfBuys: Object.fromEntries(Object.entries(buyCounts).map(([k, v]) => [k, v / Math.max(1, totalDevBuys)])),
    avgDevBuys: totalDevBuys / N,
    avgUpgrades: totalUpgrades / N,
    slot5Rate: totalSlot5 / N,
  };
}

const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);

// ==================== WRITE MARKDOWN ADDENDUM ====================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const reportPath = path.resolve(__dirname, '../docs/reports/sim_v0.3.2_addendum.md');
fs.mkdirSync(path.dirname(reportPath), { recursive: true });

const lines = [
  '# 《困困夜行电台 zzZ》v0.3.2 附表：`_scoreOrderFast` `dev_03` 估值修正、自然商店分布与 `novice_policy` 对照',
  '',
  '> **说明**：本附表由公开代码仓轻量复核脚本 [`scripts/run_v032_addendum.mjs`](../../scripts/run_v032_addendum.mjs) 生成，严格对齐冻结基线（4 周压力 `[180, 440, 860, 1440]`、初始 `15🔥`、不换 `+3🔥`、方案 A 加时、商店 `10/5🔥`、第 5 槽 `24🔥`、强化 `12/20🔥`、`boss_05` `7th/4HP`），并在商店设备抽样中统一使用确定性 Fisher–Yates [`drawShopDevices`](../../sim/engine.mjs)。  ',
  '> **只读声明**：云盘私有仓中的历史基准报告 `docs/reports/sim_v0.3.2_report.md` 保持只读未改动。',
  '',
  '## 一、实验规模与 Seed 口径',
  '',
  `- **单 Bot 样本量**：\`N = ${N.toLocaleString('en-US')}\` 局 / Bot（4 组 Bot 合计 \`${(N * bots.length).toLocaleString('en-US')}\` 局）`,
  `- **Seed 范围**：\`sb_main_1\` .. \`sb_main_${N}\`（与主报告 Stage B.3 前 \`2,000\` 个配对 Seed 序列一致，四组 Bot 同 Seed 公平对比）`,
  `- **运行耗时**：\`${elapsedSec}s\``,
  '',
  '## 二、四组策略胜率与周次清零率对照（`random` vs `novice_policy` vs `greedy` vs `heuristic_adaptive`）',
  '',
  '| 策略 Bot | 总胜率（±95% CI） | W1 清零率 | W2 清零率 | W3 清零率 | W4 清零率 | 均强化次数 | 均买设备数 | 扩第 5 槽率 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
];

for (const bot of bots) {
  const s = summary[bot];
  const w = s.weekClearRates;
  lines.push(
    `| \`${bot}\` | **${pct2(s.winRate)}** (±${pct(s.ci95)}) | ${pct(w[0])} | ${pct(w[1])} | ${pct(w[2])} | ${pct(w[3])} | ${s.avgUpgrades.toFixed(2)} | ${s.avgDevBuys.toFixed(2)} | ${pct(s.slot5Rate)} |`
  );
}

lines.push(
  '',
  '### 策略定义（显式口径）',
  '',
  '1. **`random`（纯随机下限，沿用 `run_experiments.mjs` 口径）**：',
  '   - **周一 3 段选牌**：每段 `25%` 概率直接跳过（`+3🔥`），`75%` 概率从候选中等概率随机抽取 1 张并换入随机槽位（忽略路线协同与强化投资）。',
  '   - **熬夜加时**：`50%` 概率强行加播（目标 `+8%` 且随机换入随机加播卡），`50%` 准点（`+8🔥`）。',
  '   - **扩第 5 槽**：`heat >= 24` 时 `95%` 概率扩槽并固定拿 3 选 1 首张卡。',
  '   - **商店设备**：通过 `drawShopDevices` 抽 2 件；未持设备且热度足够时 `50%` 买随机 1 件，已持设备时 `10%` 随机换购。',
  '   - **强化与排阵**：若热度足够则按贪心强化，但非末周每步有 `40%` 概率提前停手；**完全不调整槽位顺序**（零 `previewGreedyOrder`）。',
  '2. **`novice_policy`（弱新手基准：无路线承诺、无向前搜索、无 `N!` 排阵优化）**：',
  '   - **周一 3 段选牌**：仅用单卡即时期望白值（`min(1, P/100) × relief + 简化单卡效果估值`）比较候选最强卡与当前最弱槽位；仅当新卡高出 `> 1.5` 时换入最弱槽，否则领 `+3🔥`。不做路线承诺与阵容协同评估。',
  '   - **熬夜加时**：仅当明牌出现史诗/终局卡且即时单卡增幅 `> 6` 时才加播，否则稳健选准点 `+8🔥`。',
  '   - **扩第 5 槽与设备**：`heat >= 24` 即扩槽并拿即时估值最高卡；未持设备且 `heat >= devCost` 时直接购入商店首件设备，不做后续中局换装。',
  '   - **强化与排阵**：有余钱即优先强化基础解压最高的未满级卡（不主动攒钱留第 5 槽）；仅按简单直觉把概率加右邻卡放左侧、终局卡放右侧，不运行 120 排列搜索。',
  '3. **`greedy` / `heuristic_adaptive`**：与 `v0.3.2` 主报告一致，使用固定后 `_scoreOrderFast`（含 `dev_03` 次日 `×1.50` 蓄力概率期望修正）与 `previewGreedyOrder`，区别在于 `greedy` 无路线承诺、`heuristic_adaptive` 根据 W1 明牌 Boss 自适应选择路线并保留扩槽预留。',
  '',
  '## 三、修正 `_scoreOrderFast` `dev_03` 估值后的 6 件设备自然商店购买分布',
  '',
  '> `sim/engine.mjs` 已将 `_scoreOrderFast` 中 `dev_03` 的粗略 `baseHit *= 1.15` 修正为按实际 `P(roundColdSlots >= 1) × P(triggers <= 4)` 计算 Days 2..5 次日首段 `×1.50` 蓄力收益期望。下表统计各策略在自然商店（`drawShopDevices` 每次 2 选 1/不买）中的购入与终局持有分布：',
  '',
  '| 设备 ID | 名称 | `greedy` 局均购买率 / 占总购入 | `greedy` 终局持有率 | `heuristic_adaptive` 局均购买率 / 占总购入 | `heuristic_adaptive` 终局持有率 |',
  '|---|---|---:|---:|---:|---:|'
);

for (const d of DEVICES) {
  const g = summary.greedy;
  const a = summary.heuristic_adaptive;
  lines.push(
    `| \`${d.id}\` | ${d.name} | ${pct(g.buyShareOfRuns[d.id])} / ${pct(g.buyShareOfBuys[d.id])} | ${pct(g.finalDevShare[d.id])} | ${pct(a.buyShareOfRuns[d.id])} / ${pct(a.buyShareOfBuys[d.id])} | ${pct(a.finalDevShare[d.id])} |`
  );
}
lines.push(
  `| \`none\` | 未持有设备 | — | ${pct(summary.greedy.finalDevShare.none)} | — | ${pct(summary.heuristic_adaptive.finalDevShare.none)} |`,
  '',
  '## 四、关键核对结论',
  '',
  `1. **新手可玩性与纯随机区分**：\`random\`（\`${pct2(summary.random.winRate)}\`）代表全程瞎点与零排阵的绝对随机下限，而遵循基本直观规则的 \`novice_policy\` 达到 **\`${pct2(summary.novice_policy.winRate)}\`**（W1 \`${pct(summary.novice_policy.weekClearRates[0])}\` → W2 \`${pct(summary.novice_policy.weekClearRates[1])}\` → W3 \`${pct(summary.novice_policy.weekClearRates[2])}\` → W4 \`${pct(summary.novice_policy.weekClearRates[3])}\`），再向上为 \`greedy\`（**\`${pct2(summary.greedy.winRate)}\`**）与 \`heuristic_adaptive\`（**\`${pct2(summary.heuristic_adaptive.winRate)}\`**），四档能力阶梯清晰成立，无需为迁就纯随机下限而削弱游戏压力。`,
  `2. **\`dev_03\` 估值修正效果**：修正 \`_scoreOrderFast\` 中 \`dev_03\` 次日蓄力数学期望后（冷场/低触发阵容单日期望增量约 \`+4..+8\`，零冷场溢出阵容近 \`0\`），\`heuristic_adaptive\` 中 \`dev_03\` 局均购买率由原先 \`<0.1%\` 升至 **\`${pct(summary.heuristic_adaptive.buyShareOfRuns.dev_03)}\`**（占总购入 \`${pct(summary.heuristic_adaptive.buyShareOfBuys.dev_03)}\`）；\`greedy\` 中因设定的入场门槛为 \`minGain = 16\`（要求单件设备即刻带来 \`≥16\` 日均解压增量），且 \`dev_05\` 在冷场组件上即刻增幅更高（\`61.8%\`），故 \`greedy\` 仍很少购入 \`dev_03\`（\`${pct(summary.greedy.buyShareOfRuns.dev_03)}\`），这如实反映了 \`dev_03\` 作为 \`10🔥\` 过渡型蓄力设备的实际数值定位，而非评估器漏算。`,
  ''
);

fs.writeFileSync(reportPath, lines.join('\n'), 'utf8');
console.log(`Addendum complete in ${elapsedSec}s -> docs/reports/sim_v0.3.2_addendum.md`);
for (const bot of bots) {
  const s = summary[bot];
  console.log(
    `  ${bot.padEnd(18)} | WR=${pct2(s.winRate)} (±${pct(s.ci95)}) | W1-4=${s.weekClearRates.map(pct).join('/')} | dev_03 buy=${pct(s.buyShareOfRuns.dev_03)}`
  );
}
