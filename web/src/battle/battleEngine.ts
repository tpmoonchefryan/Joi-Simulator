import {
  ALL_BATTLE_CARD_IDS,
  BATTLE_CARD_BY_ID,
  BOSSES,
  COMBO_MAX,
  COMBO_MIN,
  DEFAULT_FORMATION_NIGHT1,
  INITIAL_POOL_IDS,
  MOOD_ORDER,
  UPGRADE_BONUS,
} from './battleData.ts';
import type {
  AdjacentChainPreview,
  BattleCardId,
  BattleEvent,
  BattleRunState,
  BattleSimulationResult,
  BossId,
  Formation,
  Night1Snapshot,
  RoomMood,
  SlotTrace,
} from './battleTypes.ts';
import type { ToyDanmaku } from '../toy/toyData.ts';

const VALID_CARD_SET = new Set<string>(ALL_BATTLE_CARD_IDS);

export function pushMood(mood: RoomMood, steps = 1): RoomMood {
  const idx = MOOD_ORDER.indexOf(mood);
  return MOOD_ORDER[Math.min(MOOD_ORDER.length - 1, idx + steps)];
}

export function addCombo(combo: number, delta: number): number {
  const next = Math.round((combo + delta) * 10) / 10;
  return Math.min(COMBO_MAX, Math.max(COMBO_MIN, next));
}

export function getDanmakuForRound(
  cardId: BattleCardId,
  round: 1 | 2
): [ToyDanmaku, ToyDanmaku] {
  const dm = BATTLE_CARD_BY_ID[cardId].danmaku;
  return round === 1 ? [dm[0], dm[1]] : [dm[2], dm[0]];
}

export function assertValidFormation(formation: readonly BattleCardId[]): Formation {
  if (!Array.isArray(formation) || formation.length !== 4) {
    throw new Error(`Invalid formation length: ${JSON.stringify(formation)}`);
  }
  const seen = new Set<string>();
  for (const id of formation) {
    if (!VALID_CARD_SET.has(id) || seen.has(id)) {
      throw new Error(`Invalid or duplicate card in formation: ${JSON.stringify(formation)}`);
    }
    seen.add(id);
  }
  return [formation[0], formation[1], formation[2], formation[3]];
}

