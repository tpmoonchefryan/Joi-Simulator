// Rule-Consistency & §3.3 Boundary Unit Test Suite for 《困困夜行电台 zzZ》 v0.3.2 Engine
// Run with: node --test sim/engine.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeCardInstance,
  getUpgradedStats,
  computeEffectiveProb,
  applySlotSwap,
  resolveRouteCommitment,
  drawDraftOptions,
  drawShopDevices,
  getRouteEndgameId,
  simulateWeek,
  selectBossAndTag,
  analyticalOrderScore,
  previewGreedyOrder,
  STARTER_CARDS,
  SLICE_CARDS,
  DEVICES,
} from './engine.mjs';
import { BOSSES, BOSS_TAG_BLACKLIST } from './content_slice_v0.3.mjs';
import { seedToInt, createStreamRng, battleRoll100, battleRollUnit } from './rng.mjs';

test('1. Reproduce Fable W1 Starter Baseline (~70.4% +/- 0.6% over 50k runs)', () => {
  const starter = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  let wins = 0;
  const N = 50000;
  for (let s = 1; s <= N; s++) {
    const res = simulateWeek({
      runSeed: `fable_base_${s}`,
      week: 1,
      slots: starter,
      weekTarget: 180,
      options: { critFreeBarrage: false, enableCombos: false },
    });
    if (res.cleared) wins++;
  }
  const wr = (wins / N) * 100;
  assert.ok(wr >= 69.5 && wr <= 71.5, `Expected ~70.4%, got ${wr.toFixed(2)}%`);
});

test('2. Reproduce Fable W1 Legacy Device Dominance Pattern (orig variants: dev_05 ~100%, dev_03 ~98%, dev_01 ~90.5%, dev_04 ~81.4%)', () => {
  const starter = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  const N = 15000;
  const legacyOpts = {
    critFreeBarrage: false,
    enableCombos: false,
    dev01ProbBonus: 30,
    dev05Variant: 'orig',
    dev03Variant: 'orig',
    dev02Variant: 'orig',
    dev04ProbBonus: 15,
    dev04ReliefMult: 1.16,
    dev04MinStreak: 2,
  };
  const runDev = (devId) => {
    let wins = 0;
    for (let s = 1; s <= N; s++) {
      const res = simulateWeek({
        runSeed: `fable_dev_${s}`,
        week: 1,
        slots: starter,
        deviceId: devId,
        weekTarget: 180,
        options: legacyOpts,
      });
      if (res.cleared) wins++;
    }
    return (wins / N) * 100;
  };

  const w05 = runDev('dev_05');
  const w03 = runDev('dev_03');
  const w01 = runDev('dev_01');
  const w04 = runDev('dev_04');
  assert.ok(w05 >= 99.0, `dev_05 expected ~100%, got ${w05.toFixed(2)}%`);
  assert.ok(w03 >= 96.0 && w03 <= 99.5, `dev_03 expected ~98%, got ${w03.toFixed(2)}%`);
  assert.ok(w01 >= 88.0 && w01 <= 93.0, `dev_01 expected ~90.5%, got ${w01.toFixed(2)}%`);
  assert.ok(w04 >= 79.0 && w04 <= 84.5, `dev_04 expected ~81.4%, got ${w04.toFixed(2)}%`);
});

test('3. Counter-based RNG isolation: repeat_self, reroll_left, overflow, crit & boss_check never desync downstream rolls', () => {
  const seedInt = seedToInt('rng_iso_seed');
  const r1Before = battleRoll100(seedInt, 1, 1, 1, 0, 'main_roll');
  const critBefore = battleRoll100(seedInt, 1, 1, 1, 2, 'crit');
  const bossBefore = Math.floor(battleRollUnit(seedInt, 1, 1, 0, 0, 'boss_check') * 3);

  // Trigger unrelated event types on slot 0 and boss_check
  battleRoll100(seedInt, 1, 1, 0, 0, 'overflow_rem');
  battleRoll100(seedInt, 1, 1, 0, 0, 'repeat_self');
  battleRoll100(seedInt, 1, 1, 0, 1, 'repeat_self');
  battleRoll100(seedInt, 1, 1, 0, 0, 'reroll_left');
  battleRoll100(seedInt, 1, 1, 0, 1, 'crit');
  battleRollUnit(seedInt, 1, 1, 0, 1, 'boss_check');

  assert.equal(battleRoll100(seedInt, 1, 1, 1, 0, 'main_roll'), r1Before);
  assert.equal(battleRoll100(seedInt, 1, 1, 1, 2, 'crit'), critBefore);
  assert.equal(Math.floor(battleRollUnit(seedInt, 1, 1, 0, 0, 'boss_check') * 3), bossBefore);

  // End-to-end simulateWeek isolation: slot 0 with overflow + repeat_self + reroll_left vs plain slot 0
  // must preserve slot 1 & slot 2 main-scan rolls, cold slots, and boss_04/boss_06 boss_check selections.
  const baseA = [
    { ...makeCardInstance('st_03'), rarity: 'epic', base_prob: 100, base_relief: 1, effects: [] },
    { ...makeCardInstance('st_03'), base_prob: 50, base_relief: 10, effects: [] },
    { ...makeCardInstance('st_01'), base_prob: 65, base_relief: 14, effects: [] },
  ];
  const baseB = [
    {
      ...makeCardInstance('rp_01'),
      rarity: 'epic',
      base_prob: 250,
      base_relief: 1,
      effects: [{ type: 'REPEAT_SELF_CHANCE', chance: 100 }],
    },
    { ...makeCardInstance('st_03'), base_prob: 50, base_relief: 10, effects: [] },
    {
      ...makeCardInstance('rp_02'),
      base_prob: 65,
      base_relief: 14,
      effects: [{ type: 'TRIGGER_LEFT_CHANCE', chance: 100 }],
    },
  ];
  for (let s = 1; s <= 150; s++) {
    for (const bossId of [null, 'boss_04', 'boss_06']) {
      const resA = simulateWeek({
        runSeed: `iso_${s}`,
        week: 4,
        slots: baseA,
        bossId,
        weekTarget: 9999,
        options: { enableCombos: false, recordEvents: true },
      });
      const resB = simulateWeek({
        runSeed: `iso_${s}`,
        week: 4,
        slots: baseB,
        bossId,
        weekTarget: 9999,
        options: { enableCombos: false, recordEvents: true },
      });
      assert.equal(resA.stats.totalColdSlots, resB.stats.totalColdSlots, `Seed ${s} (${bossId}) desynced cold count`);
      for (let d = 0; d < resA.stats.dayLogs.length; d++) {
        const scansA = resA.stats.dayLogs[d].events.filter((e) => e.step === 'slot_scan' && e.slotIdx >= 1);
        const scansB = resB.stats.dayLogs[d].events.filter((e) => e.step === 'slot_scan' && e.slotIdx >= 1);
        assert.deepEqual(
          scansA.map((e) => ({ slotIdx: e.slotIdx, roll: e.roll, mainCount: e.mainCount })),
          scansB.map((e) => ({ slotIdx: e.slotIdx, roll: e.roll, mainCount: e.mainCount })),
          `Seed ${s} day ${d + 1} (${bossId}) shifted slot 1..2 scan rolls`
        );
      }
    }
  }
});

