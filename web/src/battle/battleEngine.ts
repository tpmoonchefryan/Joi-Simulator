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
  Formation,
  RoomMood,
  SlotTrace,
} from './battleTypes.ts';

const VALID_CARD_SET = new Set<string>(ALL_BATTLE_CARD_IDS);
const VALID_DEVICE_SET = new Set<string>(ALL_DEVICE_IDS);

export function advanceMood(mood: RoomMood, steps = 1): RoomMood {
  const idx = MOOD_ORDER.indexOf(mood);
  return MOOD_ORDER[Math.min(2, idx + steps)];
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

export function simulateBattle(opts: SimulateBattleOptions): BattleSimulationResult {
  const formation = assertValidFormation(opts.formation);
  const devices = assertValidDevices(opts.devices ?? []);
  const bossId = opts.bossId;
  const boss = BOSSES[bossId];
  if (!boss) {
    throw new Error(`Unknown bossId: ${String(bossId)}`);
  }
  const upgrades: Record<string, number> = { ...(opts.upgrades ?? {}) };
  const noEarlyStop = Boolean(opts.noEarlyStop);
  const overrideBossHp = opts.overrideBossHp ?? null;

  const devSet = new Set<DeviceId>(devices);
  const hasDev01 = devSet.has('dev_01');
  const hasDev02 = devSet.has('dev_02');
  const hasDev03 = devSet.has('dev_03');
  const hasDev04 = devSet.has('dev_04');
  const hasDev05 = devSet.has('dev_05');
  const hasDev06 = devSet.has('dev_06');

  // Static formation archetype counts for dev_06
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
  const hasStory19 = formation.includes('story_19');

  let bossHp = overrideBossHp !== null ? overrideBossHp : boss.maxHp;
  let mood: RoomMood = 'quiet';
  let combo = 1.0;
  let shieldStacks = hasDev04 ? 1 : 0;
  let carryDmg = 0;
  let carryCombo = 0;
  let barrageHits = 0;
  let barrageBonus = 0;
  let echoCount = 0;
  const battleGrowth: Record<string, number> = {};
  let echoBoostPending = false;
  let nextSlotPenalty = false;

  let totalDmg = 0;
  let round1Dmg = 0;
  let round2Dmg = 0;
  let killRound: 1 | 2 | null = null;
  let killSlot: 1 | 2 | 3 | 4 | 5 | 6 | null = null;
  let maxSingleHit = 0;
  let maxEchoDepthObserved = 0;
  let armorMitigatedTotal = 0;
  let armorShatterPending = false;
  let armorShatteredEmitted =
    boss.armorThreshold === null || bossHp <= boss.armorThreshold;

  const dmgByType: Record<DamageType, number> = {
    normal_main: 0,
    amp_highlight: 0,
    barrage_hit: 0,
    echo_hit: 0,
    echo_finisher: 0,
    guard_pierce: 0,
    guard_reflect: 0,
    guard_burst: 0,
  };
  const trace: SlotTrace[] = [];
  const events: BattleEvent[] = [];

  const isAlive = (): boolean => noEarlyStop || bossHp > 0;

  const applyDamage = (
    rawDmg: number,
    damageType: DamageType,
    round: 1 | 2,
    slotIndex: number
  ): number => {
    if (rawDmg <= 0 || !isAlive()) return 0;
    const armorActive =
      boss.armorThreshold !== null && bossHp > boss.armorThreshold;
    let finalDmg = rawDmg;
    if (armorActive && damageType === 'normal_main') {
      finalDmg = Math.round(rawDmg * 0.7);
      armorMitigatedTotal += rawDmg - finalDmg;
    }
    const dealt = Math.min(Math.max(0, bossHp), finalDmg);
    bossHp = Math.max(0, bossHp - dealt);
    totalDmg += finalDmg;
    if (round === 1) round1Dmg += finalDmg;
    else round2Dmg += finalDmg;
    dmgByType[damageType] += finalDmg;
    if (finalDmg > maxSingleHit) maxSingleHit = finalDmg;
    if (
      boss.armorThreshold !== null &&
      !armorShatteredEmitted &&
      bossHp <= boss.armorThreshold
    ) {
      armorShatteredEmitted = true;
      armorShatterPending = true;
    }
    if (bossHp <= 0 && killRound === null) {
      killRound = round;
      killSlot = (slotIndex + 1) as 1 | 2 | 3 | 4 | 5 | 6;
    }
    return finalDmg;
  };

  const flushArmorShatter = (round: 1 | 2, slot: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (armorShatterPending) {
      armorShatterPending = false;
      events.push({
        type: 'armor_shatter',
        round,
        slot,
        bossHpAfter: bossHp,
      });
    }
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
    slotIndex: number,
    slot6Mult: number,
    cardId: BattleCardId,
    fromDevice02 = false
  ): number => {
    if (count <= 0 || !isAlive()) return 0;
    const slot = (slotIndex + 1) as 1 | 2 | 3 | 4 | 5 | 6;
    const oldHits = barrageHits;
    const perHitRaw = Math.round((13 + barrageBonus + (hasDev01 ? 5 : 0)) * slot6Mult);
    let batchDmg = 0;
    let actualHits = 0;
    for (let i = 0; i < count; i++) {
      if (!isAlive()) break;
      batchDmg += applyDamage(perHitRaw, 'barrage_hit', round, slotIndex);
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
        slot,
        cardId,
        hitsCount: actualHits,
        totalDmg: batchDmg,
        barrageHitsTotal: barrageHits,
        bossHpAfter: bossHp,
        moodAfter: mood,
        fromDevice02,
      });
      flushArmorShatter(round, slot);
    }
    return batchDmg;
  };

  const blockBossDisruption = (
    round: 1 | 2,
    slotIndex: number
  ): { blocked: boolean; reflectDmg: number; comboRaised: boolean } => {
    if (shieldStacks < 1 || !isAlive()) {
      return { blocked: false, reflectDmg: 0, comboRaised: false };
    }
    shieldStacks -= 1;
    let reflectDmg = 0;
    if (hasStory19 && isAlive()) {
      reflectDmg += applyDamage(45, 'guard_reflect', round, slotIndex);
    }
    if (hasDev04 && isAlive()) {
      reflectDmg += applyDamage(15, 'guard_reflect', round, slotIndex);
    }
    let comboRaised = false;
    if (isAlive()) {
      combo = Math.min(comboCap, round2(combo + 0.5));
      comboRaised = true;
    }
    return { blocked: true, reflectDmg, comboRaised };
  };

  for (let r = 1; r <= boss.rounds; r++) {
    const round = r as 1 | 2;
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

    for (let slotIndex = 0; slotIndex < 6; slotIndex++) {
      if (!isAlive()) break;

      const slot = (slotIndex + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      const cid = formation[slotIndex];
      const card = BATTLE_CARD_BY_ID[cid];

      // Step 1: Pre-slot snapshot
      const moodBefore: RoomMood = mood;
      const comboBefore: number = combo;
      const carryDmgBefore = carryDmg;
      const carryComboBefore = carryCombo;
      const echoBoostNow = echoBoostPending;
      echoBoostPending = false;
      const penaltyNow = nextSlotPenalty;
      nextSlotPenalty = false;

      // Step 2: Effective base & combo
      let effBase = effBaseForSlot(slotIndex);
      if (penaltyNow) effBase = Math.round(effBase * 0.75);
      const effCombo = Math.min(
        comboCap,
        Number((comboBefore + carryComboBefore).toFixed(2))
      );
      const slot6Mult = dev06MonoSlot6 && slotIndex === 5 ? 1.25 : 1.0;

      events.push({
        type: 'slot_start',
        round,
        slot,
        cardId: cid,
        moodBefore,
        effCombo,
        carryDmgBefore,
        penaltyApplied: penaltyNow,
      });

      // Step 3: Boss 1 Slot-1 suppression (strictly after carry snapshot)
      const boss1Suppressed =
        bossId === 'boss_1' &&
        slotIndex === 0 &&
        moodBefore === 'quiet' &&
        !card.isIcebreak;

      if (boss1Suppressed) {
        events.push({
          type: 'boss1_suppress',
          round,
          slot: 1,
          cardId: cid,
        });
      }

      // Step 4: Main Attack
      const quietBonus = cid === 'story_01' && moodBefore === 'quiet' ? 12 : 0;
      const isHighlight = cid === 'story_06' && moodBefore === 'hyped' && effCombo >= 1.5;
      const mainRaw = Math.round(
        (effBase + quietBonus + carryDmgBefore) *
          effCombo *
          (isHighlight ? 2 : 1) *
          (boss1Suppressed ? 0.7 : 1) *
          slot6Mult
      );
      const mainType: 'amp_highlight' | 'normal_main' = isHighlight
        ? 'amp_highlight'
        : 'normal_main';
      const mainDealt = applyDamage(mainRaw, mainType, round, slotIndex);

      events.push({
        type: 'main_attack',
        round,
        slot,
        cardId: cid,
        dmg: mainDealt,
        damageType: mainType,
        highlight: isHighlight,
        suppressed: boss1Suppressed,
        bossHpAfter: bossHp,
      });
      flushArmorShatter(round, slot);

      events.push({
        type: 'danmaku_burst',
        round,
        slot,
        cardId: cid,
        danmaku: getDanmakuForRound(cid, round),
      });

      const notes: string[] = [];
      if (isHighlight) notes.push('高光×2(穿甲)');
      if (boss1Suppressed) notes.push('首槽冷压0.7×');
      if (penaltyNow) notes.push('催稿-25%');

      let extraDmg = 0;

      // Step 5: Card State & Archetype Effects
      if (isAlive()) {
        const moodPreEffect: RoomMood = mood;
        const comboPreEffect: number = combo;
        const carryDmgPreEffect = carryDmg;
        const carryComboPreEffect = carryCombo;
        const shieldPreEffect = shieldStacks;

        if (!boss1Suppressed) {
          switch (cid) {
            case 'story_08':
              if (moodBefore === 'quiet') {
                mood = 'warm';
                combo = Math.min(comboCap, Number((combo + 0.5).toFixed(2)));
              }
              break;
            case 'story_07':
              if (slotIndex >= 3) {
                mood = 'hyped';
                combo = Math.min(comboCap, Number((combo + 0.5).toFixed(2)));
              }
              break;
            case 'story_12':
              if (moodBefore === 'quiet') {
                mood = 'warm';
                combo = Math.min(comboCap, Number((combo + 0.5).toFixed(2)));
              }
              break;
            case 'story_02':
              mood = advanceMood(mood, 1);
              carryDmg = Math.min(CARRY_DMG_CAP, carryDmg + 5);
              break;
            case 'story_05':
              mood = advanceMood(mood, 1);
              carryCombo = Math.min(
                CARRY_COMBO_CAP,
                Number((carryCombo + 0.5).toFixed(2))
              );
              break;
            case 'story_16':
              carryDmg = Math.min(CARRY_DMG_CAP, carryDmg + 5);
              carryCombo = Math.min(
                CARRY_COMBO_CAP,
                Number((carryCombo + 0.5).toFixed(2))
              );
              break;
            case 'story_17':
              if (moodBefore === 'quiet') {
                mood = 'warm';
                combo = Math.min(comboCap, Number((combo + 0.5).toFixed(2)));
              } else {
                mood = 'hyped';
                carryDmg = Math.min(CARRY_DMG_CAP, carryDmg + 4);
              }
              break;
            case 'story_01':
            case 'story_03':
              if (moodBefore === 'quiet') {
                mood = 'warm';
                combo = Math.min(comboCap, Number((combo + 0.5).toFixed(2)));
              }
              break;
            default:
              break;
          }
        }

        if (
          mood !== moodPreEffect ||
          combo !== comboPreEffect ||
          carryDmg !== carryDmgPreEffect ||
          carryCombo !== carryComboPreEffect
        ) {
          events.push({
            type: 'mood_shift',
            round,
            slot,
            mood,
            combo,
            carryDmg,
            carryCombo,
          });
        }

        // Shields
        if (cid === 'story_01') shieldStacks = Math.min(SHIELD_CAP, shieldStacks + 1);
        if (cid === 'story_03') shieldStacks = Math.min(SHIELD_CAP, shieldStacks + 2);
        if (cid === 'story_19') shieldStacks = Math.min(SHIELD_CAP, shieldStacks + 1);

        if (shieldStacks !== shieldPreEffect) {
          events.push({
            type: 'shield_change',
            round,
            slot,
            shieldsAfter: shieldStacks,
          });
        }

        // Guard pierce & burst (P0-1 strict lethal stop on every sub-event)
        if (cid === 'story_18' && shieldStacks > 0 && isAlive()) {
          const d = applyDamage(
            Math.round(shieldStacks * 14 * slot6Mult),
            'guard_pierce',
            round,
            slotIndex
          );
          extraDmg += d;
          notes.push(`盾穿+${d}`);
          events.push({
            type: 'guard_pierce',
            round,
            slot,
            dmg: d,
            bossHpAfter: bossHp,
          });
          flushArmorShatter(round, slot);
        }

        if (cid === 'story_20' && shieldStacks > 0 && isAlive()) {
          const actual = Math.min(3, shieldStacks);
          shieldStacks -= actual;
          const burstDmg = applyDamage(
            Math.round(actual * 34 * slot6Mult),
            'guard_burst',
            round,
            slotIndex
          );
          extraDmg += burstDmg;
          let dev04Dmg = 0;
          if (hasDev04 && isAlive()) {
            for (let s = 0; s < actual && isAlive(); s++) {
              dev04Dmg += applyDamage(15, 'guard_reflect', round, slotIndex);
            }
            extraDmg += dev04Dmg;
          }
          if (actual >= 2 && !boss1Suppressed && isAlive()) {
            mood = 'hyped';
          }
          notes.push(`耗${actual}盾爆+${burstDmg}${dev04Dmg > 0 ? `+设备${dev04Dmg}` : ''}`);
          events.push({
            type: 'guard_burst',
            round,
            slot,
            consumedStacks: actual,
            burstDmg,
            deviceDmg: dev04Dmg,
            bossHpAfter: bossHp,
            moodAfter: mood,
            shieldsAfter: shieldStacks,
          });
          flushArmorShatter(round, slot);
        }

        // Barrage batches (P0-1 single-batch non-recursive, stops mid-batch on lethal)
        if (cid === 'story_08' && isAlive()) {
          const d = emitBarrageBatch(1, round, slotIndex, slot6Mult, cid);
          extraDmg += d;
          notes.push(`弹幕×1(+${d})`);
        } else if (cid === 'story_09' && isAlive()) {
          const d = emitBarrageBatch(2, round, slotIndex, slot6Mult, cid);
          extraDmg += d;
          notes.push(`弹幕×2(+${d})`);
        } else if (cid === 'story_10' && isAlive()) {
          const d = emitBarrageBatch(1, round, slotIndex, slot6Mult, cid);
          extraDmg += d;
          if (isAlive()) barrageBonus += 7;
          notes.push(`弹幕×1(+${d}),弹伤+7`);
        } else if (cid === 'story_07' && isAlive()) {
          const cnt = slotIndex >= 3 ? 2 : 1;
          const d = emitBarrageBatch(cnt, round, slotIndex, slot6Mult, cid);
          extraDmg += d;
          notes.push(`弹幕×${cnt}(+${d})`);
        } else if (cid === 'story_11' && isAlive()) {
          const shots = 1 + Math.min(5, Math.floor(barrageHits / 2));
          const d = emitBarrageBatch(shots, round, slotIndex, slot6Mult, cid);
          extraDmg += d;
          notes.push(`齐射×${shots}(+${d})`);
        }
      }

      // Step 6: Echo Re-trigger (strict echoDepth = 1 + P0-1 lethal stop before dev_02/growth)
      if (isAlive()) {
        let targetIdx: number | null = null;
        if (cid === 'story_04' && slotIndex >= 1) targetIdx = slotIndex - 1;
        else if (cid === 'story_13' && slotIndex >= 1) targetIdx = 0;
        else if (cid === 'story_15' && slotIndex >= 3) targetIdx = slotIndex - 1;

        if (targetIdx !== null) {
          maxEchoDepthObserved = Math.max(maxEchoDepthObserved, 1);
          const targetId = formation[targetIdx];
          const targetEffBase = effBaseForSlot(targetIdx);
          const echoRaw = Math.round(
            targetEffBase *
              effCombo *
              (echoBoostNow ? 1.6 : 1.0) *
              (hasDev02 ? 1.25 : 1.0) *
              slot6Mult
          );
          const ed = applyDamage(echoRaw, 'echo_hit', round, slotIndex);
          extraDmg += ed;
          echoCount += 1;
          notes.push(`复发S${targetIdx + 1}(+${ed})`);

          events.push({
            type: 'echo_retrigger',
            round,
            slot,
            sourceCardId: cid,
            targetSlot: (targetIdx + 1) as 1 | 2 | 3 | 4 | 5,
            targetCardId: targetId,
            dmg: ed,
            echoCountTotal: echoCount,
            bossHpAfter: bossHp,
            danmaku: [],
          });
          flushArmorShatter(round, slot);

          if (hasDev02 && isAlive()) {
            const bd = emitBarrageBatch(1, round, slotIndex, slot6Mult, cid, true);
            extraDmg += bd;
            notes.push(`混响弹幕+${bd}`);
          }

          if (isAlive()) {
            if (echoBoostNow) {
              battleGrowth[targetId] = (battleGrowth[targetId] || 0) + 6;
              events.push({
                type: 'echo_growth',
                round,
                slot,
                targetCardId: targetId,
                delta: 6,
                totalCardGrowth: battleGrowth[targetId],
              });
            }
            if (targetId === 'story_12') {
              battleGrowth['story_12'] = (battleGrowth['story_12'] || 0) + 8;
              events.push({
                type: 'echo_growth',
                round,
                slot,
                targetCardId: 'story_12',
                delta: 8,
                totalCardGrowth: battleGrowth['story_12'],
              });
            }
          }
        }
      }

      // Step 7: story_15 Echo Finisher
      if (cid === 'story_15' && isAlive() && echoCount > 0) {
        const fd = applyDamage(
          Math.round(echoCount * 22 * slot6Mult),
          'echo_finisher',
          round,
          slotIndex
        );
        extraDmg += fd;
        notes.push(`复读终结${echoCount}×22(+${fd})`);
        events.push({
          type: 'echo_finisher',
          round,
          slot,
          echoCount,
          dmg: fd,
          bossHpAfter: bossHp,
        });
        flushArmorShatter(round, slot);
      }

      // Step 8: story_14 sets echoBoostPending strictly for next slot
      if (cid === 'story_14' && isAlive()) {
        echoBoostPending = true;
        notes.push('下槽复发×1.6/+6成长');
        events.push({
          type: 'echo_boost_armed',
          round,
          slot,
        });
      }

      // Step 9: Post-Slot Boss Trigger (P0-2 conditional + P0-3 carryCombo*0.5 + P0-4 bossEventDamage)
      let bossEvent: string | null = null;
      let bossEventDamage = 0;
      if (isAlive()) {
        if (bossId === 'boss_2' && slotIndex === 2) {
          events.push({
            type: 'boss_warning',
            round,
            slot: 3,
            bossId: 'boss_2',
            text: '⚠️ 凌晨三点睡神准备发动【哈欠波】！',
          });
          if (shieldStacks >= 1) {
            const { reflectDmg, comboRaised } = blockBossDisruption(round, slotIndex);
            bossEventDamage = reflectDmg;
            const tags: string[] = [];
            if (reflectDmg > 0) tags.push(`反震${reflectDmg}`);
            if (comboRaised) tags.push('+0.5×');
            else if (bossHp <= 0) tags.push('斩杀终止');
            bossEvent = `盾挡哈欠(${tags.join(',') || '抵挡'})`;
            events.push({
              type: 'boss_shield_block',
              round,
              slot: 3,
              bossId: 'boss_2',
              reflectDmg,
              comboAfter: combo,
              shieldsAfter: shieldStacks,
              bossHpAfter: bossHp,
            });
            flushArmorShatter(round, slot);
          } else {
            mood = 'quiet';
            combo = 1.0;
            carryCombo = round2(carryCombo * 0.5);
            bossEvent = '哈欠命中(归安静×1.0,蓄力倍率×0.5)';
            events.push({
              type: 'boss_disruption_hit',
              round,
              slot: 3,
              bossId: 'boss_2',
              moodAfter: mood,
              comboAfter: combo,
              carryComboAfter: carryCombo,
              text: '💤 哈欠波命中！气氛归安静 ×1.0，蓄力倍率减半',
            });
          }
        } else if (bossId === 'boss_3' && slotIndex === 3) {
          events.push({
            type: 'boss_warning',
            round,
            slot: 4,
            bossId: 'boss_3',
            text: '⚠️ 论文预答辩魔像准备发动【催稿追问】！',
          });
          if (shieldStacks >= 1) {
            const { reflectDmg, comboRaised } = blockBossDisruption(round, slotIndex);
            bossEventDamage = reflectDmg;
            const tags: string[] = [];
            if (reflectDmg > 0) tags.push(`反震${reflectDmg}`);
            if (comboRaised) tags.push('+0.5×');
            else if (bossHp <= 0) tags.push('斩杀终止');
            bossEvent = `盾挡催稿(${tags.join(',') || '抵挡'})`;
            events.push({
              type: 'boss_shield_block',
              round,
              slot: 4,
              bossId: 'boss_3',
              reflectDmg,
              comboAfter: combo,
              shieldsAfter: shieldStacks,
              bossHpAfter: bossHp,
            });
            flushArmorShatter(round, slot);
          } else {
            nextSlotPenalty = true;
            bossEvent = '催稿命中(S5基础-25%)';
            events.push({
              type: 'boss_disruption_hit',
              round,
              slot: 4,
              bossId: 'boss_3',
              moodAfter: mood,
              comboAfter: combo,
              carryComboAfter: carryCombo,
              text: '📑 催稿追问命中！下一槽基础伤降低 25%',
            });
          }
        }
      }

      const cardDamage = mainDealt + extraDmg;
      const slotTotalDamage = cardDamage + bossEventDamage;
      trace.push({
        round,
        slot,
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
        bossEvent: bossEvent || '—',
      });
    }

    // Step 10: End-of-Round 1 Transition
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
    floor: bossId === 'boss_1' ? 1 : bossId === 'boss_2' ? 2 : 3,
    maxHp: overrideBossHp ?? boss.maxHp,
    armorThreshold: boss.armorThreshold,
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
    killStep: killRound !== null && killSlot !== null ? (killRound - 1) * 6 + killSlot : 99,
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
    flashbackEvents: [],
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
      causes.push('1 号位非❄️破冰卡，开场受冷气压影响降伤且没能暖场升温');
    }
    if (result.finalState.echoCount === 0 && result.formation.includes('story_04')) {
      causes.push('「没听见再说一遍」放在 1 号位时前槽为空，未能触发复发');
    }
  } else if (result.bossId === 'boss_2') {
    const yawnHits = result.trace.filter((r) => r.bossEvent.includes('哈欠命中')).length;
    if (yawnHits >= 2) {
      causes.push('两轮 3 号位后都直接吃下了【哈欠波】，气氛与倍率两次重置回安静 ×1.0');
    } else if (yawnHits === 1) {
      causes.push('有 1 轮在 3 号位后被【哈欠波】打断了气氛与倍率');
    }
  } else {
    if (result.armorMitigatedTotal > 0) {
      causes.push(`高额护甲期内常规主攻共被减伤 ${result.armorMitigatedTotal} 点，需要更多穿甲特效尽快破甲`);
    }
    const penHits = result.trace.filter((r) => r.bossEvent.includes('催稿命中')).length;
    if (penHits > 0) {
      causes.push('4 号位后缺少护盾挡下【催稿追问】，连累 5 号位基础伤被削减 25%');
    }
  }
  if (causes.length === 0) {
    causes.push('前后槽顺序衔接或流派放大倍数还差一点，可调整卡位或重挑补给再试');
  }
  return `差 ${result.remainingHp} 点热度过关：${causes.slice(0, 2).join('；')}。`;
}
