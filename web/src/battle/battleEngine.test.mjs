import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ALL_BATTLE_CARD_IDS,
  ALL_BOSS_IDS,
  ALL_DEVICE_IDS,
  BASE_4_CARDS,
  BATTLE_CARD_BY_ID,
  BATTLE_CARDS,
  BOSSES,
  DEEP_BOSS_IDS,
  MID_BOSS_IDS,
  SHALLOW_BOSS_IDS,
  STARTER_PACKS,
  extractVerbatimSnippet,
  getFloorBossConfig,
} from './battleData.ts';
import {
  getDanmakuForRound,
  getDefeatCausalDiagnosis,
  simulateBattle,
} from './battleEngine.ts';
import { BattleAudioSynth } from './battleAudio.ts';
import { CARD_VFX_CATALOG } from './v5CardVfxCatalog.ts';
import {
  applyDraftReward,
  applyPostFloorSupply,
  chooseStarterPack,
  completeNightBattle,
  createNewRun,
  createPostVictorySnapshot,
  createPrng,
  enterPostNightDraft,
  moveRunSlot,
  restartSameSeed,
  retryNightPrep,
  rollNextBoss,
  rollbackRunToSupply,
  rollbackToPreviousDraft,
  rollSmartDraft186,
  startNightBattle,
  swapRunSlots,
} from './battleRun.ts';
import { getCardVfxProfile, renderMotifGlyphSvg } from './v5BattleVfx.ts';
import { formatBalancedCardTitle, splitBalancedTitleLines } from './v5CardFrame.ts';

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([arr[i], ...p]);
  }
  return out;
}