export function simulateBattle(
  rawFormation: readonly BattleCardId[],
  bossId: BossId,
  upgradedCardId: BattleCardId | null = null
): BattleSimulationResult {
  const formation = assertValidFormation(rawFormation);
  const boss = BOSSES[bossId];
  if (!boss) {
    throw new Error(`Unknown bossId: ${String(bossId)}`);
  }
  if (upgradedCardId !== null && !VALID_CARD_SET.has(upgradedCardId)) {
    throw new Error(`Unknown upgradedCardId: ${String(upgradedCardId)}`);
  }

  let bossHp = boss.maxHp;
  let roomMood: RoomMood = 'quiet';
  let comboMult = 1.0;
  let bottleShield = false;
  let nextSlotDmgBonus = 0;
  let nextSlotComboBonus = 0;

  let round1Damage = 0;
  let totalDamage = 0;
  const trace: SlotTrace[] = [];
  const events: BattleEvent[] = [];

  for (let r = 1; r <= boss.rounds; r++) {
    const round = r as 1 | 2;
    events.push({
      type: 'round_start',
      round,
      bossHp,
      mood: roomMood,
      combo: comboMult,
      shield: bottleShield,
    });

    for (let slotIndex = 0; slotIndex < 4; slotIndex++) {
      const slot = (slotIndex + 1) as 1 | 2 | 3 | 4;
      const card = BATTLE_CARD_BY_ID[formation[slotIndex]];
      const isIcebreak = card.tag === 'icebreak';

      // Step 1: consume queued buff from previous slot before locking moodBefore/comboBefore
      const consumedDmg = nextSlotDmgBonus;
      const consumedCombo = nextSlotComboBonus;
      nextSlotDmgBonus = 0;
      nextSlotComboBonus = 0;
      if (consumedCombo > 0) {
        comboMult = addCombo(comboMult, consumedCombo);
      }

      events.push({
        type: 'slot_start',
        round,
        slot,
        cardId: card.id,
        moodBefore: roomMood,
        comboBefore: comboMult,
      });

      if (consumedDmg > 0 || consumedCombo > 0) {
        events.push({
          type: 'buff_consumed',
          round,
          slot,
          cardId: card.id,
          consumedDmg,
          consumedCombo,
          comboAfterConsume: comboMult,
        });
      }

      // Step 2: freeze pre-slot snapshot
      const moodBefore: RoomMood = roomMood;
      const comboBefore: number = comboMult;
      const baseDmg = card.baseDmg + (upgradedCardId === card.id ? UPGRADE_BONUS : 0);

      // Step 3: Boss 1 first-slot chill passive (never revokes Step 1 bonuses)
      const boss1ChillPenalty = bossId === 'boss_cold' && slotIndex === 0 && !isIcebreak;
      if (boss1ChillPenalty) {
        events.push({
          type: 'boss1_chill',
          round,
          slot,
          cardId: card.id,
          suppressedSetup: card.id === 'story_02' || card.id === 'story_05',
        });
      }

      // Step 4: conditional card effects strictly from moodBefore / comboBefore / slotIndex
      let condDmg = 0;
      let finisherDouble = false;
      let barrageDmg = 0;
      let moodAfter: RoomMood = moodBefore;
      let comboAfter: number = comboBefore;
      let willSetShield = false;
      let willQueueNextDmg = 0;
      let willQueueNextCombo = 0;

      if (card.id === 'story_01') {
        if (moodBefore === 'quiet') {
          condDmg = 14;
          moodAfter = 'warm';
          comboAfter = addCombo(comboBefore, 0.5);
        }
      } else if (card.id === 'story_03') {
        if (moodBefore === 'quiet') {
          moodAfter = 'warm';
          comboAfter = addCombo(comboBefore, 0.5);
        }
        willSetShield = true;
      } else if (card.id === 'story_02') {
        if (!boss1ChillPenalty) {
          moodAfter = pushMood(moodBefore, 1);
        }
        willQueueNextDmg = 12;
      } else if (card.id === 'story_05') {
        if (!boss1ChillPenalty) {
          moodAfter = pushMood(moodBefore, 1);
          willQueueNextCombo = 1.0;
        }
      } else if (card.id === 'story_06') {
        if (moodBefore === 'hyped' && comboBefore >= 1.5) {
          finisherDouble = true;
        }
      } else if (card.id === 'story_07') {
        if (slotIndex >= 2) {
          barrageDmg = Math.round(12 * comboBefore);
          moodAfter = 'hyped';
          comboAfter = addCombo(comboBefore, 1.0);
        }
      }

      // Step 5: main attack and barrage secondary hit
      const rawMain = baseDmg + consumedDmg + condDmg;
      let mainDmg = Math.round(rawMain * comboBefore);
      if (finisherDouble) mainDmg *= 2;
      if (boss1ChillPenalty) mainDmg = Math.floor(mainDmg * 0.5);

      bossHp = Math.max(0, bossHp - mainDmg);
      totalDamage += mainDmg;
      if (round === 1) round1Damage += mainDmg;

      events.push({
        type: 'main_attack',
        round,
        slot,
        cardId: card.id,
        dmg: mainDmg,
        finisherDouble,
        chillPenalty: boss1ChillPenalty,
        bossHpAfter: bossHp,
      });

      events.push({
        type: 'danmaku_burst',
        round,
        slot,
        cardId: card.id,
        danmaku: getDanmakuForRound(card.id, round),
      });

      let appliedBarrage = 0;
      if (barrageDmg > 0 && bossHp > 0) {
        appliedBarrage = barrageDmg;
        bossHp = Math.max(0, bossHp - appliedBarrage);
        totalDamage += appliedBarrage;
        if (round === 1) round1Damage += appliedBarrage;

        events.push({
          type: 'barrage_attack',
          round,
          slot,
          cardId: card.id,
          dmg: appliedBarrage,
          bossHpAfter: bossHp,
        });
      }

      // Step 6: write post-slot room state and queued buffs
      roomMood = moodAfter;
      comboMult = comboAfter;
      if (willSetShield) bottleShield = true;
      if (willQueueNextDmg > 0) nextSlotDmgBonus = willQueueNextDmg;
      if (willQueueNextCombo > 0) nextSlotComboBonus = willQueueNextCombo;

      events.push({
        type: 'state_updated',
        round,
        slot,
        cardId: card.id,
        moodAfter: roomMood,
        comboAfter: comboMult,
        shieldAfter: bottleShield,
        queuedNextDmg: nextSlotDmgBonus,
        queuedNextCombo: nextSlotComboBonus,
      });

      // Step 7: echo secondary attack (same round only, slotIndex > 0, no recursion, 0 danmaku)
      let echoDmg = 0;
      let echoTargetId: BattleCardId | null = null;
      if (card.id === 'story_04' && slotIndex > 0 && bossHp > 0) {
        const prevCard = BATTLE_CARD_BY_ID[formation[slotIndex - 1]];
        const prevEffectiveBase =
          prevCard.baseDmg + (upgradedCardId === prevCard.id ? UPGRADE_BONUS : 0);
        echoDmg = Math.round(prevEffectiveBase * comboBefore);
        echoTargetId = prevCard.id;
        bossHp = Math.max(0, bossHp - echoDmg);
        totalDamage += echoDmg;
        if (round === 1) round1Damage += echoDmg;

        events.push({
          type: 'echo_retrigger',
          round,
          slot,
          sourceCardId: 'story_04',
          targetSlot: slotIndex as 1 | 2 | 3,
          targetCardId: prevCard.id,
          dmg: echoDmg,
          bossHpAfter: bossHp,
          danmaku: [],
        });
      }

      // Step 8: Boss 2 Yawn Wave after slot 2 (when Boss still alive)
      let bossAction: 'yawn_blocked' | 'yawn_hit' | null = null;
      if (bossHp > 0 && bossId === 'boss_sleep' && slotIndex === 1) {
        events.push({
          type: 'yawn_warning',
          round,
          slot: 2,
          text: '⚠️ 凌晨三点睡神准备发动【哈欠波】！',
        });
        if (bottleShield) {
          bottleShield = false;
          comboMult = addCombo(comboMult, 0.5);
          bossAction = 'yawn_blocked';
          events.push({
            type: 'yawn_blocked',
            round,
            slot: 2,
            comboAfter: comboMult,
            moodAfter: roomMood,
          });
        } else {
          roomMood = 'quiet';
          comboMult = 1.0;
          bossAction = 'yawn_hit';
          events.push({
            type: 'yawn_hit',
            round,
            slot: 2,
            moodAfter: roomMood,
            comboAfter: comboMult,
          });
        }
      }

      // Step 9: push trace & immediate victory check
      trace.push({
        round,
        slot,
        cardId: card.id,
        cardName: card.shortName + (upgradedCardId === card.id ? `(+${UPGRADE_BONUS})` : ''),
        moodBefore,
        comboBefore,
        consumedDmg,
        consumedCombo,
        boss1ChillPenalty,
        finisherDouble,
        mainDmg,
        barrageDmg: appliedBarrage,
        echoDmg,
        echoTargetId,
        slotTotalDmg: mainDmg + appliedBarrage + echoDmg,
        bossHpAfter: bossHp,
        moodAfter: roomMood,
        comboAfter: comboMult,
        shieldAfter: bottleShield,
        queuedNextDmg: nextSlotDmgBonus,
        queuedNextCombo: nextSlotComboBonus,
        bossAction,
      });

      if (bossHp === 0) {
        events.push({
          type: 'battle_end',
          win: true,
          bossId,
          remainingHp: 0,
          totalDamage,
          endRound: round,
          endSlot: slot,
        });
        return {
          win: true,
          bossId,
          formation,
          upgradedCardId,
          round1Damage,
          totalDamage,
          remainingHp: 0,
          endRound: round,
          endSlot: slot,
          trace,
          events,
        };
      }
    }
  }

  events.push({
    type: 'battle_end',
    win: false,
    bossId,
    remainingHp: bossHp,
    totalDamage,
    endRound: boss.rounds,
    endSlot: 4,
  });

  return {
    win: false,
    bossId,
    formation,
    upgradedCardId,
    round1Damage,
    totalDamage,
    remainingHp: bossHp,
    endRound: boss.rounds,
    endSlot: 4,
    trace,
    events,
  };
}

