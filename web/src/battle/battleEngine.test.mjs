import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_BATTLE_CARD_IDS,
  BATTLE_CARD_BY_ID,
  BATTLE_CARDS,
  BOSSES,
  DEFAULT_FORMATION_NIGHT1,
  INITIAL_POOL_IDS,
} from './battleData.ts';
import {
  applyRewardSwap,
  applyRewardUpgrade,
  completeBattlePlayback,
  createInitialRunState,
  getDanmakuForRound,
  getDefeatCausalDiagnosis,
  proceedToPostNight1Reward,
  retryCurrentNightPrep,
  returnToPostNight1RewardWithRollback,
  simulateBattle,
  startBattle,
  swapFormationSlots,
} from './battleEngine.ts';
import { TOY_CARD_BY_ID } from '../toy/toyData.ts';

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([arr[i], ...p]);
  }
  return out;
}

function combinations(arr, k) {
  const out = [];
  function dfs(start, cur) {
    if (cur.length === k) {
      out.push(cur.slice());
      return;
    }
    for (let i = start; i <= arr.length - (k - cur.length); i++) {
      cur.push(arr[i]);
      dfs(i + 1, cur);
      cur.pop();
    }
  }
  dfs(0, []);
  return out;
}

test('7-card battle dataset maps strictly by stable card ID with 5-7 char short names', () => {
  assert.equal(BATTLE_CARDS.length, 7);
  assert.deepEqual(ALL_BATTLE_CARD_IDS, [
    'story_01',
    'story_02',
    'story_03',
    'story_04',
    'story_05',
    'story_06',
    'story_07',
  ]);

  const expectedShortNames = {
    story_01: '脱口秀替人尴尬',
    story_03: '拧瓶盖当逗号',
    story_02: '聊八卦走神了',
    story_05: '3D排练硬假笑',
    story_04: '没听见再说一遍',
    story_06: '高光功能没了',
    story_07: '讲完卡组捡弹幕',
  };

  let totalDanmaku = 0;
  for (const id of ALL_BATTLE_CARD_IDS) {
    const card = BATTLE_CARD_BY_ID[id];
    const source = TOY_CARD_BY_ID[id];
    assert.ok(card && source, `Missing card ${id}`);
    assert.equal(card.shortName, expectedShortNames[id]);
    assert.ok(
      card.shortName.length >= 5 && card.shortName.length <= 7,
      `${id} shortName length must be 5..7, got "${card.shortName}" (${card.shortName.length})`
    );
    assert.equal(card.quote_id, source.quote_id);
    assert.equal(card.verbatim_quote, source.verbatim_quote);
    assert.equal(card.hms, source.hms);
    assert.equal(card.danmaku.length, 3);
    totalDanmaku += card.danmaku.length;

    const r1 = getDanmakuForRound(id, 1);
    const r2 = getDanmakuForRound(id, 2);
    assert.deepEqual(
      r1.map((d) => d.danmakuSourceId),
      [source.danmaku[0].danmakuSourceId, source.danmaku[1].danmakuSourceId]
    );
    assert.deepEqual(
      r2.map((d) => d.danmakuSourceId),
      [source.danmaku[2].danmakuSourceId, source.danmaku[0].danmakuSourceId]
    );
  }
  assert.equal(totalDanmaku, 21);

  const forbiddenNames = ['再说遍', '高光没'];
  for (const card of BATTLE_CARDS) {
    for (const bad of forbiddenNames) {
      assert.equal(card.shortName.includes(bad), false);
    }
  }
});

