import {
  ALL_BATTLE_CARD_IDS,
  ALL_DEVICE_IDS,
  BATTLE_CARD_BY_ID,
  BOSSES,
  CARRY_COMBO_CAP,
  CARRY_DMG_CAP,
  MOOD_ORDER,
  SHIELD_CAP,
  UPGRADE_DELTA,
  extractVerbatimSnippet,
  getFloorBossConfig,
} from './battleData.ts';
import type {
  Archetype,
  BattleCardId,
  BattleDanmaku,
  BattleEvent,
  BattleSimulationResult,
  BossId,
  DamageType,
  DeviceId,
  FlashbackEvent,
  FlashbackTriggerKind,
  Formation,
  RoomMood,
  SlotTrace,
} from './battleTypes.ts';

const VALID_CARD_SET = new Set<string>(ALL_BATTLE_CARD_IDS);
const VALID_DEVICE_SET = new Set<string>(ALL_DEVICE_IDS);
const MOOD_IDX: Record<RoomMood, number> = { quiet: 0, warm: 1, hyped: 2 };
const BASE_PASSIVE_REFLECT_CAP = 90;
const RESONANCE_PASSIVE_REFLECT_CAP = 135;

export function advanceMood(mood: RoomMood, steps = 1): RoomMood {
  const idx = MOOD_IDX[mood];
  return MOOD_ORDER[Math.max(0, Math.min(2, idx + steps))];
}

export function round2(x: number): number {
  return Number(x.toFixed(2));
}

export function getDanmakuForRound(
  cardId: BattleCardId,
  round: 1 | 2
): [BattleDanmaku, BattleDanmaku] {
  const dm = BATTLE_CARD_BY_ID[cardId].danmaku;
  return round === 1 ? [dm[0], dm[1]] : [dm[2], dm[0]];
}

export function assertValidFormation(raw: readonly BattleCardId[]): Formation {
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`Formation must have 6 cards, got ${Array.isArray(raw) ? raw.length : String(raw)}`);
  }
  const seen = new Set<string>();
  for (const cid of raw) {
    if (!VALID_CARD_SET.has(cid) || seen.has(cid)) {
      throw new Error(`Invalid or duplicate card ID in formation: ${JSON.stringify(raw)}`);
    }
    seen.add(cid);
  }
  return [raw[0], raw[1], raw[2], raw[3], raw[4], raw[5]];
}

export function assertValidDevices(raw: readonly DeviceId[]): DeviceId[] {
  if (!Array.isArray(raw) || raw.length > 2) {
    throw new Error(`Invalid devices count: ${JSON.stringify(raw)}`);
  }
  const seen = new Set<string>();
  for (const did of raw) {
    if (!VALID_DEVICE_SET.has(did) || seen.has(did)) {
      throw new Error(`Invalid or duplicate device ID: ${JSON.stringify(raw)}`);
    }
    seen.add(did);
  }
  return [...raw];
}

export interface SimulateBattleOptions {
  formation: readonly BattleCardId[];
  bossId: BossId;
  floor?: number;
  devices?: readonly DeviceId[];
  upgrades?: Readonly<Record<string, number>>;
  noEarlyStop?: boolean;
  overrideBossHp?: number | null;
  overrideArmorThreshold?: number | null;
}

/**
 * Pure declarative 186-card deterministic combat engine (zero switch(cid) branching).
 * - effFloor <= 3: 100% bit-identical to Frozen v4.2 Rev 2
 * - effFloor >= 4: Calibrated tower Boss HP / 65% armor / boss_1 slot-2 cold gust / upgrade resonance
 */