test('186 cards, 558 unique XML danmaku, O6 permissions, and 4 starter packs are exact', () => {
  assert.equal(BATTLE_CARDS.length, 186);
  assert.equal(ALL_BATTLE_CARD_IDS.length, 186);
  assert.equal(new Set(ALL_BATTLE_CARD_IDS).size, 186);
  assert.equal(ALL_DEVICE_IDS.length, 24);
  assert.equal(ALL_BOSS_IDS.length, 12);
  assert.equal(SHALLOW_BOSS_IDS.length, 4);
  assert.equal(MID_BOSS_IDS.length, 4);
  assert.equal(DEEP_BOSS_IDS.length, 4);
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
      c.shortName.length >= 4 && c.shortName.length <= 8,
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
  assert.equal(xmlIds.size, 558);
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
  assert.ok(diag.includes('哈欠波'));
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

test('Mulberry32 PRNG, Smart Draft 186, full-slot 2/2 devices, P1-2 swap clear & immutable double-defeat rollback', () => {
  // 1) Same seed produces identical offers
  const rA = createNewRun(202612);
  const rB = createNewRun(202612);
  assert.equal(rA.seed, rB.seed);
  assert.deepEqual(rA.packOffers, rB.packOffers);

  // 2) Smart Draft 186 contract: single-peak consumes 0 PRNG for dominantArch, tie consumes 1
  // Single peak: 3 barrage + 1 echo + 1 amp + 1 guard -> dominantArch='barrage' (0 calls) + 3*(rollRarity 1 + pick 1) = 6 calls
  const singlePeakForm = ['story_08', 'story_09', 'story_10', 'story_04', 'story_02', 'story_01'];
  const s1 = createPrng(777);
  const resSingle = rollSmartDraft186(singlePeakForm, 1, s1);
  assert.equal(resSingle.dominantArch, 'barrage');
  assert.equal(resSingle.offers.length, 3);
  assert.equal(new Set(resSingle.offers).size, 3);
  assert.equal(BATTLE_CARD_BY_ID[resSingle.offers[0]].archetype, 'barrage');
  assert.notEqual(BATTLE_CARD_BY_ID[resSingle.offers[1]].archetype, 'barrage');

  // Tie peak: 2 barrage + 2 echo + 1 amp + 1 guard -> consumes 1 extra PRNG for tie-break
  const tieForm = ['story_08', 'story_09', 'story_04', 'story_12', 'story_02', 'story_01'];
  const s2 = createPrng(777);
  const resTie = rollSmartDraft186(tieForm, 1, s2);
  assert.ok(['barrage', 'echo'].includes(resTie.dominantArch));
  assert.equal(resTie.offers.length, 3);
  assert.notEqual(s1.getState(), s2.getState());

  // 3) Multi-floor progression with immutable deepFreeze snapshot + double defeat rollback + 2/2 full-slot device replacement
  let run = createNewRun(202612);
  const pack0 = run.packOffers[0];
  run = chooseStarterPack(run, pack0);
  assert.equal(run.phase, 'prep');
  assert.equal(run.floor, 1);

  const winningN1 = {
    pack_barrage: ['story_01', 'story_10', 'story_02', 'story_04', 'story_09', 'story_08'],
    pack_echo: ['story_12', 'story_04', 'story_13', 'story_02', 'story_08', 'story_01'],
    pack_amp: ['story_08', 'story_05', 'story_02', 'story_06', 'story_04', 'story_01'],
    pack_guard: ['story_01', 'story_02', 'story_04', 'story_03', 'story_18', 'story_08'],
  }[pack0];
  for (let idx = 0; idx < 6; idx++) {
    run = swapRunSlots(run, idx, run.formation.indexOf(winningN1[idx]));
  }
  run = startNightBattle(run);
  assert.equal(run.lastResult?.win, true);
  run = completeNightBattle(run);
  assert.equal(run.phase, 'floor_victory');
  assert.ok(run.rollbackSnapshot);
  assert.equal(Object.isFrozen(run.rollbackSnapshot), true);

  run = enterPostNightDraft(run);
  const offers1 = run.draftOffers;
  assert.ok(offers1);
  const upgCard = run.formation[5];
  const dev0 = offers1.deviceOffers[0];
  run = applyDraftReward(run, {
    cardAction: { type: 'upgrade', slotIndex: 5 },
    deviceAction: { type: 'equip', newDeviceId: dev0 },
  });
  assert.equal(run.phase, 'prep');
  assert.equal(run.floor, 2);
  assert.equal(run.upgrades[upgCard], 1);
  assert.deepEqual(run.devices, [dev0]);
  // Independent boss clone check
  assert.notEqual(run.currentBoss, run.rollbackSnapshot?.lockedNextBoss);

  // Double consecutive defeat + JSON serialization reload must keep exact locked offers & 0 stacking!
  let losingF2 = null;
  for (const p of permutations(run.formation)) {
    if (
      !simulateBattle({
        formation: p,
        bossId: run.currentBoss.bossId,
        floor: run.floor,
        devices: run.devices,
        upgrades: run.upgrades,
        overrideBossHp: run.currentBoss.maxHp,
        overrideArmorThreshold: run.currentBoss.armorThreshold,
      }).win
    ) {
      losingF2 = p;
      break;
    }
  }
  assert.ok(losingF2);
  for (let attempt = 0; attempt < 2; attempt++) {
    for (let i = 0; i < 6; i++) {
      run = swapRunSlots(run, i, run.formation.indexOf(losingF2[i]));
    }
    run = startNightBattle(run);
    run = completeNightBattle(run);
    assert.equal(run.phase, 'floor_defeat');
    // Simulate localStorage JSON reload round-trip before rollback
    run = JSON.parse(JSON.stringify(run));
    run = rollbackToPreviousDraft(run);
    assert.equal(run.phase, 'post_floor_supply');
    assert.equal(run.floor, 1);
    assert.deepEqual(run.upgrades, {});
    assert.deepEqual(run.devices, []);
    assert.deepEqual(run.draftOffers, offers1);

    // Re-apply identical choice for retry test
    run = applyDraftReward(run, {
      cardAction: { type: 'upgrade', slotIndex: 5 },
      deviceAction: { type: 'equip', newDeviceId: dev0 },
    });
    assert.equal(run.floor, 2);
  }

  // Beat Floor 2 -> Supply -> Swap out upgCard (P1-2 delete check) + equip 2nd device -> Beat/Test 2/2 full-slot replace
  let bestF2 = run.formation;
  if (
    !simulateBattle({
      formation: bestF2,
      bossId: run.currentBoss.bossId,
      floor: run.floor,
      devices: run.devices,
      upgrades: run.upgrades,
      overrideBossHp: run.currentBoss.maxHp,
      overrideArmorThreshold: run.currentBoss.armorThreshold,
    }).win
  ) {
    for (const p of permutations(run.formation)) {
      if (
        simulateBattle({
          formation: p,
          bossId: run.currentBoss.bossId,
          floor: run.floor,
          devices: run.devices,
          upgrades: run.upgrades,
          overrideBossHp: run.currentBoss.maxHp,
          overrideArmorThreshold: run.currentBoss.armorThreshold,
        }).win
      ) {
        bestF2 = p;
        break;
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    run = swapRunSlots(run, i, run.formation.indexOf(bestF2[i]));
  }
  run = enterPostNightDraft(completeNightBattle(startNightBattle(run)));
  const offers2 = run.draftOffers;
  assert.ok(offers2);
  const upgSlot = run.formation.indexOf(upgCard);
  const newCard = offers2.cardOffers[0];
  const dev1 = offers2.deviceOffers[0];
  run = applyDraftReward(run, {
    cardAction: { type: 'swap', slotIndex: upgSlot, newCardId: newCard },
    deviceAction: { type: 'equip', newDeviceId: dev1 },
  });
  assert.equal(run.floor, 3);
  assert.equal(run.upgrades[upgCard], undefined);
  assert.deepEqual(run.devices, [dev0, dev1]);

  // Verify createPostVictorySnapshot + applyPostFloorSupply + rollbackRunToSupply with 2/2 full devices (keep & replace slot 0/1)
  const snapF3 = createPostVictorySnapshot(
    { floor: 3, currentBoss: run.currentBoss, formation: run.formation, upgrades: run.upgrades, devices: run.devices },
    createPrng(202612, run.prngState)
  );
  assert.equal(snapF3.lockedDeviceOffers.length, 3);
  const keepState = applyPostFloorSupply(snapF3, {
    cardAction: { type: 'upgrade', slotIndex: 0 },
    deviceAction: { type: 'keep' },
  });
  assert.deepEqual(keepState.devices, [dev0, dev1]);
  assert.equal(keepState.floor, 4);
  const replaceSlot1 = applyPostFloorSupply(snapF3, {
    cardAction: { type: 'upgrade', slotIndex: 0 },
    deviceAction: { type: 'equip', newDeviceId: snapF3.lockedDeviceOffers[0], replaceSlot: 1 },
  });
  assert.deepEqual(replaceSlot1.devices, [dev0, snapF3.lockedDeviceOffers[0]]);
  const prngCheck = createPrng(202612, 999999);
  const rolledBackSnap = rollbackRunToSupply(replaceSlot1, prngCheck);
  assert.equal(prngCheck.getState(), snapF3.postRollRngState);
  assert.deepEqual(rolledBackSnap.devices, [dev0, dev1]);

  // Same-seed restart resets cleanly
  const sameRestart = restartSameSeed(run);
  assert.equal(sameRestart.seed, 202612);
  assert.equal(sameRestart.phase, 'start_draft');
  assert.deepEqual(sameRestart.packOffers, rA.packOffers);
});

test('186 single-source invariants, pure SVG coverage, and 0 switch(cid) declarative engine', () => {
  const archCounts = { barrage: 0, echo: 0, amp: 0, guard: 0 };
  const rarityCounts = { normal: 0, rare: 0, high: 0 };
  const skinCounts = { library: 0, flowers: 0 };
  const hereDir = path.dirname(fileURLToPath(import.meta.url));
  const artDir = path.join(hereDir, 'assets', 'cards_186');

  for (const card of BATTLE_CARDS) {
    archCounts[card.archetype] += 1;
    rarityCounts[card.rarity] += 1;
    skinCounts[card.skin] += 1;
    const snip = extractVerbatimSnippet(card.verbatim_quote, 34);
    assert.ok(snip.length > 0 && card.verbatim_quote.includes(snip), `${card.id} snippet must be contiguous`);
    assert.equal(card.danmaku.length, 3);
    for (const dm of card.danmaku) {
      assert.ok(dm.text.trim().length > 0, `${card.id} empty danmaku`);
    }
    const svgPath = path.join(artDir, `art_${card.id}.svg`);
    assert.ok(fs.existsSync(svgPath), `Missing SVG art: art_${card.id}.svg`);
  }

  assert.deepEqual(archCounts, { barrage: 47, echo: 47, amp: 46, guard: 46 });
  assert.deepEqual(rarityCounts, { normal: 110, rare: 52, high: 24 });
  assert.deepEqual(skinCounts, { library: 93, flowers: 93 });

  const engineSrc = fs.readFileSync(path.join(hereDir, 'battleEngine.ts'), 'utf8');
  const codeWithoutComments = engineSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.equal(/\bswitch\s*\(\s*(cid|card\.id|cardId)\s*\)/.test(codeWithoutComments), false, 'Must have 0 switch(cid) branches');
  assert.equal(/case\s+['"]story_/.test(codeWithoutComments), false, 'Must have 0 hardcoded story_* switch cases');
});

test('Floor 4+ calibrated curves, resonance separation, and anti-repeat boss across 100 seeds', () => {
  assert.deepEqual(getFloorBossConfig(4, 'boss_1'), { floor: 4, bossId: 'boss_1', maxHp: 1100, armorThreshold: 715, slot2ColdGust: true });
  assert.deepEqual(getFloorBossConfig(4, 'boss_2'), { floor: 4, bossId: 'boss_2', maxHp: 1080, armorThreshold: 702, slot2ColdGust: false });
  assert.deepEqual(getFloorBossConfig(4, 'boss_3'), { floor: 4, bossId: 'boss_3', maxHp: 980, armorThreshold: 637, slot2ColdGust: false });

  assert.deepEqual(getFloorBossConfig(5, 'boss_1'), { floor: 5, bossId: 'boss_1', maxHp: 1250, armorThreshold: 813, slot2ColdGust: true });
  assert.deepEqual(getFloorBossConfig(5, 'boss_2'), { floor: 5, bossId: 'boss_2', maxHp: 1220, armorThreshold: 793, slot2ColdGust: false });
  assert.deepEqual(getFloorBossConfig(5, 'boss_3'), { floor: 5, bossId: 'boss_3', maxHp: 1100, armorThreshold: 715, slot2ColdGust: false });

  for (let f = 6; f <= 12; f++) {
    for (const bid of ALL_BOSS_IDS) {
      const prev = getFloorBossConfig(f - 1, bid);
      const cur = getFloorBossConfig(f, bid);
      assert.ok(cur.maxHp > prev.maxHp, `Floor ${f} ${bid} HP must scale`);
      assert.equal(cur.armorThreshold, Math.round(cur.maxHp * 0.65));
    }
  }

  // Upgrade resonance must NOT fire at effFloor <= 3, and MUST fire at effFloor >= 4
  const form = ['story_08', 'story_09', 'story_10', 'story_11', 'story_07', 'story_04'];
  const f3NoUpg = simulateBattle({ formation: form, bossId: 'boss_1', floor: 3, overrideBossHp: 2000, upgrades: {} });
  const f3WithUpg = simulateBattle({ formation: form, bossId: 'boss_1', floor: 3, overrideBossHp: 2000, upgrades: { story_09: 1 } });
  const f4NoUpg = simulateBattle({ formation: form, bossId: 'boss_1', floor: 4, overrideBossHp: 2000, upgrades: {} });
  const f4WithUpg = simulateBattle({ formation: form, bossId: 'boss_1', floor: 4, overrideBossHp: 2000, upgrades: { story_09: 1 } });

  // At F3, delta comes purely from +8 base dmg resonance OFF; at F4, +8 barrage per-hit resonance adds noticeably more barrage_hit dmg!
  const f3BarrageDelta = f3WithUpg.dmgByType.barrage_hit - f3NoUpg.dmgByType.barrage_hit;
  const f4BarrageDelta = f4WithUpg.dmgByType.barrage_hit - f4NoUpg.dmgByType.barrage_hit;
  assert.equal(f3BarrageDelta, 0);
  assert.ok(f4BarrageDelta > 0);

  // Tiered progression & anti-repeat boss across 100 seeds (F1–2 Shallow, F3 Deep, F4–6 Mid, F7–12 All 12)
  for (let s = 100001; s < 100101; s++) {
    const rng = createPrng(s);
    let prev = rollNextBoss(1, 'boss_3', rng).bossId;
    assert.ok(SHALLOW_BOSS_IDS.includes(prev));
    for (let fl = 2; fl <= 12; fl++) {
      const nxt = rollNextBoss(fl, prev, rng);
      assert.notEqual(nxt.bossId, prev, `Seed ${s} floor ${fl} repeated boss ${prev}`);
      if (fl <= 2) assert.ok(SHALLOW_BOSS_IDS.includes(nxt.bossId));
      else if (fl === 3) assert.ok(DEEP_BOSS_IDS.includes(nxt.bossId));
      else if (fl <= 6) assert.ok(MID_BOSS_IDS.includes(nxt.bossId));
      else assert.ok(ALL_BOSS_IDS.includes(nxt.bossId));
      prev = nxt.bossId;
    }
  }
});

test('200-seed double consecutive defeat rollback invariance', () => {
  for (let i = 0; i < 200; i++) {
    const seed = 310000 + i * 17;
    const rng = createPrng(seed);
    const snap = createPostVictorySnapshot(
      {
        floor: 2 + (i % 3),
        currentBoss: getFloorBossConfig(2 + (i % 3), 'boss_2'),
        formation: ['story_08', 'story_09', 'story_10', 'story_04', 'story_02', 'story_01'],
        upgrades: { story_08: 1 },
        devices: ['dev_01', 'dev_02'],
      },
      rng
    );
    const after1 = applyPostFloorSupply(snap, {
      cardAction: { type: 'upgrade', slotIndex: 2 },
      deviceAction: { type: 'equip', newDeviceId: snap.lockedDeviceOffers[0], replaceSlot: 0 },
    });
    const prngA = createPrng(seed, 12345);
    const rolled1 = rollbackRunToSupply(after1, prngA);
    assert.equal(prngA.getState(), snap.postRollRngState);
    assert.deepEqual(rolled1.devices, ['dev_01', 'dev_02']);
    assert.deepEqual(rolled1.upgrades, { story_08: 1 });
    assert.deepEqual(rolled1.lockedNextBoss, snap.lockedNextBoss);

    const after2 = applyPostFloorSupply(snap, {
      cardAction: { type: 'swap', slotIndex: 0, newCardId: snap.lockedCardOffers[1] },
      deviceAction: { type: 'keep' },
    });
    assert.equal(after2.upgrades.story_08, undefined);
    const prngB = createPrng(seed, 67890);
    const rolled2 = rollbackRunToSupply(after2, prngB);
    assert.equal(prngB.getState(), snap.postRollRngState);
    assert.deepEqual(rolled2.formation, snap.formation);
    assert.deepEqual(rolled2.upgrades, { story_08: 1 });
    assert.deepEqual(rolled2.lockedNextBoss, snap.lockedNextBoss);
  }
});

test('22:00 Flashback Cut-in boundary matrix: zero-trigger, story_32, shield reflect >0 vs 0, armor break & <=3 cap', () => {
  // Zero-trigger fight: 6 normal un-upgraded cards vs tough high HP Boss 1 (<80/slot, no lethal, no high rarity, no upgrades)
  const normalIds = BATTLE_CARDS.filter((c) => c.rarity === 'normal' && c.archetype === 'amp' && !c.mechanics.onMain?.highlightMult).slice(0, 6).map((c) => c.id);
  const zeroFb = simulateBattle({
    formation: normalIds,
    bossId: 'boss_1',
    floor: 1,
    overrideBossHp: 5000,
    upgrades: {},
    devices: [],
  });
  assert.equal(zeroFb.flashbackEvents.length, 0, 'Zero-trigger fight must emit 0 flashbacks');

  // Non-original-4 high rarity card (story_32)
  const highStory32 = simulateBattle({
    formation: ['story_08', 'story_32', 'story_04', 'story_02', 'story_01', 'story_05'],
    bossId: 'boss_1',
    floor: 1,
    overrideBossHp: 3000,
  });
  const fb32 = highStory32.flashbackEvents.find((f) => f.cardId === 'story_32');
  assert.ok(fb32, 'story_32 must trigger Flashback Cut-in');
  assert.ok(fb32.triggers.includes('high_rarity_card'));
  assert.ok(BATTLE_CARD_BY_ID.story_32.verbatim_quote.includes(fb32.verbatimSnippet));
  assert.equal(fb32.danmaku3.length, 3);

  // ★+8 upgraded normal card
  const exclude = new Set([...BASE_4_CARDS, 'story_05']);
  const upgCard = BATTLE_CARDS.find((c) => c.rarity === 'normal' && !exclude.has(c.id));
  const upgFb = simulateBattle({
    formation: [upgCard.id, 'story_08', 'story_04', 'story_02', 'story_01', 'story_05'],
    bossId: 'boss_1',
    floor: 1,
    overrideBossHp: 3000,
    upgrades: { [upgCard.id]: 1 },
  });
  const fbUpg = upgFb.flashbackEvents.find((f) => f.cardId === upgCard.id);
  assert.ok(fbUpg && fbUpg.triggers.includes('upgraded_card'));

  // Shield block WITH reflectDmg === 0 vs reflectDmg > 0
  const zeroReflect = simulateBattle({
    formation: ['story_08', 'story_04', 'story_03', 'story_02', 'story_01', 'story_05'],
    bossId: 'boss_2',
    floor: 1,
    overrideBossHp: 3000,
    devices: [],
  });
  assert.equal(
    zeroReflect.flashbackEvents.some((f) => f.triggers.includes('guard_reflect_block')),
    false,
    'reflectDmg === 0 shield block must NOT emit guard_reflect_block'
  );

  const posReflect = simulateBattle({
    formation: ['story_08', 'story_04', 'story_03', 'story_02', 'story_01', 'story_05'],
    bossId: 'boss_2',
    floor: 1,
    overrideBossHp: 3000,
    devices: ['dev_04'],
  });
  assert.equal(
    posReflect.flashbackEvents.some((f) => f.triggers.includes('guard_reflect_block')),
    true,
    'reflectDmg > 0 shield block must emit guard_reflect_block'
  );

  // Armor shatter + lethal + >=80 + >3 qualifying triggers capped at <= 3
  const highCards6 = BATTLE_CARDS.filter((c) => c.rarity === 'high').slice(0, 6).map((c) => c.id);
  const capped = simulateBattle({
    formation: highCards6,
    bossId: 'boss_3',
    floor: 1,
  });
  assert.equal(capped.flashbackEvents.length, 3, 'Must cap strictly at <= 3 flashbacks per battle');
  const armorShatterFb = simulateBattle({
    formation: ['story_01', 'story_03', 'story_18', 'story_20', 'story_19', 'story_04'],
    bossId: 'boss_3',
    devices: ['dev_04', 'dev_06'],
  });
  assert.ok(armorShatterFb.flashbackEvents.length <= 3);
});

test('v5 V-GATE-8: moveRunSlot ordered shift, 186/186 unique per-card VFX profiles & balanced card titles', () => {
  // 1. Ordered insertion shift (moveRunSlot)
  const initRun = createNewRun({ seed: 202680 });
  const baseRun = chooseStarterPack(initRun, initRun.packOffers[0]);
  const f0 = baseRun.formation;
  const moved01 = moveRunSlot(baseRun, 0, 1);
  assert.deepEqual(moved01.formation, [f0[1], f0[0], f0[2], f0[3], f0[4], f0[5]]);
  const moved41 = moveRunSlot(baseRun, 4, 1);
  assert.deepEqual(moved41.formation, [f0[0], f0[4], f0[1], f0[2], f0[3], f0[5]]);
  const moved15 = moveRunSlot(baseRun, 1, 5);
  assert.deepEqual(moved15.formation, [f0[0], f0[2], f0[3], f0[4], f0[5], f0[1]]);
  const movedSame = moveRunSlot(baseRun, 2, 2);
  assert.deepEqual(movedSame.formation, f0);

  // 2. Balanced card titles across all 186 cards (0 single-char orphan trailing lines)
  for (const card of BATTLE_CARDS) {
    const parts = splitBalancedTitleLines(card.shortName);
    if (parts.length > 1) {
      for (const seg of parts) {
        assert.ok(
          Array.from(seg).length >= 2,
          `${card.id} (${card.shortName}) produced 1-char orphan line: ${JSON.stringify(parts)}`
        );
      }
    }
    const html = formatBalancedCardTitle(card.shortName);
    assert.ok(html.includes('v5-tline'), `${card.id} balanced title missing span wrapper`);
  }

  // 3. 186/186 unique per-card pure visual VFX tuples (strictly WITHOUT card.id!) & all 186 effectShort complete
  const visualTuples = new Set();
  const motifs = new Set();
  const patterns = new Set();
  for (const card of BATTLE_CARDS) {
    assert.ok(
      card.effectShort && card.effectShort.length >= 6 && !card.effectShort.includes('...') && !card.effectShort.includes('…'),
      `${card.id} effectShort incomplete: ${card.effectShort}`
    );
    const profile = getCardVfxProfile(card);
    assert.equal(
      profile.visualTupleKey.includes(card.id),
      false,
      `${card.id} visualTupleKey must NOT depend on card.id: ${profile.visualTupleKey}`
    );
    visualTuples.add(profile.visualTupleKey);
    motifs.add(profile.motifKind);
    patterns.add(profile.pattern);
    const svg = renderMotifGlyphSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    assert.ok(svg.startsWith('<svg') && !svg.includes('http') && !svg.includes('<image'), `Invalid motif SVG for ${card.id}`);
  }
  assert.equal(visualTuples.size, 186, `Expected 186 unique pure visual VFX tuples, got ${visualTuples.size}`);
  assert.ok(motifs.size >= 40, `Expected >=40 distinct story-prop motifs across 186 cards, got ${motifs.size}`);
  assert.equal(patterns.size, 10, `Expected all 10 distinct SVG weapon paths across 186 cards, got ${patterns.size}`);
});

test('INIT-009 expansion: all 12 Boss SVGs + 24 Device SVGs pure & all 24 devices/12 bosses execute cleanly', () => {
  const hereDir = path.dirname(fileURLToPath(import.meta.url));
  for (const bid of ALL_BOSS_IDS) {
    const file =
      bid === 'boss_1'
        ? 'boss1_monday8am_cold_air.svg'
        : bid === 'boss_2'
          ? 'boss2_3am_sleep_god.svg'
          : bid === 'boss_3'
            ? 'boss3_thesis_golem.svg'
            : `${bid}.svg`;
    const p = path.join(hereDir, 'assets', 'bosses', file);
    assert.ok(fs.existsSync(p), `Missing boss SVG: ${p}`);
    const txt = fs.readFileSync(p, 'utf8');
    assert.equal(/<image\b/i.test(txt), false, `Boss SVG must contain 0 <image>: ${p}`);

    const form = ['story_08', 'story_09', 'story_10', 'story_11', 'story_07', 'story_04'];
    const refFloor = BOSSES[bid].tier === 'mid' ? 4 : BOSSES[bid].tier === 'deep' ? 3 : BOSSES[bid].night;
    const refCfg = getFloorBossConfig(refFloor, bid);
    assert.equal(BOSSES[bid].maxHp, refCfg.maxHp, `${bid} static maxHp must match refFloor ${refFloor}`);
    assert.equal(BOSSES[bid].armorThreshold, refCfg.armorThreshold, `${bid} static armorThreshold must match refFloor ${refFloor}`);
    const res = simulateBattle({ formation: form, bossId: bid, floor: refFloor, overrideBossHp: 4000, noEarlyStop: true });
    assert.ok(res.totalDmg > 0, `${bid} simulated 0 damage`);
    assert.ok(getDefeatCausalDiagnosis({ ...res, win: false, remainingHp: 120 }).length > 6);
  }

  for (const did of ALL_DEVICE_IDS) {
    const p = path.join(hereDir, 'assets', 'device_icons', `${did}.svg`);
    assert.ok(fs.existsSync(p), `Missing device SVG: ${p}`);
    const txt = fs.readFileSync(p, 'utf8');
    assert.equal(/<image\b/i.test(txt), false, `Device SVG must contain 0 <image>: ${p}`);
  }
});

test('INIT-010 Audio: 10-scene BGM + 10-weapon x 186-card differentiated SFX + 3-tier boss cues', () => {
  const synthLog = [];
  function createMockCtx() {
    const mkParam = (v = 0) => ({
      value: v,
      setValueAtTime(x) { this.value = x; },
      linearRampToValueAtTime(x) { this.value = x; },
      exponentialRampToValueAtTime(x) { this.value = x; },
    });
    return {
      currentTime: 0,
      sampleRate: 44100,
      state: 'running',
      destination: { kind: 'dest' },
      resume: async () => {},
      close: async () => {},
      createOscillator() {
        const node = {
          type: 'sine',
          frequency: mkParam(440),
          onended: null,
          connect() {},
          disconnect() {},
          start() { synthLog.push({ kind: 'osc', type: this.type, freq: this.frequency.value }); },
          stop() {},
        };
        return node;
      },
      createGain() {
        return { gain: mkParam(1), connect() {}, disconnect() {} };
      },
      createBiquadFilter() {
        const f = {
          type: 'lowpass',
          frequency: mkParam(1000),
          Q: mkParam(1),
          connect() {},
          disconnect() {},
        };
        synthLog.push({ kind: 'filter', f });
        return f;
      },
      createBuffer(ch, len) {
        return { getChannelData: () => new Float32Array(len) };
      },
      createBufferSource() {
        return {
          buffer: null,
          onended: null,
          connect() {},
          disconnect() {},
          start() { synthLog.push({ kind: 'noise' }); },
          stop() {},
        };
      },
    };
  }

  const synth = new BattleAudioSynth({ audioContextFactory: () => createMockCtx() });
  const scenes = [
    's0_library',
    's0_flowers',
    'prep_groove',
    'battle_shallow',
    'battle_mid',
    'battle_deep',
    'supply_2200',
    'codex_archive',
    'victory_afterglow',
    'defeat_reflect',
  ];
  const sceneSigs = new Set();
  for (const s of scenes) {
    const info = synth.getSceneTrackInfo(s);
    sceneSigs.add(info.signature);
    synth.setBgmScene(s);
    assert.equal(synth.getCurrentBgmScene(), s);
  }
  assert.equal(sceneSigs.size, 10, 'Expected all 10 BGM scenes to have distinct musical signatures');

  const atkSignatures = new Set();
  const weaponKinds = new Set();
  const castSignatures = new Set();
  const beforeNodes = synthLog.length;
  for (let i = 0; i < BATTLE_CARDS.length; i += 1) {
    const card = BATTLE_CARDS[i];
    const spec = CARD_VFX_CATALOG[card.id];
    weaponKinds.add(spec.weaponSvgKind);
    synth.playCardCast(card, i % 6);
    castSignatures.add(synth.getLastSfxSignature());
    synth.playCardAttack(card, { dmg: 18 + (i % 70), highlight: card.rarity === 'high', suppressed: i === 0 });
    atkSignatures.add(synth.getLastSfxSignature());
  }
  assert.equal(weaponKinds.size, 10, 'Expected 10 distinct weapon kinds in 186 cards');
  assert.ok(atkSignatures.size >= 60, `Expected >= 60 distinct attack SFX signatures across 186 cards, got ${atkSignatures.size}`);
  assert.ok(castSignatures.size >= 24, `Expected >= 24 cast SFX signatures across archetypes x slots, got ${castSignatures.size}`);
  assert.ok(synthLog.length - beforeNodes >= 500, 'Expected Web Audio synthesis graph nodes to be constructed for attacks/casts');

  synth.playBossSuppress();
  const supSig = synth.getLastSfxSignature();
  assert.equal(supSig, 'boss:suppress:boss_1');

  const warnSigs = new Set();
  const hitSigs = new Set();
  for (const bid of ['boss_1', 'boss_6', 'boss_3']) {
    synth.playBossWarning(bid);
    warnSigs.add(synth.getLastSfxSignature());
    synth.playBossDisruptionHit(bid);
    hitSigs.add(synth.getLastSfxSignature());
  }
  assert.equal(warnSigs.size, 3, 'Expected 3 distinct boss warning tier signatures');
  assert.equal(hitSigs.size, 3, 'Expected 3 distinct boss disruption tier signatures');
  synth.dispose();
});