test('Boss 1 7-card first-slot matrix and Step 3 timing rules are exact', () => {
  const matrixExpectations = [
    {
      slot1: 'story_01',
      formation: ['story_01', 'story_02', 'story_04', 'story_06'],
      chilled: false,
      mainDmg: 34,
      moodAfter: 'warm',
      comboAfter: 1.5,
      queuedDmg: 0,
      queuedCombo: 0,
    },
    {
      slot1: 'story_03',
      formation: ['story_03', 'story_02', 'story_04', 'story_06'],
      chilled: false,
      mainDmg: 18,
      moodAfter: 'warm',
      comboAfter: 1.5,
      queuedDmg: 0,
      queuedCombo: 0,
    },
    {
      slot1: 'story_02',
      formation: ['story_02', 'story_01', 'story_04', 'story_06'],
      chilled: true,
      mainDmg: 9,
      moodAfter: 'quiet',
      comboAfter: 1.0,
      queuedDmg: 12,
      queuedCombo: 0,
    },
    {
      slot1: 'story_05',
      formation: ['story_05', 'story_01', 'story_04', 'story_06'],
      chilled: true,
      mainDmg: 10,
      moodAfter: 'quiet',
      comboAfter: 1.0,
      queuedDmg: 0,
      queuedCombo: 0,
    },
    {
      slot1: 'story_04',
      formation: ['story_04', 'story_01', 'story_02', 'story_06'],
      chilled: true,
      mainDmg: 7,
      moodAfter: 'quiet',
      comboAfter: 1.0,
      queuedDmg: 0,
      queuedCombo: 0,
    },
    {
      slot1: 'story_06',
      formation: ['story_06', 'story_01', 'story_02', 'story_04'],
      chilled: true,
      mainDmg: 11,
      moodAfter: 'quiet',
      comboAfter: 1.0,
      queuedDmg: 0,
      queuedCombo: 0,
    },
    {
      slot1: 'story_07',
      formation: ['story_07', 'story_01', 'story_02', 'story_06'],
      chilled: true,
      mainDmg: 10,
      moodAfter: 'quiet',
      comboAfter: 1.0,
      queuedDmg: 0,
      queuedCombo: 0,
    },
  ];

  for (const item of matrixExpectations) {
    const res = simulateBattle(item.formation, 'boss_cold');
    const r1s1 = res.trace[0];
    assert.equal(r1s1.cardId, item.slot1);
    assert.equal(r1s1.boss1ChillPenalty, item.chilled);
    assert.equal(r1s1.mainDmg, item.mainDmg);
    assert.equal(r1s1.barrageDmg, 0);
    assert.equal(r1s1.echoDmg, 0);
    assert.equal(r1s1.moodAfter, item.moodAfter);
    assert.equal(r1s1.comboAfter, item.comboAfter);
    assert.equal(r1s1.queuedNextDmg, item.queuedDmg);
    assert.equal(r1s1.queuedNextCombo, item.queuedCombo);
  }

  // Step 3 timing: story_06 in R2.S1 with hyped & >= 1.5x applies x2 FIRST then floor(x0.5) => 33,
  // and Step 1 consumes R1.S4's queued +12/+1.0x without Step 3 revoking it.
  {
    // story_06 at S1, story_07 at S3 pushes mood=hyped and combo=2.0 -> R2.S1 story_06 has hyped & 2.0:
    // round(22*2.0)=44 -> x2=88 -> floor(88*0.5)=44
    // And with R1.S4 story_01 (+0.5?) Wait: let's test R2.S1 combo=1.5 exactly -> 33!
    // Use ['story_06', 'story_03', 'story_07', 'story_02']:
    // S1 story_06: 11, quiet/1.0 -> S2 story_03: 18, warm/1.5, shield ->
    // Wait: let's build quiet->warm(+0.5=1.5)->hyped via story_02!
    // ['story_06', 'story_01', 'story_02', 'story_05'] -> wait: story_05 queues +1.0x so R2.S1 gets 2.5x!
    // What gets R2.S1 exact moodBefore='hyped', comboBefore=1.5? ['story_06', 'story_01', 'story_04', 'story_02']!
    // S1 story_06: quiet/1.0; S2 story_01: warm/1.5; S3 story_04: warm/1.5; S4 story_02: hyped/1.5 + queueNextDmg=12!
    // Wait: then R2.S1 receives consumedDmg=12 -> raw=22+12=34 -> round(34*1.5)=51 -> x2=102 -> floor(102*0.5)=51!
    // Let's also verify exact 33 with ['story_06', 'story_01', 'story_02', 'story_04']:
    // S1 story_06 (11), S2 story_01 (warm, 1.5), S3 story_02 (hyped, 1.5, +12), S4 story_04 (hyped, 1.5, consumes +12 -> 0 queued)!
    // Then R2.S1 story_06 has moodBefore='hyped', comboBefore=1.5, consumedDmg=0 => round(22*1.5)=33 -> x2=66 -> floor(66*0.5)=33!
    const exact33Res = simulateBattle(['story_06', 'story_01', 'story_02', 'story_04'], 'boss_cold');
    const r2s1 = exact33Res.trace.find((s) => s.round === 2 && s.slot === 1);
    assert.ok(r2s1);
    assert.equal(r2s1.moodBefore, 'hyped');
    assert.equal(r2s1.comboBefore, 1.5);
    assert.equal(r2s1.boss1ChillPenalty, true);
    assert.equal(r2s1.finisherDouble, true);
    assert.equal(r2s1.mainDmg, 33);

    // Step 1 + Step 3 cross-round conservation: story_02 in S4 -> R2.S1 consumes +12 BEFORE chill penalty
    const carryDmgRes = simulateBattle(['story_06', 'story_01', 'story_04', 'story_02'], 'boss_cold');
    const carryR2S1 = carryDmgRes.trace.find((s) => s.round === 2 && s.slot === 1);
    assert.equal(carryR2S1.consumedDmg, 12);
    assert.equal(carryR2S1.finisherDouble, true);
    assert.equal(carryR2S1.mainDmg, 51); // Math.floor(Math.round((22 + 12) * 1.5) * 2 * 0.5) = 51

    // Step 1 + Step 3 cross-round combo conservation: story_05 in S4 -> R2.S1 consumes +1.0x BEFORE chill penalty
    const carryComboRes = simulateBattle(['story_06', 'story_01', 'story_04', 'story_05'], 'boss_cold');
    const carryComboR2S1 = carryComboRes.trace.find((s) => s.round === 2 && s.slot === 1);
    assert.equal(carryComboR2S1.consumedCombo, 1.0);
    assert.equal(carryComboR2S1.comboBefore, 2.5);
    assert.equal(carryComboR2S1.boss1ChillPenalty, true);
    assert.equal(carryComboR2S1.finisherDouble, true);
    assert.equal(carryComboR2S1.mainDmg, 55); // Math.floor(Math.round(22 * 2.5) * 2 * 0.5) = 55
  }
});