export function simulateBattle(opts: SimulateBattleOptions): BattleSimulationResult {
  const formation = assertValidFormation(opts.formation);
  const devices = assertValidDevices(opts.devices ?? []);
  const bossId = opts.bossId;
  const boss = BOSSES[bossId];
  if (!boss) {
    throw new Error(`Unknown bossId: ${String(bossId)}`);
  }
  const effFloor =
    typeof opts.floor === 'number' && Number.isFinite(opts.floor) && opts.floor >= 1
      ? Math.floor(opts.floor)
      : bossId === 'boss_1'
        ? 1
        : bossId === 'boss_2'
          ? 2
          : 3;

  const floorCfg = getFloorBossConfig(effFloor, bossId);
  const maxHp = opts.overrideBossHp !== undefined && opts.overrideBossHp !== null
    ? opts.overrideBossHp
    : floorCfg.maxHp;
  const armorThreshold = opts.overrideArmorThreshold !== undefined
    ? opts.overrideArmorThreshold
    : floorCfg.armorThreshold;
  const slot2ColdGust = effFloor >= 4 && bossId === 'boss_1';
  const resonanceActive = effFloor >= 4;

  const upgrades: Record<string, number> = { ...(opts.upgrades ?? {}) };
  const noEarlyStop = Boolean(opts.noEarlyStop);

  const devSet = new Set<DeviceId>(devices);
  const hasDev01 = devSet.has('dev_01');
  const hasDev02 = devSet.has('dev_02');
  const hasDev03 = devSet.has('dev_03');
  const hasDev04 = devSet.has('dev_04');
  const hasDev05 = devSet.has('dev_05');
  const hasDev06 = devSet.has('dev_06');

  const archCounts: Record<Archetype, number> = {
    barrage: 0,
    echo: 0,
    amp: 0,
    guard: 0,
  };
  for (const cid of formation) {
    archCounts[BATTLE_CARD_BY_ID[cid].archetype] += 1;
  }
  const sortedArchCounts = Object.values(archCounts).sort((a, b) => b - a);
  const distinctArchs = sortedArchCounts.filter((n) => n > 0).length;
  const maxSameArch = sortedArchCounts[0] || 0;
  const secondSameArch = sortedArchCounts[1] || 0;
  const dev06MixBonus = hasDev06 && distinctArchs === 2 && secondSameArch >= 2 ? 4 : 0;
  const dev06MonoSlot6 = hasDev06 && maxSameArch >= 4;
  const comboCap = hasDev03 ? 3.5 : 3.0;

  // Whole-formation passive shield reflect (slot order)
  const reflectSources = formation
    .map((cid) => {
      const baseRef = BATTLE_CARD_BY_ID[cid]?.mechanics?.guardEffect?.passiveReflectOnBossBlock || 0;
      if (baseRef <= 0) return 0;
      const u = resonanceActive ? upgrades[cid] || 0 : 0;
      return baseRef + u * 12;
    })
    .filter((v) => v > 0);
  const totalCardUpgrades = Object.values(upgrades).reduce((a, b) => a + b, 0);
  const reflectCap =
    resonanceActive && totalCardUpgrades > 0
      ? RESONANCE_PASSIVE_REFLECT_CAP
      : BASE_PASSIVE_REFLECT_CAP;

  let bossHp = maxHp;
  let mood: RoomMood = 'quiet';
  let combo = 1.0;
  let shieldStacks = hasDev04 ? 1 : 0;
  let carryDmg = 0;
  let carryCombo = 0;
  let barrageHits = 0;
  let barrageBonus = 0;
  let echoCount = 0;
  const battleGrowth: Record<string, number> = {};
  let echoBoostPending: { mult: number; growthDelta: number } | null = null;
  let nextSlotPenalty = false;

  let totalDmg = 0;
  let round1Dmg = 0;
  let round2Dmg = 0;
  let killRound: 1 | 2 | null = null;
  let killSlot: 1 | 2 | 3 | 4 | 5 | 6 | null = null;
  let killStep = 99;
  let maxSingleHit = 0;
  let maxEchoDepthObserved = 0;
  let armorMitigatedTotal = 0;
  let armorShatteredEmitted = armorThreshold === null || bossHp <= armorThreshold;

  const dmgByType: Record<DamageType, number> = {
    normal_main: 0,
    amp_highlight: 0,
    barrage_hit: 0,
    echo_hit: 0,
    echo_finisher: 0,
    guard_pierce: 0,
    guard_burst: 0,
    guard_reflect: 0,
  };

  const events: BattleEvent[] = [];
  const flashbackEvents: FlashbackEvent[] = [];
  const trace: SlotTrace[] = [];

  const isAlive = (): boolean => noEarlyStop || bossHp > 0;

  const maybeEmitArmorShatter = (round: 1 | 2, slot: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (!armorShatteredEmitted && armorThreshold !== null && bossHp <= armorThreshold) {
      armorShatteredEmitted = true;
      events.push({
        type: 'armor_shatter',
        round,
        slot,
        bossHpAfter: bossHp,
      });
    }
  };

  const applyDamage = (
    rawDmg: number,
    damageType: DamageType,
    round: 1 | 2,
    slotNum: 1 | 2 | 3 | 4 | 5 | 6
  ): number => {
    if (rawDmg <= 0 || !isAlive()) return 0;
    const armorActive = armorThreshold !== null && bossHp > armorThreshold;
    const finalDmg =
      armorActive && damageType === 'normal_main'
        ? Math.round(rawDmg * 0.7)
        : rawDmg;
    if (armorActive && damageType === 'normal_main') {
      armorMitigatedTotal += Math.max(0, rawDmg - finalDmg);
    }
    const dealt = Math.min(Math.max(0, bossHp), finalDmg);
    bossHp = Math.max(0, bossHp - dealt);
    totalDmg += finalDmg;
    if (round === 1) round1Dmg += finalDmg;
    else round2Dmg += finalDmg;
    dmgByType[damageType] += finalDmg;
    if (finalDmg > maxSingleHit) maxSingleHit = finalDmg;
    if (bossHp <= 0 && killRound === null) {
      killRound = round;
      killSlot = slotNum;
      killStep = (round - 1) * 6 + slotNum;
    }
    return finalDmg;
  };

  const effBaseForSlot = (slotIdx: number): number => {
    const cid = formation[slotIdx];
    const card = BATTLE_CARD_BY_ID[cid];
    const upg = (upgrades[cid] || 0) * UPGRADE_DELTA;
    const growth = battleGrowth[cid] || 0;
    const d05 = hasDev05 && (slotIdx === 0 || slotIdx === 5) ? 6 : 0;
    return card.baseDmg + upg + growth + d05 + dev06MixBonus;
  };

  const emitBarrageBatch = (
    count: number,
    round: 1 | 2,
    slotNum: 1 | 2 | 3 | 4 | 5 | 6,
    cardId: BattleCardId,
    slot6Mult: number,
    resUpg = 0,
    fromDevice02 = false
  ): number => {
    if (count <= 0 || !isAlive()) return 0;
    const oldHits = barrageHits;
    const perHitRaw = Math.round(
      (13 + barrageBonus + (hasDev01 ? 5 : 0) + resUpg * 8) * slot6Mult
    );
    let batchDmg = 0;
    let actualHits = 0;
    for (let i = 0; i < count; i += 1) {
      if (!isAlive()) break;
      batchDmg += applyDamage(perHitRaw, 'barrage_hit', round, slotNum);
      barrageHits += 1;
      actualHits += 1;
    }
    if (hasDev01 && actualHits > 0 && isAlive()) {
      const thresholds = Math.floor(barrageHits / 4) - Math.floor(oldHits / 4);
      if (thresholds > 0) {
        mood = advanceMood(mood, thresholds);
      }
    }
    if (actualHits > 0) {
      events.push({
        type: 'barrage_hit',
        round,
        slot: slotNum,
        cardId,
        hitsCount: actualHits,
        totalDmg: batchDmg,
        barrageHitsTotal: barrageHits,
        bossHpAfter: bossHp,
        moodAfter: mood,
        fromDevice02,
      });
      maybeEmitArmorShatter(round, slotNum);
    }
    return batchDmg;
  };

  const blockBossDisruption = (
    round: 1 | 2,
    slotNum: 2 | 3 | 4
  ): { blocked: boolean; reflectDmg: number } => {
    if (shieldStacks < 1 || !isAlive()) {
      return { blocked: false, reflectDmg: 0 };
    }
    shieldStacks -= 1;
    let reflectDmg = 0;
    let cardReflectUsed = 0;
    for (const rAmt of reflectSources) {
      if (!isAlive()) break;
      const allow = Math.min(rAmt, reflectCap - cardReflectUsed);
      if (allow <= 0) break;
      reflectDmg += applyDamage(allow, 'guard_reflect', round, slotNum);
      cardReflectUsed += allow;
    }
    if (hasDev04 && isAlive()) {
      reflectDmg += applyDamage(15, 'guard_reflect', round, slotNum);
    }
    if (isAlive()) {
      combo = Math.min(comboCap, round2(combo + 0.5));
    }
    events.push({
      type: 'boss_shield_block',
      round,
      slot: slotNum,
      bossId,
      reflectDmg,
      comboAfter: combo,
      shieldsAfter: shieldStacks,
      bossHpAfter: bossHp,
    });
    maybeEmitArmorShatter(round, slotNum);
    return { blocked: true, reflectDmg };
  };

  for (let roundIdx = 1; roundIdx <= 2; roundIdx += 1) {
    const round = roundIdx as 1 | 2;
    if (!isAlive()) break;
    events.push({
      type: 'round_start',
      round,
      bossHp,
      mood,
      combo,
      shields: shieldStacks,
      carryDmg,
    });

    for (let slotIndex = 0; slotIndex < 6; slotIndex += 1) {
      if (!isAlive()) break;
      const slotNum = (slotIndex + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      const cid = formation[slotIndex];
      const card = BATTLE_CARD_BY_ID[cid];
      const mech = card.mechanics || {};
      const hpBeforeSlot = bossHp;
      const armorBrokenBeforeSlot = armorThreshold !== null && hpBeforeSlot <= armorThreshold;

      const moodBefore = mood;
      const comboBefore = combo;
      const carryDmgBefore = carryDmg;
      const carryComboBefore = carryCombo;
      const echoBoostNow = echoBoostPending;
      echoBoostPending = null;
      const penaltyNow = nextSlotPenalty;
      nextSlotPenalty = false;

      let effBase = effBaseForSlot(slotIndex);
      if (penaltyNow) {
        effBase = Math.round(effBase * 0.75);
      }
      const effCombo = Math.min(comboCap, round2(comboBefore + carryComboBefore));
      const slot6Mult = dev06MonoSlot6 && slotIndex === 5 ? 1.25 : 1.0;
      const boss1Suppressed =
        bossId === 'boss_1' && slotIndex === 0 && moodBefore === 'quiet' && !card.isIcebreak;

      events.push({
        type: 'slot_start',
        round,
        slot: slotNum,
        cardId: cid,
        moodBefore,
        effCombo,
        carryDmgBefore,
        penaltyApplied: penaltyNow,
      });

      if (boss1Suppressed && slotNum === 1) {
        events.push({
          type: 'boss1_suppress',
          round,
          slot: 1,
          cardId: cid,
        });
      }

      // Main attack (Step 3 + 4)
      const onMain = mech.onMain || {};
      const quietBonus = onMain.quietBonusDmg && moodBefore === 'quiet' ? onMain.quietBonusDmg : 0;
      const slotBonus =
        onMain.slotBonusDmg && onMain.slotBonusDmg.slots.includes(slotIndex)
          ? onMain.slotBonusDmg.bonus
          : 0;
      const hl = onMain.highlightMult;
      const isHighlight = Boolean(
        hl && MOOD_IDX[moodBefore] >= MOOD_IDX[hl.minMood] && effCombo >= hl.minCombo
      );
      const mainRaw = Math.round(
        (effBase + quietBonus + slotBonus + carryDmgBefore) *
          effCombo *
          (isHighlight && hl ? hl.mult : 1) *
          (boss1Suppressed ? 0.7 : 1) *
          slot6Mult
      );
      const mainType: 'normal_main' | 'amp_highlight' =
        isHighlight && hl?.pierceArmor ? 'amp_highlight' : 'normal_main';
      const mainDealt = applyDamage(mainRaw, mainType, round, slotNum);

      events.push({
        type: 'main_attack',
        round,
        slot: slotNum,
        cardId: cid,
        dmg: mainDealt,
        damageType: mainType,
        highlight: isHighlight,
        suppressed: boss1Suppressed,
        bossHpAfter: bossHp,
      });
      maybeEmitArmorShatter(round, slotNum);

      const roundDm = getDanmakuForRound(cid, round);
      events.push({
        type: 'danmaku_burst',
        round,
        slot: slotNum,
        cardId: cid,
        danmaku: roundDm,
      });

      let extraDmg = 0;
      const notes: string[] = [];
      if (penaltyNow) notes.push('催稿-25%');
      if (boss1Suppressed) notes.push('首槽冷压×0.7');
      if (isHighlight) notes.push('高光×2穿甲');

      if (isAlive()) {
        const se = mech.stateEffect || {};
        const prevMood: RoomMood = mood;
        const prevCombo: number = combo;
        const prevCarry: number = carryDmg;
        const prevCarryCombo: number = carryCombo;
        const prevShield: number = shieldStacks;

        if (!boss1Suppressed) {
          if (se.ifQuietWarmCombo) {
            if (moodBefore === 'quiet') {
              mood = 'warm';
              combo = Math.min(comboCap, round2(combo + se.ifQuietWarmCombo));
            } else if (se.ifNotQuietHypedCarryDmg) {
              mood = 'hyped';
              carryDmg = Math.min(CARRY_DMG_CAP, carryDmg + se.ifNotQuietHypedCarryDmg);
            }
          }
          if (se.ifSlotGteHypedCombo && slotIndex >= se.ifSlotGteHypedCombo.minSlotIdx) {
            mood = 'hyped';
            combo = Math.min(comboCap, round2(combo + se.ifSlotGteHypedCombo.comboDelta));
          }
          if (se.advanceMoodSteps) {
            mood = advanceMood(mood, se.advanceMoodSteps);
          }
          if (se.carryDmgDelta) {
            carryDmg = Math.min(CARRY_DMG_CAP, carryDmg + se.carryDmgDelta);
          }
          if (se.carryComboDelta) {
            carryCombo = Math.min(CARRY_COMBO_CAP, round2(carryCombo + se.carryComboDelta));
          }
        }
        if (se.shieldGain) {
          shieldStacks = Math.min(SHIELD_CAP, shieldStacks + se.shieldGain);
        }

        const ge = mech.guardEffect || {};
        const slotUpg = resonanceActive ? upgrades[cid] || 0 : 0;

        if (ge.shieldConvertToCarry && !boss1Suppressed && shieldStacks > 0 && isAlive()) {
          carryDmg = Math.min(
            CARRY_DMG_CAP,
            carryDmg + shieldStacks * ge.shieldConvertToCarry.carryDmgPerShield
          );
        }

        if (
          mood !== prevMood ||
          combo !== prevCombo ||
          carryDmg !== prevCarry ||
          carryCombo !== prevCarryCombo
        ) {
          events.push({
            type: 'mood_shift',
            round,
            slot: slotNum,
            mood,
            combo,
            carryDmg,
            carryCombo,
          });
        }
        if (shieldStacks !== prevShield) {
          events.push({
            type: 'shield_change',
            round,
            slot: slotNum,
            shieldsAfter: shieldStacks,
          });
        }

        if (ge.piercePerShield && shieldStacks > 0 && isAlive()) {
          const pierceDmg = applyDamage(
            Math.round(shieldStacks * (ge.piercePerShield + slotUpg * 9) * slot6Mult),
            'guard_pierce',
            round,
            slotNum
          );
          extraDmg += pierceDmg;
          events.push({
            type: 'guard_pierce',
            round,
            slot: slotNum,
            dmg: pierceDmg,
            bossHpAfter: bossHp,
          });
          maybeEmitArmorShatter(round, slotNum);
        }

        if (ge.burstConsume && shieldStacks > 0 && isAlive()) {
          const actual = Math.min(ge.burstConsume.maxStacks, shieldStacks);
          shieldStacks -= actual;
          const burstDmg = applyDamage(
            Math.round(actual * (ge.burstConsume.dmgPerStack + slotUpg * 16) * slot6Mult),
            'guard_burst',
            round,
            slotNum
          );
          extraDmg += burstDmg;
          let deviceDmg = 0;
          if (hasDev04 && isAlive()) {
            for (let s = 0; s < actual && isAlive(); s += 1) {
              deviceDmg += applyDamage(15, 'guard_reflect', round, slotNum);
            }
            extraDmg += deviceDmg;
          }
          if (
            actual >= (ge.burstConsume.hypedMinStacks ?? 2) &&
            !boss1Suppressed &&
            isAlive()
          ) {
            mood = 'hyped';
          }
          events.push({
            type: 'guard_burst',
            round,
            slot: slotNum,
            consumedStacks: actual,
            burstDmg,
            deviceDmg,
            bossHpAfter: bossHp,
            moodAfter: mood,
            shieldsAfter: shieldStacks,
          });
          maybeEmitArmorShatter(round, slotNum);
        }

        const be = mech.barrageEffect || {};
        let totalShots = 0;
        if (be.finisherShots) {
          totalShots +=
            be.finisherShots.base +
            Math.min(
              be.finisherShots.capExtra + slotUpg,
              Math.floor(barrageHits / be.finisherShots.divByHits)
            );
        } else if (be.shots) {
          totalShots += be.shots + (slotUpg >= 2 ? 1 : 0);
          if (be.backHalfBonusShots && slotIndex >= be.backHalfBonusShots.minSlotIdx) {
            totalShots += be.backHalfBonusShots.bonus;
          }
          if (be.slotBonusShots && be.slotBonusShots.slots.includes(slotIndex)) {
            totalShots += be.slotBonusShots.bonus;
          }
          if (
            be.bonusShotsIfMood &&
            MOOD_IDX[moodBefore] >= MOOD_IDX[be.bonusShotsIfMood.minMood]
          ) {
            totalShots += be.bonusShotsIfMood.bonus;
          }
        }
        if (ge.shieldTriggerBarrage && shieldStacks >= ge.shieldTriggerBarrage.minShields) {
          totalShots += ge.shieldTriggerBarrage.bonusShots;
        }
        if (totalShots > 0 && isAlive()) {
          extraDmg += emitBarrageBatch(
            totalShots,
            round,
            slotNum,
            cid,
            slot6Mult,
            slotUpg,
            false
          );
          notes.push(`弹幕×${totalShots}`);
        }
        if (be.barrageBonusAfter && isAlive()) {
          barrageBonus += be.barrageBonusAfter + slotUpg * 4;
        }
      }

      // Echo (strict depth = 1, emits 0 danmaku)
      const ee = mech.echoEffect || {};
      if (isAlive() && ee.target) {
        let targetIdx: number | null = null;
        if (ee.target === 'prev' && slotIndex >= 1) targetIdx = slotIndex - 1;
        else if (ee.target === 'slot1' && slotIndex >= 1) targetIdx = 0;
        else if (ee.target === 'slot2' && slotIndex !== 1) targetIdx = 1;
        else if (ee.target === 'prevIfBackHalf' && slotIndex >= 3) targetIdx = slotIndex - 1;
        else if (ee.target === 'highestBase') {
          let bestVal = -1;
          for (let k = 0; k < 6; k += 1) {
            if (k !== slotIndex && effBaseForSlot(k) > bestVal) {
              bestVal = effBaseForSlot(k);
              targetIdx = k;
            }
          }
        }
        if (targetIdx !== null) {
          maxEchoDepthObserved = Math.max(maxEchoDepthObserved, 1);
          const targetId = formation[targetIdx];
          const targetCard = BATTLE_CARD_BY_ID[targetId];
          const echoRaw = Math.round(
            effBaseForSlot(targetIdx) *
              effCombo *
              (ee.echoMult ?? 1.0) *
              (echoBoostNow ? echoBoostNow.mult : 1.0) *
              (hasDev02 ? 1.25 : 1.0) *
              slot6Mult
          );
          const echoDealt = applyDamage(echoRaw, 'echo_hit', round, slotNum);
          extraDmg += echoDealt;
          echoCount += 1;
          events.push({
            type: 'echo_retrigger',
            round,
            slot: slotNum,
            sourceCardId: cid,
            targetSlot: (targetIdx + 1) as 1 | 2 | 3 | 4 | 5 | 6,
            targetCardId: targetId,
            dmg: echoDealt,
            echoCountTotal: echoCount,
            bossHpAfter: bossHp,
            danmaku: [],
          });
          maybeEmitArmorShatter(round, slotNum);
          notes.push(`复发#${targetIdx + 1}`);

          if (hasDev02 && isAlive()) {
            extraDmg += emitBarrageBatch(1, round, slotNum, cid, slot6Mult, 0, true);
          }
          if (isAlive()) {
            let growthDelta = 0;
            if (echoBoostNow) {
              growthDelta += echoBoostNow.growthDelta;
            }
            const selfG = targetCard?.mechanics?.echoEffect?.selfGrowthOnEchoed || 0;
            if (selfG > 0) {
              growthDelta += selfG;
            }
            if (growthDelta > 0) {
              battleGrowth[targetId] = (battleGrowth[targetId] || 0) + growthDelta;
              events.push({
                type: 'echo_growth',
                round,
                slot: slotNum,
                targetCardId: targetId,
                delta: growthDelta,
                totalCardGrowth: battleGrowth[targetId],
              });
            }
          }
        }
      }

      if (ee.finisherPerEcho && isAlive() && echoCount > 0) {
        const finDmg = applyDamage(
          Math.round(echoCount * ee.finisherPerEcho * slot6Mult),
          'echo_finisher',
          round,
          slotNum
        );
        extraDmg += finDmg;
        events.push({
          type: 'echo_finisher',
          round,
          slot: slotNum,
          echoCount,
          dmg: finDmg,
          bossHpAfter: bossHp,
        });
        maybeEmitArmorShatter(round, slotNum);
        notes.push(`复读终结${echoCount}×${ee.finisherPerEcho}`);
      }

      if (ee.armNextEchoBoost && isAlive()) {
        echoBoostPending = ee.armNextEchoBoost;
        events.push({
          type: 'echo_boost_armed',
          round,
          slot: slotNum,
        });
      }

      // Boss Disruption Checkpoints
      let bossEventDamage = 0;
      let bossEventBlocked = false;
      let bossEventStr = '—';
      if (isAlive()) {
        if (slot2ColdGust && slotIndex === 1) {
          events.push({
            type: 'boss_warning',
            round,
            slot: 2,
            bossId: 'boss_1',
            text: '❄️ 周一早八寒流回压逼近！',
          });
          const blk = blockBossDisruption(round, 2);
          bossEventBlocked = blk.blocked;
          if (blk.blocked) {
            bossEventDamage = blk.reflectDmg;
            bossEventStr = `盾挡寒流(反震${blk.reflectDmg})`;
          } else {
            mood = advanceMood(mood, -1);
            carryDmg = Math.floor(carryDmg * 0.5);
            bossEventStr = '寒流降档';
            events.push({
              type: 'boss_disruption_hit',
              round,
              slot: 2,
              bossId: 'boss_1',
              moodAfter: mood,
              comboAfter: combo,
              carryComboAfter: carryCombo,
              text: '❄️ 寒流回压命中！气氛降档且蓄力伤害减半',
            });
          }
        } else if (bossId === 'boss_2' && slotIndex === 2) {
          events.push({
            type: 'boss_warning',
            round,
            slot: 3,
            bossId: 'boss_2',
            text: '💤 第 3 号位后【哈欠波】袭来！',
          });
          const blk = blockBossDisruption(round, 3);
          bossEventBlocked = blk.blocked;
          if (blk.blocked) {
            bossEventDamage = blk.reflectDmg;
            bossEventStr = `盾挡哈欠波(反震${blk.reflectDmg})`;
          } else {
            mood = 'quiet';
            combo = 1.0;
            carryCombo = round2(carryCombo * 0.5);
            bossEventStr = '哈欠波归零';
            events.push({
              type: 'boss_disruption_hit',
              round,
              slot: 3,
              bossId: 'boss_2',
              moodAfter: mood,
              comboAfter: combo,
              carryComboAfter: carryCombo,
              text: '💤 哈欠波命中！气氛归安静、连击倍率重置 ×1.0',
            });
          }
        } else if (bossId === 'boss_3' && slotIndex === 3) {
          events.push({
            type: 'boss_warning',
            round,
            slot: 4,
            bossId: 'boss_3',
            text: '📑 第 4 号位后【催稿追问】袭来！',
          });
          const blk = blockBossDisruption(round, 4);
          bossEventBlocked = blk.blocked;
          if (blk.blocked) {
            bossEventDamage = blk.reflectDmg;
            bossEventStr = `盾挡催稿(反震${blk.reflectDmg})`;
          } else {
            nextSlotPenalty = true;
            bossEventStr = '下槽基础-25%';
            events.push({
              type: 'boss_disruption_hit',
              round,
              slot: 4,
              bossId: 'boss_3',
              moodAfter: mood,
              comboAfter: combo,
              carryComboAfter: carryCombo,
              text: '📑 催稿追问命中！下一槽位基础伤 -25%',
            });
          }
        }
      }

      const cardDamage = mainDealt + extraDmg;
      const slotTotalDamage = cardDamage + bossEventDamage;
      const armorBrokenAfterSlot = armorThreshold !== null && bossHp <= armorThreshold;

      // Conditional 22:00 Flashback Cut-in (0-3 per battle, NO pity, max 1 per slot)
      if (flashbackEvents.length < 3) {
        const triggers: FlashbackTriggerKind[] = [];
        if ((upgrades[cid] || 0) >= 1) triggers.push('upgraded_card');
        if (card.rarity === 'high') triggers.push('high_rarity_card');
        if (slotTotalDamage >= 80) triggers.push('slot_dmg_gte_80');
        if (hpBeforeSlot > 0 && bossHp <= 0) triggers.push('lethal_blow');
        if (bossEventBlocked && bossEventDamage > 0) triggers.push('guard_reflect_block');
        if (!armorBrokenBeforeSlot && armorBrokenAfterSlot) triggers.push('armor_break');
        if (triggers.length > 0) {
          const fb: FlashbackEvent = {
            round,
            slot: slotNum,
            cardId: cid,
            triggers,
            verbatimSnippet: extractVerbatimSnippet(card.verbatim_quote, 34),
            danmaku3: [card.danmaku[0].text, card.danmaku[1].text, card.danmaku[2].text],
          };
          flashbackEvents.push(fb);
          events.push({
            type: 'flashback_cutin',
            round,
            slot: slotNum,
            cardId: cid,
            triggers,
            verbatimSnippet: fb.verbatimSnippet,
            danmaku3: fb.danmaku3,
          });
        }
      }

      trace.push({
        round,
        slot: slotNum,
        cardId: cid,
        cardName: card.shortName,
        moodBefore,
        effCombo,
        carryDmgBefore,
        mainDealt,
        extraDmg,
        cardDamage,
        bossEventDamage,
        slotTotalDamage,
        bossHpAfter: bossHp,
        moodAfter: mood,
        comboAfter: combo,
        shieldsAfter: shieldStacks,
        barrageHits,
        echoCount,
        notes: notes.join(' · ') || '—',
        bossEvent: bossEventStr,
      });
    }

    if (round === 1 && isAlive()) {
      carryDmg = Math.min(
        CARRY_DMG_CAP,
        Math.floor(carryDmg * 0.5) + (hasDev03 ? 6 : 0)
      );
      carryCombo = 0;
      events.push({
        type: 'round_carry',
        carryDmg,
        carryCombo,
      });
    }
  }

  events.push({
    type: 'battle_end',
    win: bossHp <= 0,
    bossId,
    remainingHp: bossHp,
    totalDmg,
    killRound,
    killSlot,
  });

  return {
    win: bossHp <= 0,
    bossId,
    floor: effFloor,
    maxHp,
    armorThreshold,
    formation,
    devices,
    upgrades,
    remainingHp: bossHp,
    totalDmg,
    round1Dmg,
    round2Dmg,
    round1Kill: killRound === 1,
    killRound,
    killSlot,
    killStep,
    maxSingleHit,
    maxEchoDepthObserved,
    armorMitigatedTotal,
    dmgByType,
    finalState: {
      mood,
      combo,
      shieldStacks,
      barrageHits,
      barrageBonus,
      echoCount,
      story12Growth: battleGrowth['story_12'] || 0,
      battleGrowth: { ...battleGrowth },
      carryDmg,
      carryCombo,
    },
    flashbackEvents,
    trace,
    events,
  };
}

export function getDefeatCausalDiagnosis(result: BattleSimulationResult): string {
  const causes: string[] = [];
  if (result.bossId === 'boss_1') {
    const firstSlotSuppressed = result.trace.some(
      (r) => r.round === 1 && r.slot === 1 && r.notes.includes('首槽冷压')
    );
    if (firstSlotSuppressed) {
      causes.push('首槽未放❄️破冰卡，开场「安静」被冷气压压制 ×0.7 伤害并卡住启动');
    }
    if (result.floor >= 4 && result.trace.some((r) => r.bossEvent === '寒流降档')) {
      causes.push('第 4 层起 2 号位后遭【寒流回压】未备盾，气氛降档且蓄力伤害折半');
    }
  } else if (result.bossId === 'boss_2') {
    if (result.trace.some((r) => r.bossEvent === '哈欠波归零')) {
      causes.push('第 3 号位后遇【哈欠波】时缺少💧水瓶盾，心理倍率被重置回 ×1.0');
    }
  } else if (result.bossId === 'boss_3') {
    if (result.trace.some((r) => r.bossEvent === '下槽基础-25%')) {
      causes.push('第 4 号位后遇【催稿追问】时无盾，导致 5 号位核心卡基础伤被压 -25%');
    }
    if (result.armorThreshold !== null && result.remainingHp > result.armorThreshold) {
      causes.push(`全程未打破 ${result.armorThreshold} 现实护甲线，白字主攻持续受到 30% 减伤`);
    }
  }
  if (causes.length === 0) {
    causes.push(
      `本场共打出 ${result.totalDmg} 能量，距离克服《${BOSSES[result.bossId].name}》仅差 ${result.remainingHp} 点（可回工坊调序或回滚补给）`
    );
  }
  return causes.join('；') + '。';
}