test('4. F2 P_eff exact formula: +90% right-buff family cap, device outside family cap, 5% floor & 350% ceiling', () => {
  assert.equal(
    computeEffectiveProb({
      baseProb: 80,
      rightBuffFamily: 140,
      deviceProb: 30,
      editionProb: -15,
    }),
    185
  );
  assert.equal(
    computeEffectiveProb({
      baseProb: 10,
      editionProb: -15,
      bossProb: -25,
      tagProb: -15,
    }),
    5
  );
  assert.equal(
    computeEffectiveProb({
      baseProb: 300,
      rightBuffFamily: 90,
      deviceProb: 30,
    }),
    350
  );
});

test('5. ed_03 all_trigger_cap=2 + dev_02 rule replacement priority (1 hit) + dev_06 mirror excluded from cap', () => {
  const singleHigh = [{ ...makeCardInstance('ov_01'), base_prob: 220, base_relief: 20, effects: [] }];
  const res1 = simulateWeek({
    runSeed: 'cap_test_1',
    week: 2,
    slots: singleHigh,
    deviceId: 'dev_02',
    specialEditionId: 'ed_03',
    weekTarget: 9999,
    options: { enableCombos: false },
  });
  assert.equal(res1.stats.dayLogs[0].roundTriggerEvents, 1);

  const repeatCard = [
    { ...makeCardInstance('rp_01'), base_prob: 100, base_relief: 10, effects: [{ type: 'REPEAT_SELF_CHANCE', chance: 100 }] },
  ];
  const res2 = simulateWeek({
    runSeed: 'cap_test_2',
    week: 2,
    slots: repeatCard,
    deviceId: 'dev_06',
    specialEditionId: 'ed_03',
    weekTarget: 9999,
    options: { enableCombos: false },
  });
  assert.equal(res2.stats.dayLogs[0].roundTriggerEvents, 2);
  assert.equal(res2.stats.dayLogs[0].roundTriggerScore, 3);
});

test('6. Main-scan cold lock: left-reroll does NOT erase cold count or restore overflow streak', () => {
  const slots = [
    { ...makeCardInstance('cd_01'), base_prob: 5, base_relief: 10, effects: [] },
    { ...makeCardInstance('rp_02'), base_prob: 100, base_relief: 10, effects: [{ type: 'TRIGGER_LEFT_CHANCE', chance: 100 }] },
  ];
  let verified = false;
  for (let s = 1; s <= 500; s++) {
    const res = simulateWeek({ runSeed: `cold_lock_${s}`, week: 1, slots, weekTarget: 9999, options: { enableCombos: false } });
    const d1 = res.stats.dayLogs[0];
    if (d1.roundColdSlots === 1 && d1.roundTriggerEvents === 2) {
      assert.equal(d1.consecutiveSuccessSlots, 0, 'Cold on slot 0 must keep consecutive_success_slots = 0 even after reroll');
      verified = true;
      break;
    }
  }
  assert.ok(verified, 'Expected to observe a cold slot 0 + successful left-reroll event');
});

test('7. dev_03 atomic expire-then-charge: never banks 2 charges and expires if next day all cold', () => {
  const slot100 = [{ ...makeCardInstance('st_03'), base_prob: 100, base_relief: 10, effects: [] }];
  const res = simulateWeek({
    runSeed: 'bat_test',
    week: 1,
    slots: slot100,
    deviceId: 'dev_03',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false, dev03Variant: 'orig' },
  });
  assert.ok(res.stats.dayLogs[1].dayRelief <= 40.01, `Battery double-stacked: ${res.stats.dayLogs[1].dayRelief}`);
});