test('Boss 2 Yawn Wave shield counter, cross-round shield, and queued buff preservation work cleanly', () => {
  // Unshielded S2 (story_02) queues +12 before Yawn Wave; Yawn Wave resets mood/combo to quiet/1.0
  // but MUST preserve queuedNextDmg=12 for S3!
  const unshielded = simulateBattle(['story_01', 'story_02', 'story_06', 'story_04'], 'boss_sleep');
  const s2 = unshielded.trace[1];
  const s3 = unshielded.trace[2];
  assert.equal(s2.bossAction, 'yawn_hit');
  assert.equal(s2.moodAfter, 'quiet');
  assert.equal(s2.comboAfter, 1.0);
  assert.equal(s2.queuedNextDmg, 12);
  assert.equal(s3.consumedDmg, 12);
  assert.equal(s3.mainDmg, 34); // 22 + 12 at quiet/1.0

  // Cross-round shield: story_03 at Slot 4 in R1 grants shield that survives into R2.S2 yawn!
  const crossShield = simulateBattle(['story_01', 'story_02', 'story_06', 'story_03'], 'boss_sleep');
  const r1s4 = crossShield.trace[3];
  const r2s2 = crossShield.trace[5];
  assert.equal(r1s4.shieldAfter, true);
  assert.equal(crossShield.trace[4].shieldAfter, true);
  assert.equal(r2s2.bossAction, 'yawn_blocked');
  assert.equal(r2s2.shieldAfter, false);
});