export function createInitialRunState(): BattleRunState {
  return {
    phase: 'prep_night1',
    night: 1,
    formation: [...DEFAULT_FORMATION_NIGHT1],
    pool: [...INITIAL_POOL_IDS],
    upgradedCardId: null,
    night1PostVictorySnapshot: null,
    rewardKind: null,
    lastResult: null,
  };
}

export function swapFormationSlots(
  state: BattleRunState,
  idxA: number,
  idxB: number
): BattleRunState {
  if (state.phase !== 'prep_night1' && state.phase !== 'prep_night2') {
    throw new Error(`Cannot swap formation slots during phase "${state.phase}"`);
  }
  if (
    idxA < 0 ||
    idxA > 3 ||
    idxB < 0 ||
    idxB > 3 ||
    !Number.isInteger(idxA) ||
    !Number.isInteger(idxB)
  ) {
    throw new Error(`Slot index out of range: ${idxA}, ${idxB}`);
  }
  if (idxA === idxB) return state;
  const nextFormation = [...state.formation] as Formation;
  [nextFormation[idxA], nextFormation[idxB]] = [nextFormation[idxB], nextFormation[idxA]];
  return {
    ...state,
    formation: nextFormation,
  };
}

export function startBattle(state: BattleRunState): BattleRunState {
  if (state.phase !== 'prep_night1' && state.phase !== 'prep_night2') {
    throw new Error(`Cannot start battle from phase "${state.phase}"`);
  }
  const bossId: BossId = state.night === 1 ? 'boss_cold' : 'boss_sleep';
  const result = simulateBattle(state.formation, bossId, state.upgradedCardId);
  return {
    ...state,
    phase: state.night === 1 ? 'battle_night1' : 'battle_night2',
    lastResult: result,
  };
}