test('8. boss_05 instant thorns: 7th/4HP baseline & 8th/3HP variant both abort cleanly on HP<=0 with 0 stipend', () => {
  const sixSlots = [
    { ...makeCardInstance('st_03'), base_prob: 200, base_relief: 10, effects: [] },
    { ...makeCardInstance('st_03'), base_prob: 200, base_relief: 10, effects: [] },
    { ...makeCardInstance('st_03'), base_prob: 200, base_relief: 10, effects: [] },
  ];
  const resSafe6 = simulateWeek({
    runSeed: 'thorns_safe6',
    week: 4,
    slots: sixSlots,
    bossId: 'boss_05',
    weekTarget: 9999,
    hp: 10,
    isFinalWeek: true,
    options: { enableCombos: false, boss05Threshold: 7, boss05ThornsHp: 4 },
  });
  assert.equal(resSafe6.stats.thornsHits, 0);
  assert.equal(resSafe6.hp, 10);

  // 8 real triggers on Day 1 with 7th/4HP & HP=6 -> 7th drops HP 6->2, 8th drops HP 2->-2 => immediate Day 1 abort!
  const eightSlots = [
    ...sixSlots,
    { ...makeCardInstance('st_03'), base_prob: 200, base_relief: 10, effects: [] },
  ];
  const res7 = simulateWeek({
    runSeed: 'thorns_kill7',
    week: 4,
    slots: eightSlots,
    bossId: 'boss_05',
    weekTarget: 9999,
    hp: 6,
    isFinalWeek: false,
    options: { enableCombos: false, boss05Threshold: 7, boss05ThornsHp: 4 },
  });
  assert.equal(res7.abortedByThorns, true);
  assert.equal(res7.runDefeated, true);
  assert.equal(res7.stats.daysRun, 1);
  assert.equal(res7.stats.thornsHits, 2);
  assert.equal(res7.stats.thornsHpLost, 8);
  assert.equal(res7.heatGain, 0);

  // Under 8th/3HP, 8 real triggers/day hits only once per day (3 HP/day -> 5 days = 15 HP)
  const res8 = simulateWeek({
    runSeed: 'thorns_8th',
    week: 4,
    slots: eightSlots,
    bossId: 'boss_05',
    weekTarget: 9999,
    hp: 30,
    isFinalWeek: true,
    options: { enableCombos: false, boss05Threshold: 8, boss05ThornsHp: 3 },
  });
  assert.equal(res8.stats.thornsHits, 5);
  assert.equal(res8.stats.thornsHpLost, 15);
  assert.equal(res8.hp, 15);
});