test('All 9 frozen v4.1 benchmark formations match exact totals and end slots', () => {
  const benchmarks = [
    {
      name: 'B1-1',
      formation: ['story_02', 'story_06', 'story_04', 'story_01'],
      bossId: 'boss_cold',
      upgraded: null,
      win: false,
      totalDamage: 261,
      remainingHp: 39,
      endRound: 2,
      endSlot: 4,
    },
    {
      name: 'B1-2',
      formation: ['story_01', 'story_02', 'story_06', 'story_04'],
      bossId: 'boss_cold',
      upgraded: null,
      win: true,
      round1Damage: 217,
      totalDamage: 376,
      remainingHp: 0,
      endRound: 2,
      endSlot: 3,
    },
    {
      name: 'B1-3',
      formation: ['story_01', 'story_05', 'story_02', 'story_06'],
      bossId: 'boss_cold',
      upgraded: null,
      win: true,
      round1Damage: 279,
      totalDamage: 329,
      remainingHp: 0,
      endRound: 2,
      endSlot: 1,
    },
    {
      name: 'B2-1',
      formation: ['story_01', 'story_02', 'story_06', 'story_04'],
      bossId: 'boss_sleep',
      upgraded: null,
      win: false,
      totalDamage: 262,
      remainingHp: 98,
      endRound: 2,
      endSlot: 4,
    },
    {
      name: 'B2-2',
      formation: ['story_01', 'story_02', 'story_06', 'story_03'],
      bossId: 'boss_sleep',
      upgraded: null,
      win: false,
      totalDamage: 342,
      remainingHp: 18,
      endRound: 2,
      endSlot: 4,
    },
    {
      name: 'B2-3',
      formation: ['story_03', 'story_02', 'story_06', 'story_04'],
      bossId: 'boss_sleep',
      upgraded: null,
      win: true,
      totalDamage: 495,
      remainingHp: 0,
      endRound: 2,
      endSlot: 3,
    },
    {
      name: 'B2-4',
      formation: ['story_05', 'story_06', 'story_01', 'story_04'],
      bossId: 'boss_sleep',
      upgraded: null,
      win: true,
      totalDamage: 374,
      remainingHp: 0,
      endRound: 2,
      endSlot: 4,
    },
    {
      name: 'B2-5',
      formation: ['story_01', 'story_04', 'story_07', 'story_06'],
      bossId: 'boss_sleep',
      upgraded: null,
      win: true,
      totalDamage: 433,
      remainingHp: 0,
      endRound: 2,
      endSlot: 4,
    },
    {
      name: 'B2-6',
      formation: ['story_02', 'story_06', 'story_01', 'story_04'],
      bossId: 'boss_sleep',
      upgraded: 'story_01',
      win: true,
      totalDamage: 381,
      remainingHp: 0,
      endRound: 2,
      endSlot: 4,
    },
  ];

  for (const b of benchmarks) {
    const res = simulateBattle(b.formation, b.bossId, b.upgraded);
    assert.equal(res.win, b.win, `${b.name} win mismatch`);
    assert.equal(res.totalDamage, b.totalDamage, `${b.name} totalDamage mismatch`);
    assert.equal(res.remainingHp, b.remainingHp, `${b.name} remainingHp mismatch`);
    assert.equal(res.endRound, b.endRound, `${b.name} endRound mismatch`);
    assert.equal(res.endSlot, b.endSlot, `${b.name} endSlot mismatch`);
    if (b.round1Damage !== undefined) {
      assert.equal(res.round1Damage, b.round1Damage, `${b.name} round1Damage mismatch`);
    }

    // Echo retrigger events must carry 0 danmaku
    for (const ev of res.events) {
      if (ev.type === 'echo_retrigger') {
        assert.deepEqual(ev.danmaku, []);
      }
      if (ev.type === 'danmaku_burst') {
        assert.equal(ev.danmaku.length, 2);
      }
    }
  }
});

