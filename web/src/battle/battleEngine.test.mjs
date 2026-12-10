import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ALL_BATTLE_CARD_IDS,
  ALL_DEVICE_IDS,
  BASE_4_CARDS,
  BATTLE_CARD_BY_ID,
  BATTLE_CARDS,
  BOSSES,
  STARTER_PACKS,
} from './battleData.ts';
import {
  getDanmakuForRound,
  getDefeatCausalDiagnosis,
  simulateBattle,
} from './battleEngine.ts';
import {
  applyDraftReward,
  chooseStarterPack,
  completeNightBattle,
  createNewRun,
  createSeededPrng,
  enterPostNightDraft,
  restartSameSeed,
  retryNightPrep,
  rollbackToPreviousDraft,
  rollCardOffers,
  startNightBattle,
  swapRunSlots,
} from './battleRun.ts';

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([arr[i], ...p]);
  }
  return out;
}

test('20 cards, 60 unique XML danmaku, O6 permissions, and 4 starter packs are exact', () => {
  assert.equal(BATTLE_CARDS.length, 20);
  assert.equal(ALL_BATTLE_CARD_IDS.length, 20);
  assert.equal(new Set(ALL_BATTLE_CARD_IDS).size, 20);
  assert.equal(ALL_DEVICE_IDS.length, 6);
  assert.deepEqual(BASE_4_CARDS, ['story_08', 'story_04', 'story_02', 'story_01']);

  assert.equal(BATTLE_CARD_BY_ID.story_08.quote_id, 'q_c03');
  assert.equal(BATTLE_CARD_BY_ID.story_08.shortName, '冬季特卖买点啥');
  assert.equal(BATTLE_CARD_BY_ID.story_19.quote_id, 'q_c12');
  assert.equal(BATTLE_CARD_BY_ID.story_19.shortName, '丢人当节目效果');

  assert.deepEqual(STARTER_PACKS.pack_barrage.addCards, ['story_09', 'story_10']);
  assert.deepEqual(STARTER_PACKS.pack_echo.addCards, ['story_12', 'story_13']);
  assert.deepEqual(STARTER_PACKS.pack_amp.addCards, ['story_05', 'story_06']);
  assert.deepEqual(STARTER_PACKS.pack_guard.addCards, ['story_03', 'story_18']);

  const xmlIds = new Set();
  const forbiddenNames = ['再说遍', '高光没'];
  for (const id of ALL_BATTLE_CARD_IDS) {
    const c = BATTLE_CARD_BY_ID[id];
    assert.ok(c, `Missing card ${id}`);
    assert.ok(
      c.shortName.length >= 5 && c.shortName.length <= 8,
      `Card ${id} shortName length invalid: "${c.shortName}" (${c.shortName.length})`
    );
    for (const bad of forbiddenNames) {
      assert.equal(c.shortName.includes(bad), false);
    }
    assert.equal(c.allow_bilibili_jump, true);
    assert.equal(c.askbox_state, 'streamer_self_statement');
    assert.equal(c.danmaku.length, 3);
    for (const dm of c.danmaku) {
      assert.equal(xmlIds.has(dm.danmakuSourceId), false, `Duplicate XML ID: ${dm.danmakuSourceId}`);
      xmlIds.add(dm.danmakuSourceId);
    }
    const r1 = getDanmakuForRound(id, 1);
    const r2 = getDanmakuForRound(id, 2);
    assert.deepEqual(
      r1.map((x) => x.danmakuSourceId),
      [c.danmaku[0].danmakuSourceId, c.danmaku[1].danmakuSourceId]
    );
    assert.deepEqual(
      r2.map((x) => x.danmakuSourceId),
      [c.danmaku[2].danmakuSourceId, c.danmaku[0].danmakuSourceId]
    );
  }
  assert.equal(xmlIds.size, 60);
});