export function completeBattlePlayback(state: BattleRunState): BattleRunState {
  if (!state.lastResult) {
    throw new Error('Cannot complete playback without lastResult');
  }
  if (state.phase === 'battle_night1') {
    if (state.lastResult.win) {
      const snapshot: Night1Snapshot = {
        formation: [...state.formation] as Formation,
        pool: [...state.pool],
        upgradedCardId: null,
      };
      return {
        ...state,
        phase: 'night1_victory',
        upgradedCardId: null,
        night1PostVictorySnapshot: snapshot,
      };
    }
    return {
      ...state,
      phase: 'night1_defeat',
    };
  }
  if (state.phase === 'battle_night2') {
    return {
      ...state,
      phase: state.lastResult.win ? 'final_victory' : 'night2_defeat',
    };
  }
  return state;
}

export function retryCurrentNightPrep(state: BattleRunState): BattleRunState {
  if (state.phase === 'night1_defeat') {
    return {
      ...state,
      phase: 'prep_night1',
      lastResult: null,
    };
  }
  if (state.phase === 'night2_defeat') {
    return {
      ...state,
      phase: 'prep_night2',
      lastResult: null,
    };
  }
  throw new Error(`Cannot retry prep from phase "${state.phase}"`);
}

export function proceedToPostNight1Reward(state: BattleRunState): BattleRunState {
  if (state.phase !== 'night1_victory' || !state.night1PostVictorySnapshot) {
    throw new Error(`Cannot proceed to reward from phase "${state.phase}"`);
  }
  return {
    ...state,
    phase: 'post_night1_reward',
    lastResult: null,
  };
}

export function returnToPostNight1RewardWithRollback(state: BattleRunState): BattleRunState {
  if (state.phase !== 'night2_defeat') {
    throw new Error(`Can only rollback to Night 1 reward from night2_defeat, got "${state.phase}"`);
  }
  const snap = state.night1PostVictorySnapshot;
  if (!snap) {
    throw new Error('Missing night1PostVictorySnapshot for atomic rollback');
  }
  return {
    ...state,
    phase: 'post_night1_reward',
    night: 1,
    formation: [...snap.formation] as Formation,
    pool: [...snap.pool],
    upgradedCardId: null,
    rewardKind: null,
    lastResult: null,
  };
}

export function applyRewardSwap(
  state: BattleRunState,
  poolCardId: BattleCardId,
  replaceSlotIndex: number
): BattleRunState {
  if (state.phase !== 'post_night1_reward') {
    throw new Error(`Cannot apply reward swap in phase "${state.phase}"`);
  }
  const snap = state.night1PostVictorySnapshot;
  if (!snap) {
    throw new Error('Missing night1PostVictorySnapshot');
  }
  if (replaceSlotIndex < 0 || replaceSlotIndex > 3 || !Number.isInteger(replaceSlotIndex)) {
    throw new Error(`Invalid replaceSlotIndex: ${replaceSlotIndex}`);
  }
  const poolIdx = snap.pool.indexOf(poolCardId);
  if (poolIdx === -1) {
    throw new Error(`Pool card "${poolCardId}" not available in snapshot pool`);
  }
  const nextFormation = [...snap.formation] as Formation;
  const nextPool = [...snap.pool];
  const droppedCardId = nextFormation[replaceSlotIndex];
  nextFormation[replaceSlotIndex] = poolCardId;
  nextPool[poolIdx] = droppedCardId;

  return {
    ...state,
    phase: 'prep_night2',
    night: 2,
    formation: nextFormation,
    pool: nextPool,
    upgradedCardId: null,
    rewardKind: 'swap',
    lastResult: null,
  };
}