test('Full enumeration counts match v4.1 math audit report 100%', () => {
  const defaultHand = ['story_01', 'story_02', 'story_04', 'story_06'];

  // Scope A: Night 1 reachable (24)
  const n1Reachable = permutations(defaultHand).map((p) => simulateBattle(p, 'boss_cold'));
  assert.equal(n1Reachable.filter((r) => r.win).length, 7);
  assert.equal(n1Reachable.filter((r) => r.round1Damage >= BOSSES.boss_cold.maxHp).length, 0);
  assert.equal(
    Math.max(...n1Reachable.map((r) => r.round1Damage)),
    217
  );

  // Scope B: Boss 1 all 7-card theoretical P(7,4) = 840
  const n1Theo = [];
  for (const combo4 of combinations(ALL_BATTLE_CARD_IDS, 4)) {
    for (const p of permutations(combo4)) {
      n1Theo.push(simulateBattle(p, 'boss_cold'));
    }
  }
  assert.equal(n1Theo.length, 840);
  assert.equal(n1Theo.filter((r) => r.win).length, 471);
  assert.equal(n1Theo.filter((r) => r.round1Damage >= BOSSES.boss_cold.maxHp).length, 0);
  assert.equal(
    Math.max(...n1Theo.map((r) => r.round1Damage)),
    279
  );

  // Scope C0: Night 2 no-reward (24)
  const n2NoReward = permutations(defaultHand).map((p) => simulateBattle(p, 'boss_sleep'));
  assert.equal(n2NoReward.filter((r) => r.win).length, 0);

  // Scope C1: Night 2 +6 upgrade (96)
  const n2Upgrade = [];
  for (const upg of defaultHand) {
    for (const p of permutations(defaultHand)) {
      n2Upgrade.push(simulateBattle(p, 'boss_sleep', upg));
    }
  }
  assert.equal(n2Upgrade.length, 96);
  assert.equal(n2Upgrade.filter((r) => r.win).length, 5);
  assert.equal(n2Upgrade.filter((r) => r.round1Damage >= BOSSES.boss_sleep.maxHp).length, 0);

  // Scope C2: Night 2 4+3 swap (288: story_03=35/96, story_05=21/96, story_07=19/96)
  const swapWinsByPool = {};
  const swapAll = [];
  for (const poolId of INITIAL_POOL_IDS) {
    const runs = [];
    for (let i = 0; i < defaultHand.length; i++) {
      const deck = defaultHand.slice();
      deck[i] = poolId;
      for (const p of permutations(deck)) {
        runs.push(simulateBattle(p, 'boss_sleep'));
      }
    }
    swapWinsByPool[poolId] = runs.filter((r) => r.win).length;
    swapAll.push(...runs);
  }
  assert.equal(swapAll.length, 288);
  assert.deepEqual(swapWinsByPool, { story_03: 35, story_05: 21, story_07: 19 });
  assert.equal(swapAll.filter((r) => r.win).length, 75);
  assert.equal(swapAll.filter((r) => r.round1Damage >= BOSSES.boss_sleep.maxHp).length, 0);
  assert.equal(
    Math.max(...swapAll.map((r) => r.round1Damage)),
    253
  );
});