test('Golden T3-1..T3-5 match v4.2_battle_math_audit.json 100% including P0-4 trace closure', () => {
  const goldens = [
    {
      code: 'T3-1',
      devices: ['dev_01', 'dev_06'],
      formation: ['story_10', 'story_08', 'story_09', 'story_11', 'story_07', 'story_04'],
      totalDmg: 813,
      cardSum: 813,
      bossEvSum: 0,
      killRound: 2,
      killSlot: 4,
      dmgByType: {
        normal_main: 237,
        barrage_hit: 531,
        echo_hit: 45,
        echo_finisher: 0,
        amp_highlight: 0,
        guard_pierce: 0,
        guard_reflect: 0,
        guard_burst: 0,
      },
    },
    {
      code: 'T3-2',
      devices: ['dev_02', 'dev_05'],
      formation: ['story_12', 'story_04', 'story_13', 'story_15', 'story_14', 'story_02'],
      totalDmg: 926,
      cardSum: 926,
      bossEvSum: 0,
      killRound: 2,
      killSlot: 4,
      dmgByType: {
        normal_main: 280,
        barrage_hit: 78,
        echo_hit: 370,
        echo_finisher: 198,
        amp_highlight: 0,
        guard_pierce: 0,
        guard_reflect: 0,
        guard_burst: 0,
      },
    },
    {
      code: 'T3-3',
      devices: ['dev_03', 'dev_06'],
      formation: ['story_16', 'story_01', 'story_05', 'story_06', 'story_02', 'story_17'],
      totalDmg: 810,
      cardSum: 810,
      bossEvSum: 0,
      killRound: 2,
      killSlot: 4,
      dmgByType: {
        normal_main: 435,
        barrage_hit: 0,
        echo_hit: 0,
        echo_finisher: 0,
        amp_highlight: 375,
        guard_pierce: 0,
        guard_reflect: 0,
        guard_burst: 0,
      },
    },
    {
      code: 'T3-4',
      devices: ['dev_04', 'dev_06'],
      formation: ['story_01', 'story_03', 'story_18', 'story_20', 'story_19', 'story_04'],
      totalDmg: 831,
      cardSum: 726,
      bossEvSum: 105,
      killRound: 2,
      killSlot: 4,
      dmgByType: {
        normal_main: 280,
        barrage_hit: 0,
        echo_hit: 40,
        echo_finisher: 0,
        amp_highlight: 0,
        guard_pierce: 112,
        guard_reflect: 195,
        guard_burst: 204,
      },
    },
    {
      code: 'T3-5',
      devices: ['dev_02', 'dev_01'],
      formation: ['story_12', 'story_04', 'story_10', 'story_11', 'story_13', 'story_08'],
      totalDmg: 872,
      cardSum: 872,
      bossEvSum: 0,
      killRound: 2,
      killSlot: 5,
      dmgByType: {
        normal_main: 256,
        barrage_hit: 346,
        echo_hit: 270,
        echo_finisher: 0,
        amp_highlight: 0,
        guard_pierce: 0,
        guard_reflect: 0,
        guard_burst: 0,
      },
    },
  ];

  for (const g of goldens) {
    const res = simulateBattle({
      formation: g.formation,
      bossId: 'boss_3',
      devices: g.devices,
    });
    assert.equal(res.win, true, `${g.code} should win`);
    assert.equal(res.remainingHp, 0, `${g.code} remainingHp`);
    assert.equal(res.totalDmg, g.totalDmg, `${g.code} totalDmg`);
    assert.equal(res.killRound, g.killRound, `${g.code} killRound`);
    assert.equal(res.killSlot, g.killSlot, `${g.code} killSlot`);
    assert.deepEqual(res.dmgByType, g.dmgByType, `${g.code} dmgByType`);
    assert.ok(res.maxEchoDepthObserved <= 1, `${g.code} echoDepth`);

    // P0-4 trace arithmetic closure
    const sumCard = res.trace.reduce((s, x) => s + x.cardDamage, 0);
    const sumBossEv = res.trace.reduce((s, x) => s + x.bossEventDamage, 0);
    const sumSlotTotal = res.trace.reduce((s, x) => s + x.slotTotalDamage, 0);
    const sumR1 = res.trace.filter((x) => x.round === 1).reduce((s, x) => s + x.slotTotalDamage, 0);
    const sumR2 = res.trace.filter((x) => x.round === 2).reduce((s, x) => s + x.slotTotalDamage, 0);
    assert.equal(sumCard, g.cardSum, `${g.code} cardDamage sum`);
    assert.equal(sumBossEv, g.bossEvSum, `${g.code} bossEventDamage sum`);
    assert.equal(sumSlotTotal, g.totalDmg, `${g.code} slotTotalDamage sum`);
    assert.equal(sumR1, res.round1Dmg, `${g.code} round1Dmg closure`);
    assert.equal(sumR2, res.round2Dmg, `${g.code} round2Dmg closure`);
    for (const row of res.trace) {
      assert.equal(row.cardDamage, row.mainDealt + row.extraDmg);
      assert.equal(row.slotTotalDamage, row.cardDamage + row.bossEventDamage);
    }

    // Echo events must carry 0 danmaku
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

test('Boss shield block covers all 4 combinations (0 / 45 / 15 / 60) and P0-1 lethal stop', () => {
  // 1) No story_19, no dev_04 -> 0 reflect
  const c0 = simulateBattle({
    formation: ['story_03', 'story_08', 'story_09', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: [],
  });
  assert.equal(c0.trace[2].bossEventDamage, 0);
  assert.equal(c0.dmgByType.guard_reflect, 0);
  assert.equal(c0.trace[2].comboAfter, 2.0); // 1.0 + 0.5(story_03) + 0.5(shield block)

  // 2) story_19 present, no dev_04 -> 45 reflect
  const c45 = simulateBattle({
    formation: ['story_03', 'story_19', 'story_09', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: [],
  });
  assert.equal(c45.trace[2].bossEventDamage, 45);
  assert.equal(c45.dmgByType.guard_reflect, 90); // 45 in R1.S3 + 45 in R2.S3

  // 3) no story_19, dev_04 equipped -> 15 reflect
  const c15 = simulateBattle({
    formation: ['story_03', 'story_08', 'story_09', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: ['dev_04'],
  });
  assert.equal(c15.trace[2].bossEventDamage, 15);
  assert.equal(c15.dmgByType.guard_reflect, 30); // 15 in R1.S3 + 15 in R2.S3

  // 4) Both story_19 & dev_04 -> 60 reflect at Boss 2 S3 and Boss 3A S4
  const c60B2 = simulateBattle({
    formation: ['story_03', 'story_19', 'story_09', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: ['dev_04'],
  });
  assert.equal(c60B2.trace[2].bossEventDamage, 60);
  const c60B3 = simulateBattle({
    formation: ['story_03', 'story_19', 'story_09', 'story_08', 'story_02', 'story_06'],
    bossId: 'boss_3',
    devices: ['dev_04'],
  });
  assert.equal(c60B3.trace[3].bossEventDamage, 60);

  // P0-1 lethal stop during Boss shield block: if story_19's 45 kills Boss, dev_04 (+15) & +0.5x combo MUST be skipped!
  const probe = simulateBattle({
    formation: ['story_03', 'story_19', 'story_08', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: ['dev_04'],
  });
  const dmgBeforeS3Event =
    probe.trace[0].slotTotalDamage + probe.trace[1].slotTotalDamage + probe.trace[2].cardDamage;
  const comboBeforeBlock = probe.trace[1].comboAfter; // story_08 skipped quiet check so combo stays 1.5
  const lethalOn45 = simulateBattle({
    formation: ['story_03', 'story_19', 'story_08', 'story_04', 'story_02', 'story_06'],
    bossId: 'boss_2',
    devices: ['dev_04'],
    overrideBossHp: dmgBeforeS3Event + 20, // 45 kills Boss!
  });
  assert.equal(lethalOn45.win, true);
  assert.equal(lethalOn45.killRound, 1);
  assert.equal(lethalOn45.killSlot, 3);
  assert.equal(lethalOn45.trace[2].bossEventDamage, 45); // only 45, dev_04's 15 skipped!
  assert.equal(lethalOn45.finalState.combo, comboBeforeBlock); // +0.5x skipped!
});

test('P0-1 mid-batch lethal, P0-3 carryCombo*0.5, P1-4 dev_02->dev_01, dev_06 4+2 vs junk, and Boss 3A armor hold', () => {
  // P0-1 mid-batch lethal on story_11 with dev_01
  const probe = simulateBattle({
    formation: ['story_08', 'story_09', 'story_11', 'story_04', 'story_02', 'story_01'],
    bossId: 'boss_1',
    devices: ['dev_01'],
  });
  const s1s2 = probe.trace[0].slotTotalDamage + probe.trace[1].slotTotalDamage;
  const s3Main = probe.trace[2].mainDealt;
  const midKill = simulateBattle({
    formation: ['story_08', 'story_09', 'story_11', 'story_04', 'story_02', 'story_01'],
    bossId: 'boss_1',
    devices: ['dev_01'],
    overrideBossHp: s1s2 + s3Main + 5,
  });
  assert.equal(midKill.win, true);
  assert.equal(midKill.finalState.barrageHits, 4); // shot 2 stopped cleanly
  assert.equal(midKill.finalState.mood, 'warm'); // dev_01 did NOT push warm->hyped after lethal

  // P0-3 Boss 2 unshielded Yawn Wave halves carryCombo (0.5 -> 0.25) and keeps carryDmg
  const yawnCarry = simulateBattle({
    formation: ['story_08', 'story_05', 'story_02', 'story_04', 'story_09', 'story_06'],
    bossId: 'boss_2',
    devices: [],
  });
  assert.equal(yawnCarry.trace[3].effCombo, 1.25);
  assert.equal(yawnCarry.trace[3].carryDmgBefore, 5);

  // P1-4 dev_02 echo barrage immediately increments barrageHits to 4 and advances mood via dev_01
  // story_08 (1 hit) + story_09 (2 hits) => 3 hits, mood='warm'; story_04 (dev_02 adds 1 hit) => 4 hits => mood='hyped' immediately!
  const dev02Bridge = simulateBattle({
    formation: ['story_08', 'story_09', 'story_04', 'story_12', 'story_02', 'story_06'],
    bossId: 'boss_1',
    devices: ['dev_01', 'dev_02'],
  });
  assert.equal(dev02Bridge.trace[2].barrageHits, 4);
  assert.equal(dev02Bridge.trace[2].moodAfter, 'hyped');

  // dev_06 4+2 dual trigger (+4 base then S6 x1.25) vs 2+2+1+1 junk (0 trigger)
  const dev06FourTwo = simulateBattle({
    formation: ['story_08', 'story_09', 'story_10', 'story_07', 'story_04', 'story_12'], // 4 barrage + 2 echo
    bossId: 'boss_3',
    devices: ['dev_06'],
  });
  // S6 is story_12 (baseDmg 24 + dev_06 mix +4 = 28) at slot 6 with x1.25 mono -> check S6 math > base 24
  const s6 = dev06FourTwo.trace[5];
  assert.equal(s6.mainDealt, Math.round(Math.round(28 * s6.effCombo * 1.25) * 0.7));

  const dev06Junk = simulateBattle({
    formation: ['story_08', 'story_09', 'story_04', 'story_12', 'story_02', 'story_01'], // 2+2+1+1 (3+ archetypes)
    bossId: 'boss_3',
    devices: ['dev_06'],
  });
  // S6 is story_01 (baseDmg 18, no +4 dev_06, no x1.25 dev_06) receiving carryDmg=5 from S5 story_02 -> (18+5)*1.5=35 -> *0.7=25
  assert.equal(dev06Junk.trace[5].mainDealt, 25);

  // story_20 burst + dev_04 never triggers story_19 reflect; Boss 3A armor shatter event emitted once
  const armorShatterTest = simulateBattle({
    formation: ['story_01', 'story_03', 'story_18', 'story_20', 'story_19', 'story_04'],
    bossId: 'boss_3',
    devices: ['dev_04', 'dev_06'],
  });
  assert.equal(
    armorShatterTest.events.filter((e) => e.type === 'armor_shatter').length,
    1
  );
  assert.ok(armorShatterTest.armorMitigatedTotal > 0);
  const diag = getDefeatCausalDiagnosis(yawnCarry);
  assert.ok(diag.includes(`差 ${yawnCarry.remainingHp} 点热度`));
});

test('All 4 starter packs Night 1 720-permutation win rates match design audit exactly (0 R1 kills)', () => {
  const expected = {
    pack_barrage: { wins: 402, winRate: 55.8 },
    pack_echo: { wins: 254, winRate: 35.3 },
    pack_amp: { wins: 353, winRate: 49.0 },
    pack_guard: { wins: 266, winRate: 36.9 },
  };

  for (const [packId, exp] of Object.entries(expected)) {
    const cards6 = [...BASE_4_CARDS, ...STARTER_PACKS[packId].addCards];
    const perms = permutations(cards6);
    assert.equal(perms.length, 720);
    let wins = 0;
    let r1Kills = 0;
    for (const p of perms) {
      const r = simulateBattle({ formation: p, bossId: 'boss_1' });
      if (r.win) wins += 1;
      if (r.round1Kill) r1Kills += 1;
    }
    const rate = Number(((wins / 720) * 100).toFixed(1));
    assert.equal(wins, exp.wins, `${packId} wins`);
    assert.equal(rate, exp.winRate, `${packId} winRate`);
    assert.equal(r1Kills, 0, `${packId} r1Kills`);
  }
});

test('Mulberry32 Seed, Smart Draft (single-peak 0 PRNG vs tie 1 PRNG), P1-2 swap clear, and dual snapshot rollback hold', () => {
  // 1) Same seed produces identical offers
  const rA = createNewRun(202612);
  const rB = createNewRun(202612);
  assert.equal(rA.seed, rB.seed);
  assert.deepEqual(rA.packOffers, rB.packOffers);

  // 2) Smart Draft Round 4 contract:
  // Single peak formation (3 barrage + 1 echo + 1 amp + 1 guard -> 14 unowned: 2 sameArch, 12 other)
  // Expected PRNG calls: 0 for dominantArch + (2-1)=1 shuffle(same) + (12-1)=11 shuffle(other) + (13-1)=12 shuffle(remainder) = 24
  const singlePeakForm = ['story_08', 'story_09', 'story_10', 'story_04', 'story_02', 'story_01'];
  const pSingle = createSeededPrng(777);
  const singleRes = rollCardOffers(singlePeakForm, pSingle);
  assert.equal(singleRes.dominantArch, 'barrage');
  assert.equal(pSingle.getCursor(), 24);
  assert.ok(singleRes.offers.some((id) => BATTLE_CARD_BY_ID[id].archetype === 'barrage'));

  // Tie formation (2 barrage + 2 echo + 1 amp + 1 guard -> 14 unowned: 3 sameArch, 11 other)
  // Expected PRNG calls: 1 for tie-break + (3-1)=2 + (11-1)=10 + (13-1)=12 = 25
  const tieForm = ['story_08', 'story_09', 'story_04', 'story_12', 'story_02', 'story_01'];
  const pTie = createSeededPrng(777);
  const tieRes = rollCardOffers(tieForm, pTie);
  assert.ok(['barrage', 'echo'].includes(tieRes.dominantArch));
  assert.equal(pTie.getCursor(), 25);

  // 3) Full 3-night run with Night 2 rollback AND Night 3 rollback + P1-2 upgrade cleanup
  // Find a seed that offers pack_barrage or pick packOffers[0]
  let run = createNewRun(202612);
  const pack0 = run.packOffers[0];
  run = chooseStarterPack(run, pack0);
  assert.equal(run.phase, 'prep_night1');

  // Force a Night 1 win by swapping to a known winning permutation for that pack
  const winningN1 = {
    pack_barrage: ['story_01', 'story_10', 'story_02', 'story_04', 'story_09', 'story_08'],
    pack_echo: ['story_12', 'story_04', 'story_13', 'story_02', 'story_08', 'story_01'],
    pack_amp: ['story_08', 'story_05', 'story_02', 'story_06', 'story_04', 'story_01'],
    pack_guard: ['story_01', 'story_02', 'story_04', 'story_03', 'story_18', 'story_08'],
  }[pack0];
  for (let idx = 0; idx < 6; idx++) {
    const curIdx = run.formation.indexOf(winningN1[idx]);
    run = swapRunSlots(run, idx, curIdx);
  }
  assert.deepEqual(run.formation, winningN1);
  run = startNightBattle(run);
  assert.equal(run.lastResult?.win, true);
  run = completeNightBattle(run);
  assert.equal(run.phase, 'night1_victory');
  assert.ok(run.night1Snapshot);

  // Enter post_night1_draft -> apply upgrade on slot 5 card + device 0
  run = enterPostNightDraft(run);
  const firstOffers = run.draftOffers;
  assert.ok(firstOffers);
  const upgCard = run.formation[5];
  const dev0 = firstOffers.deviceOffers[0];
  run = applyDraftReward(run, {
    cardChoice: { kind: 'upgrade', cardId: upgCard },
    deviceId: dev0,
  });
  assert.equal(run.phase, 'prep_night2');
  assert.equal(run.upgrades[upgCard], 1);
  assert.deepEqual(run.devices, [dev0]);

  // Unconditionally find a losing ordering on Boss 2 -> trigger Night 1 snapshot atomic rollback
  let losingN2 = null;
  for (const p of permutations(run.formation)) {
    const cand = simulateBattle({
      formation: p,
      bossId: 'boss_2',
      devices: run.devices,
      upgrades: run.upgrades,
    });
    if (!cand.win) {
      losingN2 = p;
      break;
    }
  }
  assert.ok(losingN2, 'Expected a losing permutation for Night 2 defeat test');
  for (let i = 0; i < 6; i++) {
    const ci = run.formation.indexOf(losingN2[i]);
    run = swapRunSlots(run, i, ci);
  }
  run = startNightBattle(run);
  run = completeNightBattle(run);
  assert.equal(run.phase, 'night2_defeat');
  run = rollbackToPreviousDraft(run);
  assert.equal(run.phase, 'post_night1_draft');
  // Zero lingering upgrade/device stacking & identical Seed offers!
  assert.deepEqual(run.upgrades, {});
  assert.deepEqual(run.devices, []);
  assert.deepEqual(run.draftOffers, firstOffers);

  // Re-draft cleanly: upgrade upgCard -> beat Night 2 -> enter post_night2_draft -> swap out upgCard -> assert P1-2 deleted upgrades[upgCard]!
  run = applyDraftReward(run, {
    cardChoice: { kind: 'upgrade', cardId: upgCard },
    deviceId: dev0,
  });
  // Find best ordering for Night 2 and clear it
  let bestN2 = run.formation;
  let bestRes = simulateBattle({
    formation: bestN2,
    bossId: 'boss_2',
    devices: run.devices,
    upgrades: run.upgrades,
  });
  if (!bestRes.win) {
    for (const p of permutations(run.formation)) {
      const cand = simulateBattle({
        formation: p,
        bossId: 'boss_2',
        devices: run.devices,
        upgrades: run.upgrades,
      });
      if (cand.win) {
        bestN2 = p;
        break;
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const ci = run.formation.indexOf(bestN2[i]);
    run = swapRunSlots(run, i, ci);
  }
  run = startNightBattle(run);
  assert.equal(run.lastResult?.win, true);
  run = completeNightBattle(run);
  assert.equal(run.phase, 'night2_victory');
  assert.ok(run.night2Snapshot);

  // Enter post_night2_draft -> swap out upgCard -> P1-2 must clear upgrades[upgCard]!
  run = enterPostNightDraft(run);
  const offers2 = run.draftOffers;
  assert.ok(offers2);
  const upgSlot = run.formation.indexOf(upgCard);
  const newCard = offers2.cardOffers[0];
  const dev1 = offers2.deviceOffers[0];
  run = applyDraftReward(run, {
    cardChoice: { kind: 'swap', cardId: newCard, replaceSlotIndex: upgSlot },
    deviceId: dev1,
  });
  assert.equal(run.phase, 'prep_night3');
  assert.equal(run.upgrades[upgCard], undefined); // P1-2 verified!
  assert.equal(run.formation.includes(upgCard), false);
  assert.equal(run.devices.length, 2);

  // Unconditionally find a losing ordering on Boss 3A -> rollbackToPreviousDraft restores night2Snapshot cleanly with upgrades[upgCard]===1 and devices===[dev0]!
  let losingN3 = null;
  for (const p of permutations(run.formation)) {
    const cand = simulateBattle({
      formation: p,
      bossId: 'boss_3',
      devices: run.devices,
      upgrades: run.upgrades,
    });
    if (!cand.win) {
      losingN3 = p;
      break;
    }
  }
  assert.ok(losingN3, 'Expected a losing permutation for Night 3 defeat test');
  for (let i = 0; i < 6; i++) {
    const ci = run.formation.indexOf(losingN3[i]);
    run = swapRunSlots(run, i, ci);
  }
  run = startNightBattle(run);
  run = completeNightBattle(run);
  assert.equal(run.phase, 'night3_defeat');
  run = rollbackToPreviousDraft(run);
  assert.equal(run.phase, 'post_night2_draft');
  assert.deepEqual(run.draftOffers, offers2);
  assert.equal(run.upgrades[upgCard], 1);
  assert.deepEqual(run.devices, [dev0]);
  assert.equal(run.formation.includes(newCard), false);

  // Test retryNightPrep preserves rewards
  let prepCheck = applyDraftReward(run, {
    cardChoice: { kind: 'swap', cardId: newCard, replaceSlotIndex: upgSlot },
    deviceId: dev1,
  });
  for (let i = 0; i < 6; i++) {
    const ci = prepCheck.formation.indexOf(losingN3[i]);
    prepCheck = swapRunSlots(prepCheck, i, ci);
  }
  prepCheck = startNightBattle(prepCheck);
  prepCheck = completeNightBattle(prepCheck);
  prepCheck = retryNightPrep(prepCheck);
  assert.equal(prepCheck.phase, 'prep_night3');
  assert.equal(prepCheck.devices.length, 2);

  // Same-seed restart resets cleanly
  const sameRestart = restartSameSeed(run);
  assert.equal(sameRestart.seed, 202612);
  assert.equal(sameRestart.phase, 'start_draft');
  assert.deepEqual(sameRestart.packOffers, rA.packOffers);
});