export function applyRewardUpgrade(
  state: BattleRunState,
  cardId: BattleCardId
): BattleRunState {
  if (state.phase !== 'post_night1_reward') {
    throw new Error(`Cannot apply reward upgrade in phase "${state.phase}"`);
  }
  const snap = state.night1PostVictorySnapshot;
  if (!snap) {
    throw new Error('Missing night1PostVictorySnapshot');
  }
  if (!snap.formation.includes(cardId)) {
    throw new Error(`Upgrade target "${cardId}" is not in snapshot formation`);
  }
  return {
    ...state,
    phase: 'prep_night2',
    night: 2,
    formation: [...snap.formation] as Formation,
    pool: [...snap.pool],
    upgradedCardId: cardId,
    rewardKind: 'upgrade',
    lastResult: null,
  };
}

export function getAdjacentChainPreviews(formation: Formation): AdjacentChainPreview[] {
  const links: AdjacentChainPreview[] = [];
  for (let i = 0; i < 4; i++) {
    const id = formation[i];
    const fromSlot = i as 0 | 1 | 2 | 3;
    const toSlot = ((i + 1) % 4) as 0 | 1 | 2 | 3;
    const crossRound = i === 3;
    if (id === 'story_02') {
      links.push({
        type: 'setup_dmg',
        fromSlot,
        toSlot,
        crossRound,
        label: crossRound ? '+12伤 跨轮→#1' : '+12伤 →',
        tone: 'orange',
      });
    } else if (id === 'story_05') {
      links.push({
        type: 'setup_combo',
        fromSlot,
        toSlot,
        crossRound,
        label: crossRound ? '+1.0× 跨轮→#1' : '+1.0× →',
        tone: 'orange',
      });
    }
    if (id === 'story_04' && i > 0) {
      links.push({
        type: 'echo_back',
        fromSlot,
        toSlot: (i - 1) as 0 | 1 | 2 | 3,
        crossRound: false,
        label: `↺ 复发 #${i}`,
        tone: 'purple',
      });
    }
  }
  return links;
}

export function getDefeatCausalDiagnosis(result: BattleSimulationResult): string {
  const causes: string[] = [];
  if (result.bossId === 'boss_cold') {
    const chilledR1 = result.trace.find((s) => s.round === 1 && s.slot === 1 && s.boss1ChillPenalty);
    if (chilledR1) {
      causes.push(
        `第 1 槽「${chilledR1.cardName}」不是🧊破冰，触发【开场冷气压】导致主伤减半且未能升温`
      );
    }
    const missedFinisher = result.trace.some(
      (s) => s.cardId === 'story_06' && !s.finisherDouble
    );
    if (missedFinisher) {
      causes.push('后续「高光功能没了」未能满足「刷屏 + ≥×1.5」，错失高光翻倍');
    }
    const echoInSlot1 = result.trace.some((s) => s.cardId === 'story_04' && s.slot === 1);
    if (echoInSlot1) {
      causes.push('「没听见再说一遍」放在第 1 槽时前槽为空，无法打出复发伤害');
    }
  } else {
    const yawnHits = result.trace.filter((s) => s.bossAction === 'yawn_hit').length;
    const yawnBlocked = result.trace.filter((s) => s.bossAction === 'yawn_blocked').length;
    if (yawnHits >= 2) {
      causes.push('两轮第 2 槽后均未挡住【哈欠波】，气氛与倍率两次被重置回安静 ×1.0');
    } else if (yawnHits === 1 && yawnBlocked === 0) {
      causes.push('【哈欠波】打断了前两槽蓄好的气氛与倍率');
    } else if (yawnBlocked > 0) {
      causes.push('已用💧水瓶盾挡住哈欠波，但后半段输出或复发衔接仍略差一点');
    }
    const slot4 = result.formation[3];
    if (slot4 === 'story_03') {
      causes.push('水瓶盾若放在第 4 槽才挂出，只能挡第 2 轮哈欠波，第 1 轮已先被清零');
    }
    const missed06 = result.trace.some((s) => s.cardId === 'story_06' && !s.finisherDouble);
    if (missed06) {
      causes.push('「高光功能没了」未能在「刷屏 + ≥×1.5」时出招，爆发偏低');
    }
  }
  if (causes.length === 0) {
    causes.push('前后槽升温与倍率衔接未到峰值，爆发段倍率略低');
  }
  return `差 ${result.remainingHp} 点热度即可过关：${causes.slice(0, 2).join('；')}。`;
}