test('9. boss_02 Day 3 check order: settles Day 3 relief BEFORE checking <55%, adds +20% of original target', () => {
  const slot20 = [{ ...makeCardInstance('st_03'), base_prob: 100, base_relief: 20, effects: [] }];
  const resPass = simulateWeek({
    runSeed: 'boss02_pass',
    week: 3,
    slots: slot20,
    bossId: 'boss_02',
    weekTarget: 100,
    isFinalWeek: true,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  assert.equal(resPass.stats.boss02Triggered, false);
  assert.equal(resPass.target, 100);

  const resFail = simulateWeek({
    runSeed: 'boss02_fail',
    week: 3,
    slots: slot20,
    bossId: 'boss_02',
    weekTarget: 200,
    isFinalWeek: true,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  assert.equal(resFail.stats.boss02Triggered, true);
  assert.equal(resFail.target, 240);
});

test('10. round_barrage_events vs round_barrage_score separation (device barrages excluded from Route 4 score)', () => {
  const slots = [
    { ...makeCardInstance('rp_01'), base_prob: 100, base_relief: 10, effects: [{ type: 'REPEAT_SELF_CHANCE', chance: 100 }] },
    { ...makeCardInstance('st_04'), base_prob: 100, base_relief: 10, effects: [{ type: 'SPAWN_BARRAGE', count: 1, damage_each: 6 }] },
  ];
  const res = simulateWeek({
    runSeed: 'barrage_sep',
    week: 1,
    slots,
    deviceId: 'dev_06',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  assert.ok(res.stats.totalBarrageEvents > res.stats.totalBarrageScore, 'Device barrages must increment events but NOT score');
  assert.equal(res.stats.totalBarrageScore, 5, 'Card barrage fired once per day for 5 days = 5');
});

test('11. 6 Boss x 6 Tag blacklist determinism: banned combinations (incl. boss_05 x tag_first_crit_block) never appear', () => {
  assert.ok(BOSS_TAG_BLACKLIST.boss_05.has('tag_first_crit_block'), 'boss_05 x tag_first_crit_block must be banned');
  const allBossIds = BOSSES.map((b) => b.id);
  for (let s = 1; s <= 2000; s++) {
    const { bossId, bossTagId } = selectBossAndTag(`tag_seed_${s}`, allBossIds, true);
    const banned = BOSS_TAG_BLACKLIST[bossId];
    assert.ok(!banned.has(bossTagId), `Banned combo ${bossId} + ${bossTagId} generated on seed ${s}`);
  }
});

test('12. cold_safe fixed upgrade_mode preserves base_prob and scales base_relief x1.5 per level', () => {
  const c = makeCardInstance('cd_01', 2);
  const st = getUpgradedStats(c);
  assert.equal(st.prob, c.base_prob, 'cold_safe must never raise trigger prob');
  assert.equal(st.relief, c.base_relief * 2.25, 'cold_safe Lv2 must multiply relief x2.25');
});

test('13. Default devices: dev_05_B, dev_03_T2, dev_02_V2 emit 0 fixed barrages and respect updated caps', () => {
  const coldOnly = [{ ...makeCardInstance('cd_01'), base_prob: 5, base_relief: 10, effects: [] }];
  const r05 = simulateWeek({
    runSeed: 'v032_d05',
    week: 1,
    slots: coldOnly,
    deviceId: 'dev_05',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  assert.equal(r05.stats.totalBarrageEvents, 0, 'dev_05_B must not emit fixed device barrages');

  const noCold = [{ ...makeCardInstance('st_03'), base_prob: 100, base_relief: 10, effects: [] }];
  const r03NoCold = simulateWeek({
    runSeed: 'v032_d03_nc',
    week: 1,
    slots: noCold,
    deviceId: 'dev_03',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  for (const dl of r03NoCold.stats.dayLogs) {
    assert.ok(Math.abs(dl.dayRelief - 10) < 1e-6 || Math.abs(dl.dayRelief - 20) < 1e-6, `dev_03_T2 charged without cold slot: ${dl.dayRelief}`);
  }
  assert.equal(r03NoCold.stats.totalBarrageEvents, 0);

  const highOv = [{ ...makeCardInstance('ov_01'), base_prob: 260, base_relief: 20, effects: [] }];
  const r02 = simulateWeek({
    runSeed: 'v032_d02',
    week: 1,
    slots: highOv,
    deviceId: 'dev_02',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  assert.equal(r02.stats.dayLogs[0].roundTriggerEvents, 1);
  assert.equal(r02.stats.totalBarrageEvents, 0, 'dev_02_V2 must not emit free barrage');
  assert.ok(
    Math.abs(r02.stats.dayLogs[0].dayRelief - 40) < 1e-6 || Math.abs(r02.stats.dayLogs[0].dayRelief - 80) < 1e-6,
    `dev_02_V2 expected 40 or 80, got ${r02.stats.dayLogs[0].dayRelief}`
  );
});

test('14. Stage A device pricing (10/5) and restored dev_04 (+10%/1.16x) & dev_06 (1.18x / cap 2 / dmg 7)', () => {
  for (const d of DEVICES) {
    assert.equal(d.price, 10, `${d.id} price must be 10`);
    assert.equal(d.refund, 5, `${d.id} refund must be 5`);
  }
  // dev_04: slot 0 = 10, slot 1 = 10*1.16 = 11.6, slot 2 = 100*1.16 = 116 -> total 137.6
  const ovSlots = [
    { ...makeCardInstance('st_03'), base_prob: 100, base_relief: 10, effects: [] },
    { ...makeCardInstance('st_03'), base_prob: 100, base_relief: 10, effects: [] },
    { ...makeCardInstance('st_03'), base_prob: 100, base_relief: 100, effects: [] },
  ];
  const r04 = simulateWeek({
    runSeed: 'v032_d04',
    week: 1,
    slots: ovSlots,
    deviceId: 'dev_04',
    weekTarget: 9999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  const hasExact = r04.stats.dayLogs.some((dl) => Math.abs(dl.dayRelief - 137.6) < 1e-6);
  assert.ok(hasExact, `Expected dev_04 non-crit day relief 137.6, got ${r04.stats.dayLogs.map((d) => d.dayRelief)}`);
});

test('15. v0.3.2 W1 starter devices eliminate auto-win (dev_05_B, dev_03_T2, dev_01, dev_04 all < 92%)', () => {
  const starter = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  const N = 10000;
  for (const devId of ['dev_05', 'dev_03', 'dev_01', 'dev_04']) {
    let wins = 0;
    for (let s = 1; s <= N; s++) {
      const res = simulateWeek({
        runSeed: `v032_w1_${s}`,
        week: 1,
        slots: starter,
        deviceId: devId,
        weekTarget: 180,
      });
      if (res.cleared) wins++;
    }
    const wr = (wins / N) * 100;
    assert.ok(wr > 73.0 && wr < 92.0, `v0.3.2 ${devId} W1 expected in (73%, 92%), got ${wr.toFixed(2)}%`);
  }
});

test('16. Stage A dev_06 restored: derived relief +18%, mirror cap 2/day, mirror dmg 7, never adds real triggers', () => {
  const slots = [
    { ...makeCardInstance('rp_01'), base_prob: 100, base_relief: 100, effects: [{ type: 'REPEAT_SELF_CHANCE', chance: 100 }] },
    { ...makeCardInstance('rp_04'), base_prob: 100, base_relief: 100, effects: [{ type: 'REPEAT_SELF_CHANCE', chance: 100 }] },
  ];
  const res = simulateWeek({
    runSeed: 'v032_d06_cap2',
    week: 2,
    slots,
    deviceId: 'dev_06',
    weekTarget: 99999,
    options: { critFreeBarrage: false, enableCombos: false },
  });
  // 2 slots * (1 main + 2 self-repeats) = 6 real events; 4 derived repeats capped at 2 mirrors => score = 8; barrage = 2*7 = 14/day
  const d1 = res.stats.dayLogs[0];
  assert.equal(d1.roundTriggerEvents, 6);
  assert.equal(d1.roundTriggerScore, 8);
  assert.equal(res.stats.dev06MirrorCount, 10, '2 mirrors/day * 5 days = 10');
  assert.equal(res.stats.dev06MirrorBarrageRelief, 70, '2 * 7 * 5 days = 70');
});

test('17. §3.3 Boundary 1: Lineup uniqueness, swapped-out Lv0 pool return, deterministic exhaustion fallback & zero RNG pollution', () => {
  // Swapped-out Lv2 card returns to candidate pool and MUST appear at Lv0 when re-offered
  const owned = [makeCardInstance('ov_01', 2), makeCardInstance('ov_02', 0), makeCardInstance('ov_03', 0)];
  const { nextSlots, replacedCard } = applySlotSwap(owned, 0, makeCardInstance('ov_04', 0));
  assert.equal(replacedCard.id, 'ov_01');
  assert.equal(replacedCard.upgrade_level, 0, 'Departed card must return to pool at Lv0');
  const rngReturn = createStreamRng('return_pool_seed', 'draft');
  let sawOv01AtLv0 = false;
  for (let i = 0; i < 120; i++) {
    const offer = drawDraftOptions({ draftRng: rngReturn, week: 1, count: 3, ownedCards: nextSlots });
    for (const c of offer) {
      assert.ok(!nextSlots.some((s) => s.id === c.id), `Duplicate equipped card ${c.id} offered`);
      if (c.id === 'ov_01') {
        assert.equal(c.upgrade_level, 0, 'Returned card must be offered at Lv0');
        sawOv01AtLv0 = true;
      }
    }
    const ids = new Set(offer.map((c) => c.id));
    assert.equal(ids.size, offer.length, 'Offer itself must contain unique card_ids');
  }
  assert.ok(sawOv01AtLv0, 'Swapped-out card ov_01 should re-enter candidate pool');

  // Pity injection must NOT bypass lineup uniqueness if already equipped
  const alreadyHasEndgame = [makeCardInstance('ov_09', 0), makeCardInstance('ov_01', 0)];
  const offerPityDup = drawDraftOptions({
    draftRng: createStreamRng('pity_dup', 'draft'),
    week: 2,
    count: 3,
    ownedCards: alreadyHasEndgame,
    forceEndgameCardId: 'ov_09',
  });
  assert.ok(!offerPityDup.some((c) => c.id === 'ov_09'), 'Pity must never duplicate already-equipped endgame card');

  // Pool exhaustion deterministic fallback (equip ALL 27 slice cards -> falls back cleanly to unequipped STARTER_CARDS without hanging)
  const allSliceOwned = SLICE_CARDS.map((c) => makeCardInstance(c.id, 0));
  const battleSeedInt = seedToInt('exhaust_seed');
  const battleBefore = battleRoll100(battleSeedInt, 1, 1, 0, 0, 'main_roll');
  const exhaustedA = drawDraftOptions({
    draftRng: createStreamRng('exhaust_seed', 'draft'),
    week: 3,
    count: 3,
    ownedCards: allSliceOwned,
  });
  const exhaustedB = drawDraftOptions({
    draftRng: createStreamRng('exhaust_seed', 'draft'),
    week: 3,
    count: 3,
    ownedCards: allSliceOwned,
  });
  const battleAfter = battleRoll100(battleSeedInt, 1, 1, 0, 0, 'main_roll');
  assert.deepEqual(
    exhaustedA.map((c) => c.id),
    exhaustedB.map((c) => c.id),
    'Exhaustion fallback must be 100% deterministic'
  );
  assert.equal(exhaustedA.length, 3);
  assert.deepEqual(exhaustedA.map((c) => c.id), ['st_01', 'st_02', 'st_03']);
  assert.equal(battleBefore, battleAfter, 'Exhaustion fallback must never pollute battle RNG');

  // Extreme exhaustion: equip ALL 27 slice + ALL 4 starter cards -> returns [] cleanly without hanging
  const allOwned = [...allSliceOwned, ...STARTER_CARDS.map((c) => makeCardInstance(c.id, 0))];
  const emptyOffer = drawDraftOptions({
    draftRng: createStreamRng('exhaust_all', 'draft'),
    week: 4,
    count: 3,
    ownedCards: allOwned,
  });
  assert.equal(emptyOffer.length, 0);
});

test('18. §3.3 Boundary 2: W2 endgame visibility pity commitment (>=2 cards) & max 1 route rebind before pity fires', () => {
  // 1 card of a route does NOT commit yet
  let st = resolveRouteCommitment(
    [makeCardInstance('ov_01'), makeCardInstance('st_02'), makeCardInstance('st_03'), makeCardInstance('st_04')],
    {}
  );
  assert.equal(st.committedRoute, null);
  assert.equal(st.rebindCount, 0);

  // 2 overflow cards -> commits to overflow
  st = resolveRouteCommitment(
    [makeCardInstance('ov_01'), makeCardInstance('ov_02'), makeCardInstance('st_03'), makeCardInstance('st_04')],
    st
  );
  assert.equal(st.committedRoute, 'overflow');
  assert.equal(st.rebindCount, 0);
  assert.equal(getRouteEndgameId(st.committedRoute), 'ov_09');

  // Pivot to 3 cold cards before pity fires -> allowed ONCE (rebindCount = 1)
  st = resolveRouteCommitment(
    [makeCardInstance('cd_01'), makeCardInstance('cd_02'), makeCardInstance('cd_03'), makeCardInstance('ov_01')],
    st
  );
  assert.equal(st.committedRoute, 'cold');
  assert.equal(st.rebindCount, 1);

  // Second pivot attempt to 3 repeat cards -> blocked by maxRebinds = 1
  st = resolveRouteCommitment(
    [makeCardInstance('rp_01'), makeCardInstance('rp_02'), makeCardInstance('rp_03'), makeCardInstance('cd_01')],
    st
  );
  assert.equal(st.committedRoute, 'cold', 'Second rebind must be rejected once maxRebinds=1 is reached');
  assert.equal(st.rebindCount, 1);

  // Rebind is also blocked after pityUsed = true even if rebindCount = 0
  const postPity = resolveRouteCommitment(
    [makeCardInstance('rp_01'), makeCardInstance('rp_02'), makeCardInstance('rp_03'), makeCardInstance('ov_01')],
    { committedRoute: 'overflow', rebindCount: 0, pityUsed: true }
  );
  assert.equal(postPity.committedRoute, 'overflow', 'Cannot rebind after pity already fired');
});

test('19. §3.3 Boundary 3: Slot Lv1 inheritance cap, zero upgrade duplication, and strict upgrade_mode non-leakage', () => {
  // Replacing a Lv2 cold_safe card (cd_01) with a Lv0 standard card (ov_09) inherits ONLY Lv1 and keeps standard upgrade_mode
  const line = [makeCardInstance('cd_01', 2), makeCardInstance('st_02', 0)];
  const r1 = applySlotSwap(line, 0, makeCardInstance('ov_09', 0), { slotInheritLv1: true });
  assert.equal(r1.installedCard.id, 'ov_09');
  assert.equal(r1.installedCard.upgrade_level, 1, 'Lv2 departing card grants at most Lv1');
  assert.equal(r1.installedCard.upgrade_mode, 'standard', 'MUST NOT inherit cold_safe upgrade_mode from cd_01');
  assert.equal(r1.replacedCard.upgrade_level, 0, 'Departing cd_01 must reset to Lv0');

  // Reverse direction: replacing a Lv1 standard card (ov_01) with a Lv0 cold_safe card (cd_02) keeps cold_safe upgrade_mode!
  const line2 = [makeCardInstance('ov_01', 1), makeCardInstance('st_02', 0)];
  const r2 = applySlotSwap(line2, 0, makeCardInstance('cd_02', 0), { slotInheritLv1: true });
  assert.equal(r2.installedCard.upgrade_level, 1);
  assert.equal(r2.installedCard.upgrade_mode, 'cold_safe', 'MUST NOT inherit standard upgrade_mode from ov_01');

  // Lv0 departing card grants Lv0 (no free upgrade)
  const r3 = applySlotSwap(line2, 1, makeCardInstance('rp_09', 0), { slotInheritLv1: true });
  assert.equal(r3.installedCard.upgrade_level, 0, 'Replacing Lv0 slot must not grant free upgrade');

  // Lv1 incoming (Overtime Scheme B) replacing Lv2 slot caps cleanly at Lv1 (does NOT stack to Lv2)
  const r4 = applySlotSwap(line, 0, makeCardInstance('ov_07', 1), { slotInheritLv1: true });
  assert.equal(r4.installedCard.upgrade_level, 1, 'Scheme B Lv1 incoming replacing Lv2 must not exceed Lv1 via inheritance');

  // Swap-out / swap-back anti-duplication: cannot multiply upgrades by cycling cards
  const r5 = applySlotSwap(r1.nextSlots, 0, r1.replacedCard, { slotInheritLv1: true });
  assert.equal(r5.installedCard.upgrade_level, 1, 'Swapping back Lv0 cd_01 into Lv1 slot gives Lv1, never Lv2');
  assert.equal(r5.replacedCard.upgrade_level, 0, 'ov_09 departs at Lv0');
});

test('20. GDD §3.4 secondary effect non-inflation: ON_COLD_PROC does NOT scale with cold_safe upgrade_level', () => {
  // cd_01: base_prob 32%, base_relief 10, ON_COLD_PROC relief 12
  // Force cold (base_prob: 5) on a seed where Day 1 is cold for both Lv0 and Lv2
  const lv0 = [{ ...makeCardInstance('cd_01', 0), base_prob: 5 }];
  const lv2 = [{ ...makeCardInstance('cd_01', 2), base_prob: 5 }];
  let checkedColdDay = false;
  for (let s = 1; s <= 50; s++) {
    const r0 = simulateWeek({ runSeed: `cold_noinf_${s}`, week: 1, slots: lv0, weekTarget: 9999, options: { enableCombos: false, critFreeBarrage: false } });
    const r2 = simulateWeek({ runSeed: `cold_noinf_${s}`, week: 1, slots: lv2, weekTarget: 9999, options: { enableCombos: false, critFreeBarrage: false } });
    if (r0.stats.dayLogs[0].roundColdSlots === 1) {
      assert.equal(r0.stats.dayLogs[0].dayRelief, 12, 'Lv0 ON_COLD_PROC must deal exact 12');
      assert.equal(r2.stats.dayLogs[0].dayRelief, 12, 'Lv2 cold_safe ON_COLD_PROC must ALSO deal exact 12 (no 1.5^lv inflation)');
      checkedColdDay = true;
      break;
    }
  }
  assert.ok(checkedColdDay);
});

test('21. Stage A rarity integrity: no common card unconditionally dominates epics/endgames in matching route contexts', () => {
  // Check each route: replacing the route's endgame card with ANY common card from the same route MUST lower expected daily relief
  const ovEndgame = previewGreedyOrder(
    ['ov_01', 'ov_04', 'ov_07', 'ov_08', 'ov_09'].map((id) => makeCardInstance(id, 1)),
    'dev_04',
    'boss_02',
    null
  );
  const ovBaseScore = analyticalOrderScore(ovEndgame, 'dev_04', 'boss_02', null);
  for (const cid of ['ov_02', 'ov_03']) {
    const swapped = previewGreedyOrder(
      ['ov_01', 'ov_04', 'ov_07', 'ov_08', cid].map((id) => makeCardInstance(id, 1)),
      'dev_04',
      'boss_02',
      null
    );
    assert.ok(
      analyticalOrderScore(swapped, 'dev_04', 'boss_02', null) < ovBaseScore,
      `Common ${cid} must not beat ov_09 in overflow lineup`
    );
  }

  const cdEndgame = previewGreedyOrder(
    ['cd_01', 'cd_04', 'cd_07', 'cd_08', 'cd_09'].map((id) => makeCardInstance(id, 1)),
    'dev_05',
    'boss_03',
    null
  );
  const cdBaseScore = analyticalOrderScore(cdEndgame, 'dev_05', 'boss_03', null);
  for (const cid of ['cd_02', 'cd_03']) {
    const swapped = previewGreedyOrder(
      ['cd_01', 'cd_04', 'cd_07', 'cd_08', cid].map((id) => makeCardInstance(id, 1)),
      'dev_05',
      'boss_03',
      null
    );
    assert.ok(
      analyticalOrderScore(swapped, 'dev_05', 'boss_03', null) < cdBaseScore,
      `Common ${cid} must not beat cd_09 in cold lineup`
    );
  }

  const rpEndgame = previewGreedyOrder(
    ['rp_01', 'rp_04', 'rp_07', 'rp_08', 'rp_09'].map((id) => makeCardInstance(id, 1)),
    'dev_06',
    'boss_03',
    null
  );
  const rpBaseScore = analyticalOrderScore(rpEndgame, 'dev_06', 'boss_03', null);
  for (const cid of ['rp_02', 'rp_03']) {
    const swapped = previewGreedyOrder(
      ['rp_01', 'rp_04', 'rp_07', 'rp_08', cid].map((id) => makeCardInstance(id, 1)),
      'dev_06',
      'boss_03',
      null
    );
    assert.ok(
      analyticalOrderScore(swapped, 'dev_06', 'boss_03', null) < rpBaseScore,
      `Common ${cid} must not beat rp_09 in repeat lineup`
    );
  }
});

test('22. Stage B 7-group telemetry accounting integrity (totalRelief === progress, overflow/cold/repeat/combo tracked)', () => {
  const ovDeck = ['ov_07', 'ov_04', 'ov_06', 'ov_08', 'ov_09'].map((id) => makeCardInstance(id, 1));
  const resOv = simulateWeek({ runSeed: 'tel_ov', week: 4, slots: ovDeck, deviceId: 'dev_04', weekTarget: 5000 });
  assert.ok(Math.abs(resOv.stats.totalRelief - resOv.progress) < 1e-6, 'totalRelief must match progress exactly');
  assert.ok(resOv.stats.overflowPeffSlots > 0, 'Restored overflow lineup must genuinely reach P_eff > 100%');
  assert.ok(resOv.stats.ov09BonusRelief > 0, 'ov_09 endgame streak bonus must fire');

  const cdDeck = ['cd_01', 'cd_04', 'cd_07', 'cd_08', 'cd_09'].map((id) => makeCardInstance(id, 1));
  const resCd = simulateWeek({ runSeed: 'tel_cd', week: 4, slots: cdDeck, deviceId: 'dev_05', weekTarget: 5000 });
  assert.ok(Math.abs(resCd.stats.totalRelief - resCd.progress) < 1e-6);
  assert.ok(resCd.stats.coldProcRelief > 0 && resCd.stats.cd09BonusRelief > 0, 'Cold proc & cd_09 burst must fire');

  const rpDeck = ['rp_01', 'rp_04', 'rp_07', 'rp_08', 'rp_09'].map((id) => makeCardInstance(id, 1));
  const resRp = simulateWeek({ runSeed: 'tel_rp', week: 4, slots: rpDeck, deviceId: 'dev_06', weekTarget: 5000 });
  assert.ok(Math.abs(resRp.stats.totalRelief - resRp.progress) < 1e-6);
  assert.ok(resRp.stats.selfRepeatCount + resRp.stats.leftRerollCount > 0, 'Repeat derived triggers must fire');
  assert.ok(resRp.stats.rp09BonusRelief > 0, 'rp_09 trigger-score burst must fire');
});

test('23. drawShopDevices Fisher-Yates fixed-seed snapshot & exclusion determinism', () => {
  const cases = [
    { seed: 'shop_snap_1', cur: null, ban: null, expected: ['dev_04', 'dev_06'] },
    { seed: 'shop_snap_2', cur: 'dev_05', ban: null, expected: ['dev_04', 'dev_01'] },
    { seed: 'shop_snap_3', cur: 'dev_04', ban: 'dev_06', expected: ['dev_03', 'dev_01'] },
    { seed: 'shop_snap_4', cur: null, ban: 'dev_02', expected: ['dev_03', 'dev_01'] },
  ];
  for (const tc of cases) {
    const offerA = drawShopDevices({
      draftRng: createStreamRng(tc.seed, 'draft', 'shop'),
      currentDeviceId: tc.cur,
      bannedDeviceId: tc.ban,
      count: 2,
    });
    const offerB = drawShopDevices({
      draftRng: createStreamRng(tc.seed, 'draft', 'shop'),
      currentDeviceId: tc.cur,
      bannedDeviceId: tc.ban,
      count: 2,
    });
    const idsA = offerA.map((d) => d.id);
    const idsB = offerB.map((d) => d.id);
    assert.deepEqual(idsA, tc.expected, `Snapshot mismatch for ${tc.seed}`);
    assert.deepEqual(idsA, idsB, `Non-deterministic shop draw for ${tc.seed}`);
    assert.equal(new Set(idsA).size, idsA.length, 'Shop offer must not duplicate devices');
    if (tc.cur) assert.ok(!idsA.includes(tc.cur), 'Shop offer must exclude currentDeviceId');
    if (tc.ban) assert.ok(!idsA.includes(tc.ban), 'Shop offer must exclude bannedDeviceId');
  }
});

test('24. combo_cold dual threshold (triggers=1 blocked, >=2 fires 2x8 + x1.32) & derived triggers never recurse ON_COLD_PROC', () => {
  // Case A: 2 cold slots (cd_01 + plain st_03 forced cold) -> roundColdSlots=2, coldCardTriggersToday=1 => combo_cold MUST NOT fire
  const singleColdCardSlots = [
    { ...makeCardInstance('cd_01'), base_prob: 5, base_relief: 10 },
    { ...makeCardInstance('st_03'), base_prob: 5, base_relief: 10, effects: [] },
  ];
  const resSingle = simulateWeek({
    runSeed: 'combo_cold_dual_1',
    week: 1,
    slots: singleColdCardSlots,
    weekTarget: 9999,
    options: { critFreeBarrage: false, recordEvents: true },
  });
  const bothColdDay1 = resSingle.stats.dayLogs.find((d) => d.roundColdSlots === 2);
  assert.ok(bothColdDay1, 'Expected at least 1 day with 2 cold slots');
  assert.equal(resSingle.stats.combosFired.cold, 0, 'combo_cold must NOT fire when coldCardTriggersToday === 1');

  // Case B: 2 cold cards both going cold (cd_01 + cd_02 forced cold) -> roundColdSlots=2, coldCardTriggersToday=2 => fires 2x8 + x1.32 next day
  const dualColdCardSlots = [
    { ...makeCardInstance('cd_01'), base_prob: 5, base_relief: 10 },
    { ...makeCardInstance('cd_02'), base_prob: 5, base_relief: 11 },
  ];
  const resDual = simulateWeek({
    runSeed: 'combo_cold_dual_2',
    week: 1,
    slots: dualColdCardSlots,
    weekTarget: 9999,
    options: { critFreeBarrage: false, recordEvents: true },
  });
  assert.ok(resDual.stats.combosFired.cold >= 1, 'combo_cold must fire when roundColdSlots>=2 and coldCardTriggersToday>=2');
  const fireDay = resDual.stats.dayLogs.find((d) => d.events.some((e) => e.step === 'combo' && e.comboId === 'combo_cold'));
  assert.ok(fireDay, 'Expected combo_cold event in dayLogs');
  const comboEv = fireDay.events.find((e) => e.step === 'combo' && e.comboId === 'combo_cold');
  assert.equal(comboEv.relief, 16, 'combo_cold must emit 2x8=16 barrage relief');
  assert.equal(comboEv.nextDayColdMult, 1.32, 'combo_cold must grant x1.32 next-day cold mult');

  // Case C: Derived trigger (TRIGGER_LEFT_CHANCE / REPEAT_SELF_CHANCE) NEVER recursively triggers ON_COLD_PROC
  const derivedColdTestSlots = [
    { ...makeCardInstance('cd_01'), base_prob: 5, base_relief: 10 },
    { ...makeCardInstance('rp_02'), base_prob: 100, base_relief: 10, effects: [{ type: 'TRIGGER_LEFT_CHANCE', chance: 100 }] },
  ];
  const resDerived = simulateWeek({
    runSeed: 'combo_cold_no_recurse',
    week: 1,
    slots: derivedColdTestSlots,
    weekTarget: 9999,
    options: { critFreeBarrage: false, recordEvents: true },
  });
  for (const dl of resDerived.stats.dayLogs) {
    const coldProcs = dl.events.filter((e) => e.step === 'cold_proc');
    assert.ok(coldProcs.length <= 1, 'Derived trigger must NEVER emit a second ON_COLD_PROC');
  }
});

test('25. simulateWeek recordEvents true vs false is bit-identical across bosses/devices/editions', () => {
  const testLineup = ['ov_01', 'cd_01', 'rp_01', 'rp_06', 'ov_09'].map((id, idx) => makeCardInstance(id, idx % 2));
  const configs = [
    { runSeed: 'rec_1', week: 1, deviceId: 'dev_01', specialEditionId: 'ed_04', bossId: null, bossTagId: null },
    { runSeed: 'rec_2', week: 2, deviceId: 'dev_03', specialEditionId: 'ed_03', bossId: null, bossTagId: null },
    { runSeed: 'rec_3', week: 4, deviceId: 'dev_06', specialEditionId: null, bossId: 'boss_05', bossTagId: 'tag_barrage_dampen' },
    { runSeed: 'rec_4', week: 4, deviceId: 'dev_02', specialEditionId: null, bossId: 'boss_02', bossTagId: 'tag_slot_tax' },
    { runSeed: 'rec_5', week: 4, deviceId: 'dev_05', specialEditionId: null, bossId: 'boss_03', bossTagId: 'tag_first_crit_block' },
  ];
  for (const cfg of configs) {
    const resOff = simulateWeek({ ...cfg, slots: testLineup, weekTarget: 1440, isFinalWeek: cfg.week === 4, options: { recordEvents: false } });
    const resOn = simulateWeek({ ...cfg, slots: testLineup, weekTarget: 1440, isFinalWeek: cfg.week === 4, options: { recordEvents: true } });

    assert.equal(resOn.cleared, resOff.cleared);
    assert.equal(resOn.clearDay, resOff.clearDay);
    assert.equal(resOn.progress, resOff.progress);
    assert.equal(resOn.target, resOff.target);
    assert.equal(resOn.hp, resOff.hp);
    assert.equal(resOn.heatGain, resOff.heatGain);
    assert.equal(resOn.abortedByThorns, resOff.abortedByThorns);
    assert.equal(resOn.stats.dayLogs.length, resOff.stats.dayLogs.length);

    for (let d = 0; d < resOff.stats.dayLogs.length; d++) {
      assert.equal(resOff.stats.dayLogs[d].events, undefined, 'recordEvents=false must not attach events');
      assert.ok(Array.isArray(resOn.stats.dayLogs[d].events) && resOn.stats.dayLogs[d].events.length > 0, 'recordEvents=true must emit events');
      const { events: _ev, ...onSummary } = resOn.stats.dayLogs[d];
      assert.deepEqual(onSummary, resOff.stats.dayLogs[d], `Day ${d + 1} summary must be bit-identical`);
    }

    const strippedOn = { ...resOn, stats: { ...resOn.stats, dayLogs: resOn.stats.dayLogs.map(({ events: _e, ...rest }) => rest) } };
    assert.deepEqual(strippedOn, resOff, `Full result mismatch for ${cfg.runSeed}`);
  }
});

test('26. _scoreOrderFast dev_03 valuation captures next-day x1.50 charge EV on cold/low-trigger lineups vs zero on pure overflow', () => {
  const coldLowTrigLineup = ['cd_01', 'cd_02', 'cd_03', 'cd_05'].map((id) => makeCardInstance(id, 1));
  const baseCold = analyticalOrderScore(coldLowTrigLineup, null, null, null);
  const dev03Cold = analyticalOrderScore(coldLowTrigLineup, 'dev_03', null, null);
  const dev03DeltaCold = dev03Cold - baseCold;
  assert.ok(dev03DeltaCold >= 4.0, `Expected realistic dev_03 EV >= +4.0 on cold lineup, got +${dev03DeltaCold.toFixed(2)}`);

  const pureOverflowLineup = ['ov_07', 'ov_04', 'ov_06', 'ov_09'].map((id) => makeCardInstance(id, 2));
  const baseOv = analyticalOrderScore(pureOverflowLineup, null, null, null);
  const dev03Ov = analyticalOrderScore(pureOverflowLineup, 'dev_03', null, null);
  const dev03DeltaOv = dev03Ov - baseOv;
  assert.ok(dev03DeltaOv < 0.5, `Expected near-zero dev_03 EV on 100%-hit overflow lineup, got +${dev03DeltaOv.toFixed(2)}`);
});
