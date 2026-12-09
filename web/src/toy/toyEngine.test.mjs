import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  INITIAL_HAND_IDS,
  INITIAL_POOL_IDS,
  TOY_CARDS,
  TOY_CARD_BY_ID,
  TOY_DISCLAIMER_NOTE,
} from './toyData.ts';
import {
  canOpenSupply,
  canPlayToyBPair,
  canUseCard,
  classifyToyBPair,
  continueNextSegment,
  createToyState,
  evaluateNightVerdict,
  finishNight,
  listAllOrderedPairs,
  playToyASegment,
  playToyBSegment,
  swapHandWithPool,
} from './toyEngine.ts';
import { getBilibiliJumpInfo, buildQuoteErrorReport } from '../lib/quoteCompliance.ts';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..', '..');

// Complete 42-pair exact regression fixture matching Rev 3.1 Table 4.4 + Scheme B unified high-mood cold-whiff
const PAIR_42_FIXTURE = [
  // c1 = story_01 (icebreak)
  { c1: 'story_01', c2: 'story_02', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_01', c2: 'story_03', category: 'cooldown', quietWhiff: false, bonus: [4, 0, 0], combo: [0, 0, -0.5], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_01', c2: 'story_04', category: 'positive', quietWhiff: false, bonus: [0, 0, 0], combo: [0.5, 0.5, 0.5], mood: ['warm', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_01', c2: 'story_05', category: 'signature', quietWhiff: false, bonus: [14, 14, 14], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false, sig: '【被迫营业笑！】' },
  { c1: 'story_01', c2: 'story_06', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_01', c2: 'story_07', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_02 (setup)
  { c1: 'story_02', c2: 'story_01', category: 'neutral', quietWhiff: false, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_02', c2: 'story_03', category: 'neutral', quietWhiff: false, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_02', c2: 'story_04', category: 'signature', quietWhiff: false, bonus: [6, 6, 6], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false, sig: '【假装没溜号！】' },
  { c1: 'story_02', c2: 'story_05', category: 'positive', quietWhiff: false, bonus: [4, 4, 4], combo: [0, 0, 0], mood: ['warm', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_02', c2: 'story_06', category: 'positive', quietWhiff: false, bonus: [10, 10, 10], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_02', c2: 'story_07', category: 'positive', quietWhiff: false, bonus: [10, 10, 10], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_03 (icebreak)
  { c1: 'story_03', c2: 'story_01', category: 'cooldown', quietWhiff: false, bonus: [4, 0, 0], combo: [0, 0, -0.5], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_03', c2: 'story_02', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_03', c2: 'story_04', category: 'positive', quietWhiff: false, bonus: [0, 0, 0], combo: [0.5, 0.5, 0.5], mood: ['warm', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_03', c2: 'story_05', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_03', c2: 'story_06', category: 'signature', quietWhiff: false, bonus: [14, 14, 14], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false, sig: '【逗号接高光！】' },
  { c1: 'story_03', c2: 'story_07', category: 'positive', quietWhiff: false, bonus: [8, 8, 8], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_04 (echo -> quietWhiff = true)
  { c1: 'story_04', c2: 'story_01', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_04', c2: 'story_02', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_04', c2: 'story_03', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_04', c2: 'story_05', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_04', c2: 'story_06', category: 'positive', quietWhiff: true, bonus: [6, 6, 6], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_04', c2: 'story_07', category: 'positive', quietWhiff: true, bonus: [6, 6, 6], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_05 (setup)
  { c1: 'story_05', c2: 'story_01', category: 'neutral', quietWhiff: false, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_05', c2: 'story_02', category: 'positive', quietWhiff: false, bonus: [4, 4, 4], combo: [0, 0, 0], mood: ['warm', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_05', c2: 'story_03', category: 'neutral', quietWhiff: false, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_05', c2: 'story_04', category: 'positive', quietWhiff: false, bonus: [0, 0, 0], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_05', c2: 'story_06', category: 'positive', quietWhiff: false, bonus: [10, 10, 10], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_05', c2: 'story_07', category: 'positive', quietWhiff: false, bonus: [10, 10, 10], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_06 (punchline -> quietWhiff = true)
  { c1: 'story_06', c2: 'story_01', category: 'cooldown', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_06', c2: 'story_02', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_06', c2: 'story_03', category: 'cooldown', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_06', c2: 'story_04', category: 'positive', quietWhiff: true, bonus: [0, 0, 0], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_06', c2: 'story_05', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_06', c2: 'story_07', category: 'positive', quietWhiff: true, bonus: [0, 0, 8], combo: [0, 0, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  // c1 = story_07 (punchline -> quietWhiff = true)
  { c1: 'story_07', c2: 'story_01', category: 'cooldown', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_07', c2: 'story_02', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_07', c2: 'story_03', category: 'cooldown', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['warm', 'warm', 'warm'], coolHyped: true },
  { c1: 'story_07', c2: 'story_04', category: 'positive', quietWhiff: true, bonus: [0, 0, 0], combo: [0.5, 0.5, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
  { c1: 'story_07', c2: 'story_05', category: 'neutral', quietWhiff: true, bonus: [0, 0, 0], combo: [0, 0, 0], mood: ['quiet', 'warm', 'hyped'], coolHyped: false },
  { c1: 'story_07', c2: 'story_06', category: 'positive', quietWhiff: true, bonus: [0, 0, 8], combo: [0, 0, 0.5], mood: ['hyped', 'hyped', 'hyped'], coolHyped: false },
];

test('1. Toy data: 7 cards match quotes_pool O6 metadata, 21 unique near-window danmaku, 4+3 split', () => {
  assert.equal(TOY_CARDS.length, 7);
  assert.equal(INITIAL_HAND_IDS.length, 4);
  assert.equal(INITIAL_POOL_IDS.length, 3);
  const union = new Set([...INITIAL_HAND_IDS, ...INITIAL_POOL_IDS]);
  assert.equal(union.size, 7);

  const quotesPool = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'data', 'curated', 'quotes_pool_v3.0.json'), 'utf8')
  );
  const byQuoteId = new Map(quotesPool.quotes.map((q) => [q.quote_id, q]));

  const danmakuIds = new Set();
  for (const card of TOY_CARDS) {
    assert.ok(card.poolHint.length <= 14, `${card.id} poolHint exceeds 14 chars: ${card.poolHint}`);
    const ref = byQuoteId.get(card.quote_id);
    assert.ok(ref, `Missing quote ${card.quote_id} in quotes_pool_v3.0.json`);
    assert.equal(card.verbatim_quote, ref.verbatim_quote);
    assert.equal(card.bvid, ref.bvid);
    assert.equal(card.hms, ref.hms);
    assert.equal(card.clip_start_sec, ref.clip_start_sec);
    assert.equal(card.askbox_state, 'streamer_self_statement');
    assert.equal(card.allow_bilibili_jump, true);

    const jump = getBilibiliJumpInfo(card);
    assert.equal(jump.allowed, true);
    const errReport = buildQuoteErrorReport({
      quote: card,
      packVersion: 'v4.0-toy-rev3.1',
      displayedText: card.verbatim_quote,
      reportedAt: '2026-12-09T14:00:00Z',
    });
    assert.equal(errReport.jump_allowed, true);
    assert.equal(TOY_DISCLAIMER_NOTE, '*筛选由AI完成，可能存在不准确的情况');

    assert.equal(card.danmaku.length, 3);
    for (const dm of card.danmaku) {
      assert.equal(dm.contextRelation, 'near_quote_window');
      assert.equal(dm.semanticRelation, 'direct_context_reply');
      assert.equal(danmakuIds.has(dm.danmakuSourceId), false, `Duplicate danmaku id ${dm.danmakuSourceId}`);
      danmakuIds.add(dm.danmakuSourceId);
    }
  }
  assert.equal(danmakuIds.size, 21);
});

test('2. Atomic 4+3 swap preserves exclusivity before Seg 1 and locks permanently after Seg 1', () => {
  let state = createToyState('toy_a');
  assert.equal(canOpenSupply(state), true);

  state = swapHandWithPool(state, 'story_03', 'story_06');
  assert.deepEqual(state.handIds, ['story_01', 'story_02', 'story_04', 'story_03']);
  assert.deepEqual(state.poolIds, ['story_06', 'story_05', 'story_07']);
  assert.equal(new Set([...state.handIds, ...state.poolIds]).size, 7);

  // Swap back again before Seg 1
  state = swapHandWithPool(state, 'story_06', 'story_03');
  assert.deepEqual(state.handIds, ['story_01', 'story_02', 'story_04', 'story_06']);

  // Swap story_03 in and start Segment 1
  state = swapHandWithPool(state, 'story_03', 'story_06');
  state = playToyASegment(state, 'story_03', 'deadpan_save');
  assert.equal(state.segmentsLeft, 2);
  assert.equal(canOpenSupply(state), false);
  assert.throws(() => swapHandWithPool(state, 'story_06', 'story_01'), /锁定/);
});

test('3. Toy A 2x3 matrix covers all 6 states including natural #3 bottle-shield high-mood save', () => {
  // quiet + ride_meme => cold whiff (50% floor, combo 1.0, mood quiet)
  let s = createToyState('toy_a');
  s = playToyASegment(s, 'story_02', 'ride_meme');
  assert.equal(s.lastResolution.isColdWhiff, true);
  assert.equal(s.lastResolution.segVibe, 9); // floor(18 * 0.5)
  assert.equal(s.comboMult, 1.0);
  assert.equal(s.roomMood, 'quiet');

  // quiet + deadpan_save on icebreak => jumps straight to hyped, +0.5x
  s = continueNextSegment(s);
  s = playToyASegment(s, 'story_01', 'deadpan_save');
  assert.equal(s.roomMood, 'hyped');
  assert.equal(s.comboMult, 1.5);

  // hyped + deadpan_save on echo (story_04) => preserves hyped and keeps combo (NOT cold whiff)
  s = continueNextSegment(s);
  s = playToyASegment(s, 'story_04', 'deadpan_save');
  assert.equal(s.roomMood, 'hyped');
  assert.equal(s.comboMult, 1.5);
  assert.equal(s.lastResolution.isColdWhiff, false);
  assert.equal(s.lastResolution.isCooldown, false);

  // Natural path: Seg 1 story_03 + deadpan_save sets bottleShield & hyped
  let w = createToyState('toy_a');
  w = swapHandWithPool(w, 'story_03', 'story_04');
  w = playToyASegment(w, 'story_03', 'deadpan_save');
  assert.equal(w.bottleShield, true);
  assert.equal(w.roomMood, 'hyped');
  assert.equal(w.comboMult, 1.5);

  // Seg 2: hyped + deadpan_save non-echo => Scheme B unified cold whiff, NATURALLY saved by bottleShield!
  w = continueNextSegment(w);
  w = playToyASegment(w, 'story_02', 'deadpan_save');
  assert.equal(w.lastResolution.isColdWhiff, true);
  assert.equal(w.lastResolution.shieldSaved, true);
  assert.equal(w.lastResolution.coldPenalty, 0);
  assert.equal(w.lastResolution.segVibe, 18); // round(18 * max(1.0, 1.5 - 0.5))
  assert.equal(w.roomMood, 'warm');
  assert.equal(w.comboMult, 1.0);
  assert.equal(w.bottleShield, false);
  assert.equal(w.smoothThreadBonus, 0); // whiff does not write next-segment smoothThread

  // Seg 3: warm + ride_meme => (22 + 6) * 1.5 * 2 (finisher!) = 84
  w = continueNextSegment(w);
  w = playToyASegment(w, 'story_06', 'ride_meme');
  assert.equal(w.lastResolution.finisherDouble, true);
  assert.equal(w.lastResolution.segVibe, 84);
});

test('4. Toy B 42/42 ordered pair exact fixture asserts bonus, comboDelta, moodNext, quietWhiff & isCooldown per pair', () => {
  const pairs = listAllOrderedPairs();
  assert.equal(pairs.length, 42);
  assert.equal(PAIR_42_FIXTURE.length, 42);

  // Check 0.55 calibrated white values across all 7 cards
  const expectedBaseB = {
    story_01: 11,
    story_02: 10,
    story_03: 10,
    story_04: 8,
    story_05: 11,
    story_06: 12,
    story_07: 11,
  };
  for (const [id, baseB] of Object.entries(expectedBaseB)) {
    assert.equal(TOY_CARD_BY_ID[id].baseB, baseB);
    assert.equal(Math.round(TOY_CARD_BY_ID[id].baseA * 0.55), baseB);
  }

  const fixtureMap = new Map(PAIR_42_FIXTURE.map((row) => [`${row.c1}->${row.c2}`, row]));
  assert.equal(fixtureMap.size, 42);

  const moods = ['quiet', 'warm', 'hyped'];
  const categoryCounts = { signature: 0, positive: 0, neutral: 0, cooldown: 0 };
  let quietWhiffCount = 0;

  for (const [c1, c2] of pairs) {
    const key = `${c1.id}->${c2.id}`;
    const exp = fixtureMap.get(key);
    assert.ok(exp, `Missing fixture entry for ${key}`);

    for (let mIdx = 0; mIdx < moods.length; mIdx++) {
      const m = moods[mIdx];
      const cls = classifyToyBPair(c1, c2, m);
      assert.equal(cls.category, exp.category, `${key}@${m}: category mismatch`);
      assert.equal(cls.quietWhiff, exp.quietWhiff, `${key}@${m}: quietWhiff mismatch`);
      assert.equal(cls.bonus, exp.bonus[mIdx], `${key}@${m}: bonus mismatch`);
      assert.equal(cls.comboDelta, exp.combo[mIdx], `${key}@${m}: comboDelta mismatch`);
      assert.equal(cls.moodNext, exp.mood[mIdx], `${key}@${m}: moodNext mismatch`);
      assert.equal(cls.isCooldown, m === 'hyped' ? exp.coolHyped : false, `${key}@${m}: isCooldown mismatch`);
      if (exp.sig) {
        assert.equal(cls.signatureName, exp.sig, `${key}@${m}: signatureName mismatch`);
      }
      assert.ok(cls.label.length > 0);
      assert.ok(cls.description.length > 0);
    }

    categoryCounts[exp.category] += 1;
    if (exp.quietWhiff) quietWhiffCount += 1;
  }

  assert.deepEqual(categoryCounts, { signature: 3, positive: 21, neutral: 12, cooldown: 6 });
  assert.equal(quietWhiffCount, 18);
});

test('5. Toy B reuse limits, non-self-pair, and consecutive ordered pair rule ((A,B)->(A,B) blocked, (A,B)->(B,A) allowed)', () => {
  let s = createToyState('toy_b');
  assert.equal(canPlayToyBPair(s, 'story_01', 'story_01').ok, false);

  // Seg 1: story_01 -> story_02
  s = playToyBSegment(s, 'story_01', 'story_02');
  s = continueNextSegment(s);

  // Seg 2: repeating exact same ordered pair (story_01 -> story_02) is forbidden
  const sameCheck = canPlayToyBPair(s, 'story_01', 'story_02');
  assert.equal(sameCheck.ok, false);
  assert.match(sameCheck.reason, /连续/);

  // Reversed ordered pair (story_02 -> story_01) IS allowed
  assert.equal(canPlayToyBPair(s, 'story_02', 'story_01').ok, true);
  s = playToyBSegment(s, 'story_02', 'story_01');
  s = continueNextSegment(s);

  // Seg 3: story_01 and story_02 now both have usedCounts === 2 and cannot be played again
  assert.equal(s.usedCounts.story_01, 2);
  assert.equal(s.usedCounts.story_02, 2);
  assert.equal(canPlayToyBPair(s, 'story_01', 'story_06').ok, false);
});

test('6. #4 Echo strictly avoids self-copy on Seg 1 (Toy A & Toy B Slot 1), never increments copied usedCounts, respects caps', () => {
  // Toy A: #4 in Segment 1 copies nothing (+0 bonus)
  let a1 = createToyState('toy_a');
  a1 = playToyASegment(a1, 'story_04', 'deadpan_save');
  assert.equal(a1.lastResolution.cardCondBonus, 0);
  assert.equal(a1.lastBaseVibe, null);

  // Toy B: #4 in Segment 1 Slot 1 (story_04 -> story_01) never self-copies and triggers quiet cold whiff
  let bSeg1Slot1 = createToyState('toy_b');
  bSeg1Slot1 = playToyBSegment(bSeg1Slot1, 'story_04', 'story_01');
  assert.equal(bSeg1Slot1.lastResolution.isColdWhiff, true);
  assert.equal(bSeg1Slot1.lastResolution.cardCondBonus, 0);
  assert.equal(bSeg1Slot1.lastResolution.segVibe, Math.floor((8 + 11) * 0.5)); // 9, zero self-copy
  assert.equal(bSeg1Slot1.usedCounts.story_04, 1);
  assert.equal(bSeg1Slot1.usedCounts.story_01, 1);

  // Toy B: Seg 1 play story_01 -> story_02 (lastBaseVibe = 10); Seg 2 play story_04 in Slot 1 -> copies 10 (cap 14)
  let b = createToyState('toy_b');
  b = playToyBSegment(b, 'story_01', 'story_02');
  assert.equal(b.lastBaseVibe, 10);
  assert.equal(b.usedCounts.story_02, 1);

  b = continueNextSegment(b);
  b = playToyBSegment(b, 'story_04', 'story_06');
  assert.equal(b.lastResolution.cardCondBonus, 10);
  assert.equal(b.usedCounts.story_02, 1); // copied card count NOT incremented
  assert.equal(b.usedCounts.story_04, 1);
  assert.equal(b.usedCounts.story_06, 1);

  // Toy B Slot 2: story_02 -> story_04 copies same-segment slot 1 base (10)
  let b2 = createToyState('toy_b');
  b2 = playToyBSegment(b2, 'story_02', 'story_04');
  assert.equal(b2.lastResolution.cardCondBonus, 10);
  assert.equal(b2.usedCounts.story_02, 1);
  assert.equal(b2.usedCounts.story_04, 1);
});

test('7. #5 strict pre-segment read, #6 finisher x2 threshold, and natural Toy B #3 bottle-shield save (no forged state)', () => {
  // #5 on quiet + deadpan_save does NOT retroactively gain +0.5x from action warming room
  let s5 = createToyState('toy_a');
  s5 = swapHandWithPool(s5, 'story_05', 'story_04');
  s5 = playToyASegment(s5, 'story_05', 'deadpan_save');
  assert.equal(s5.comboMult, 1.5); // only +0.5x from deadpan_save, NOT +1.0x!

  // #6 in Seg 1 (hyped + >=1.5 combo) does NOT trigger x2 because segNum must be >= 2
  let s6 = createToyState('toy_b');
  s6 = playToyBSegment(s6, 'story_01', 'story_06');
  assert.equal(s6.lastResolution.finisherDouble, false);

  // Natural Toy B #3 bottle-shield save path (zero state forging!)
  let tb = createToyState('toy_b');
  tb = swapHandWithPool(tb, 'story_03', 'story_04');
  // Seg 1: story_03 -> story_02 => hyped, combo 1.5x, bottleShield = true, smoothThreadBonus = 7
  tb = playToyBSegment(tb, 'story_03', 'story_02');
  assert.equal(tb.roomMood, 'hyped');
  assert.equal(tb.bottleShield, true);
  assert.equal(tb.smoothThreadBonus, 7);
  tb = continueNextSegment(tb);
  // Seg 2: story_06 -> story_01 (hyped punchline->icebreak) => Scheme B cold whiff, SAVED by bottleShield!
  tb = playToyBSegment(tb, 'story_06', 'story_01');
  assert.equal(tb.lastResolution.isColdWhiff, true);
  assert.equal(tb.lastResolution.shieldSaved, true);
  assert.equal(tb.lastResolution.coldPenalty, 0);
  assert.equal(tb.lastResolution.segVibe, 30); // round((12 + 11 + 7) * 1.0) = 30
  assert.equal(tb.roomMood, 'warm');
  assert.equal(tb.comboMult, 1.0);
  assert.equal(tb.bottleShield, false);
});

test('8. Natural >=100 continuation gamble in BOTH Toy A & Toy B: goodnight locks smooth; continuing & whiffing drops <100 (cold_end)', () => {
  assert.equal(evaluateNightVerdict(150), 'god_stream');
  assert.equal(evaluateNightVerdict(149), 'smooth');
  assert.equal(evaluateNightVerdict(100), 'smooth');
  assert.equal(evaluateNightVerdict(99), 'cold_end');

  // Toy A default hand (zero swaps, zero state forging):
  // Seg 1: story_01 + deadpan_save => 51 (hyped, 1.5x)
  // Seg 2: story_02 + ride_meme => +56 => 107 (>=100, NOT auto-finished!)
  let ta = createToyState('toy_a');
  ta = playToyASegment(ta, 'story_01', 'deadpan_save');
  ta = continueNextSegment(ta);
  ta = playToyASegment(ta, 'story_02', 'ride_meme');
  assert.equal(ta.currentVibe, 107);
  assert.equal(ta.goalReached, true);
  assert.equal(ta.isFinished, false);
  assert.equal(ta.phase, 'between_segments');

  // Option 1: Lock win now -> smooth (107)
  assert.equal(finishNight(ta).verdict, 'smooth');

  // Option 2: Continue & hit high-mood cold whiff on Seg 3 (story_06 + deadpan_save) -> 107 + 11 - 20 = 98 -> cold_end!
  let taDrop = continueNextSegment(ta);
  taDrop = playToyASegment(taDrop, 'story_06', 'deadpan_save');
  assert.equal(taDrop.lastResolution.isColdWhiff, true);
  assert.equal(taDrop.lastResolution.coldPenalty, 20);
  assert.equal(taDrop.currentVibe, 98);
  assert.equal(taDrop.isFinished, true);
  assert.equal(taDrop.verdict, 'cold_end');

  // Option 3: Continue & ride_meme on story_06 -> finisher x2 god_stream (>=150)!
  let taGod = continueNextSegment(ta);
  taGod = playToyASegment(taGod, 'story_06', 'ride_meme');
  assert.equal(taGod.lastResolution.finisherDouble, true);
  assert.equal(taGod.currentVibe >= 150, true);
  assert.equal(taGod.verdict, 'god_stream');

  // Toy B default hand (zero swaps, zero state forging):
  // Seg 1: story_01 -> story_06 => 59 (hyped, 1.5x)
  // Seg 2: story_04 -> story_02 => 104 (>=100, hyped, NOT auto-finished!)
  let tb = createToyState('toy_b');
  tb = playToyBSegment(tb, 'story_01', 'story_06');
  assert.equal(tb.currentVibe, 59);
  tb = continueNextSegment(tb);
  tb = playToyBSegment(tb, 'story_04', 'story_02');
  assert.equal(tb.currentVibe, 104);
  assert.equal(tb.goalReached, true);
  assert.equal(tb.isFinished, false);

  // Lock win now -> smooth (104)
  assert.equal(finishNight(tb).verdict, 'smooth');

  // Continue & play story_06 -> story_01 (hyped punchline->icebreak cold whiff) -> 104 + 11 - 20 = 95 -> cold_end!
  let tbDrop = continueNextSegment(tb);
  tbDrop = playToyBSegment(tbDrop, 'story_06', 'story_01');
  assert.equal(tbDrop.lastResolution.isColdWhiff, true);
  assert.equal(tbDrop.lastResolution.coldPenalty, 20);
  assert.equal(tbDrop.currentVibe, 95);
  assert.equal(tbDrop.isFinished, true);
  assert.equal(tbDrop.verdict, 'cold_end');
});

test('9. 5-beat PerformanceBeat[] sequence matches segment outcome facts', () => {
  let state = createToyState('toy_b');
  state = playToyBSegment(state, 'story_01', 'story_02');
  const res = state.lastResolution;
  assert.equal(res.beats.length, 5);
  assert.deepEqual(
    res.beats.map((b) => b.kind),
    ['story_enter', 'action_or_chain', 'danmaku_burst', 'mood_and_combo', 'score_pop']
  );
  assert.equal(res.beats[2].danmaku.length, 3);
  assert.equal(res.beats[4].segVibe, res.segVibe);
});

test('10. Exhaustive state-space reachability proves #3 shield save & >=100->cold_end are naturally reachable in both modes', () => {
  const allIds = TOY_CARDS.map((c) => c.id);
  const hands = [];
  for (let a = 0; a < 7; a++) {
    for (let b = a + 1; b < 7; b++) {
      for (let c = b + 1; c < 7; c++) {
        for (let d = c + 1; d < 7; d++) {
          hands.push([allIds[a], allIds[b], allIds[c], allIds[d]]);
        }
      }
    }
  }
  assert.equal(hands.length, 35);

  for (const mode of ['toy_a', 'toy_b']) {
    let shieldSaves = 0;
    let dropsBelow100 = 0;
    let returnedQuiet = 0;

    const dfs = (st, everWarm) => {
      if (st.isFinished || st.segmentsLeft <= 0) return;
      const nextStates = [];
      if (mode === 'toy_a') {
        for (const cid of st.handIds) {
          if (!canUseCard(st, cid)) continue;
          nextStates.push(playToyASegment(st, cid, 'ride_meme'));
          nextStates.push(playToyASegment(st, cid, 'deadpan_save'));
        }
      } else {
        for (const c1 of st.handIds) {
          for (const c2 of st.handIds) {
            if (c1 === c2) continue;
            if (!canPlayToyBPair(st, c1, c2).ok) continue;
            nextStates.push(playToyBSegment(st, c1, c2));
          }
        }
      }
      for (const ns of nextStates) {
        if (ns.lastResolution.isColdWhiff && ns.lastResolution.shieldSaved) shieldSaves++;
        if (st.currentVibe >= 100 && ns.currentVibe < 100) dropsBelow100++;
        if (everWarm && ns.roomMood === 'quiet') returnedQuiet++;
        if (!ns.isFinished) dfs(continueNextSegment(ns), everWarm || ns.roomMood !== 'quiet');
      }
    };

    for (const h of hands) {
      const start = createToyState(mode);
      start.handIds = h;
      start.poolIds = allIds.filter((id) => !h.includes(id));
      dfs(start, false);
    }

    assert.ok(shieldSaves > 0, `${mode}: #3 bottle-shield cold-whiff save must be naturally reachable`);
    assert.ok(dropsBelow100 > 0, `${mode}: >=100 -> <100 continuation drop must be naturally reachable`);
    assert.ok(returnedQuiet > 0, `${mode}: returning to quiet after warming must be naturally reachable`);
  }
});