test('State machine, retry isolation, Night 1 snapshot atomic rollback, and anti-stacking hold', () => {
  let s = createInitialRunState();
  assert.equal(s.phase, 'prep_night1');
  assert.deepEqual(s.formation, DEFAULT_FORMATION_NIGHT1);
  assert.deepEqual(s.pool, INITIAL_POOL_IDS);

  // Night 1 blocks reward/swap
  assert.throws(() => applyRewardSwap(s, 'story_03', 0));
  assert.throws(() => applyRewardUpgrade(s, 'story_01'));

  // Run default suboptimal Night 1 formation -> lose cleanly with diagnosis
  s = startBattle(s);
  assert.equal(s.lastResult?.win, false);
  assert.equal(s.lastResult?.totalDamage, 261);
  const diag = getDefeatCausalDiagnosis(s.lastResult);
  assert.ok(diag.includes('开场冷气压') && diag.includes('39'));
  s = completeBattlePlayback(s);
  assert.equal(s.phase, 'night1_defeat');

  // Retry prep -> reorder to B1-2 ['story_01', 'story_02', 'story_06', 'story_04'] -> win Night 1
  s = retryCurrentNightPrep(s);
  assert.equal(s.phase, 'prep_night1');
  assert.equal(s.lastResult, null);
  s = swapFormationSlots(s, 0, 3); // [01, 06, 04, 02]
  s = swapFormationSlots(s, 1, 3); // [01, 02, 04, 06]
  s = swapFormationSlots(s, 2, 3); // [01, 02, 06, 04]
  assert.deepEqual(s.formation, ['story_01', 'story_02', 'story_06', 'story_04']);

  s = startBattle(s);
  assert.equal(s.lastResult?.win, true);
  s = completeBattlePlayback(s);
  assert.equal(s.phase, 'night1_victory');
  assert.deepEqual(s.night1PostVictorySnapshot, {
    formation: ['story_01', 'story_02', 'story_06', 'story_04'],
    pool: ['story_03', 'story_05', 'story_07'],
    upgradedCardId: null,
  });

  s = proceedToPostNight1Reward(s);
  assert.equal(s.phase, 'post_night1_reward');

  // Cycle 1: choose swap story_05 for story_01 -> lose Night 2 intentionally -> rollback
  s = applyRewardSwap(s, 'story_05', 0); // [05, 02, 06, 04], pool [03, 01, 07]
  assert.equal(s.phase, 'prep_night2');
  assert.equal(s.upgradedCardId, null);
  s = startBattle(s);
  assert.equal(s.lastResult?.win, false);
  s = completeBattlePlayback(s);
  assert.equal(s.phase, 'night2_defeat');

  s = returnToPostNight1RewardWithRollback(s);
  assert.equal(s.phase, 'post_night1_reward');
  assert.deepEqual(s.formation, ['story_01', 'story_02', 'story_06', 'story_04']);
  assert.deepEqual(s.pool, ['story_03', 'story_05', 'story_07']);
  assert.equal(s.upgradedCardId, null);

  // Cycle 2: choose upgrade story_06 -> assert pool NOT stacked with swap -> lose Night 2 -> rollback
  s = applyRewardUpgrade(s, 'story_06');
  assert.equal(s.phase, 'prep_night2');
  assert.equal(s.upgradedCardId, 'story_06');
  assert.deepEqual(s.formation, ['story_01', 'story_02', 'story_06', 'story_04']);
  assert.deepEqual(s.pool, ['story_03', 'story_05', 'story_07']);

  s = startBattle(s);
  assert.equal(s.lastResult?.win, false);
  s = completeBattlePlayback(s);
  assert.equal(s.phase, 'night2_defeat');

  s = returnToPostNight1RewardWithRollback(s);
  assert.equal(s.upgradedCardId, null);
  assert.deepEqual(s.formation, ['story_01', 'story_02', 'story_06', 'story_04']);
  assert.deepEqual(s.pool, ['story_03', 'story_05', 'story_07']);

  // Cycle 3: swap story_03 in for story_01 -> ZERO lingering +6 upgrade, B2-3 wins Night 2!
  s = applyRewardSwap(s, 'story_03', 0);
  assert.equal(s.upgradedCardId, null);
  assert.deepEqual(s.formation, ['story_03', 'story_02', 'story_06', 'story_04']);
  assert.deepEqual(s.pool, ['story_01', 'story_05', 'story_07']);

  s = startBattle(s);
  assert.equal(s.lastResult?.win, true);
  assert.equal(s.lastResult?.totalDamage, 495);
  s = completeBattlePlayback(s);
  assert.equal(s.phase, 'final_victory');
});
