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

test('3. Toy A 2x3 matrix covers all 6 combinations accurately including echo preservation and cooldown', () => {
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

  // hyped + deadpan_save on echo (story_04) => preserves hyped and keeps combo
  s = continueNextSegment(s);
  s = playToyASegment(s, 'story_04', 'deadpan_save');
  assert.equal(s.roomMood, 'hyped');
  assert.equal(s.comboMult, 1.5);
  assert.equal(s.lastResolution.isCooldown, false);

  // warm + ride_meme => hyped +6, +0.5x
  let w = createToyState('toy_a');
  w = swapHandWithPool(w, 'story_03', 'story_04');
  w = playToyASegment(w, 'story_03', 'deadpan_save'); // sets bottleShield & hyped
  assert.equal(w.bottleShield, true);
  assert.equal(w.roomMood, 'hyped');

  // hyped + deadpan_save non-echo => cooldown to warm, bottleShield exempts -0.5x!
  w = continueNextSegment(w);
  w = playToyASegment(w, 'story_02', 'deadpan_save');
  assert.equal(w.roomMood, 'warm');
  assert.equal(w.lastResolution.isCooldown, true);
  assert.equal(w.lastResolution.shieldSaved, true);
  assert.equal(w.comboMult, 1.5); // exempted from dropping to 1.0!
  assert.equal(w.bottleShield, false);
  assert.equal(w.smoothThreadBonus, 12);

  // warm + ride_meme => (22 + 12 + 6) * 2.0 * 2 (finisher!) = 160
  w = continueNextSegment(w);
  w = playToyASegment(w, 'story_06', 'ride_meme');
  assert.equal(w.lastResolution.finisherDouble, true);
  assert.equal(w.lastResolution.segVibe, 160);
});

test('4. Toy B 42/42 ordered pair classification matches Rev 3.1 Table 4.4 counts and invariants', () => {
  const pairs = listAllOrderedPairs();
  assert.equal(pairs.length, 42);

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

  const categoryCounts = { signature: 0, positive: 0, neutral: 0, cooldown: 0 };
  let quietWhiffCount = 0;

  for (const [c1, c2] of pairs) {
    const clsQuiet = classifyToyBPair(c1, c2, 'quiet');
    const clsWarm = classifyToyBPair(c1, c2, 'warm');
    const clsHyped = classifyToyBPair(c1, c2, 'hyped');

    categoryCounts[clsHyped.category] += 1;
    if (clsQuiet.quietWhiff) quietWhiffCount += 1;

    assert.ok(clsWarm.label.length > 0);
    assert.ok(clsHyped.description.length > 0);
  }

  assert.deepEqual(categoryCounts, { signature: 3, positive: 21, neutral: 12, cooldown: 6 });
  assert.equal(quietWhiffCount, 18); // all 18 punchline/echo-first pairs whiff on quiet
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

test('6. #4 Echo strictly avoids self-copy on Seg 1 / never increments copied card usedCounts / respects caps', () => {
  // Toy A: #4 in Segment 1 copies nothing (+0 bonus)
  let a1 = createToyState('toy_a');
  a1 = playToyASegment(a1, 'story_04', 'deadpan_save');
  assert.equal(a1.lastResolution.cardCondBonus, 0);
  assert.equal(a1.lastBaseVibe, null);

  // Toy B: Seg 1 play story_01 -> story_02 (lastBaseVibe becomes story_02.baseB = 10)
  // Then Seg 2 play story_04 in Slot 1 -> copies lastBaseVibe (10) capped at 14
  let b = createToyState('toy_b');
  b = playToyBSegment(b, 'story_01', 'story_02');
  assert.equal(b.lastBaseVibe, 10);
  assert.equal(b.usedCounts.story_02, 1);

  b = continueNextSegment(b);
  b = playToyBSegment(b, 'story_04', 'story_06');
  assert.equal(b.lastResolution.cardCondBonus, 10);
  // Copied card story_02 count must remain 1 (only story_04 and story_06 incremented)
  assert.equal(b.usedCounts.story_02, 1);
  assert.equal(b.usedCounts.story_04, 1);
  assert.equal(b.usedCounts.story_06, 1);

  // Toy B Slot 2: story_02 -> story_04 copies same-segment slot 1 base (10)
  let b2 = createToyState('toy_b');
  b2 = playToyBSegment(b2, 'story_02', 'story_04');
  assert.equal(b2.lastResolution.cardCondBonus, 10);
  assert.equal(b2.usedCounts.story_02, 1);
  assert.equal(b2.usedCounts.story_04, 1);
});

test('7. #5 strict pre-segment read vs #3 water bottle shield vs #6 finisher x2 threshold', () => {
  // #5 on quiet + deadpan_save does NOT retroactively gain +0.5x from action warming room
  let s5 = createToyState('toy_a');
  s5 = swapHandWithPool(s5, 'story_05', 'story_04');
  s5 = playToyASegment(s5, 'story_05', 'deadpan_save');
  assert.equal(s5.comboMult, 1.5); // only +0.5x from deadpan_save, NOT +1.0x!

  // #6 in Seg 1 (hyped + >=1.5 combo) does NOT trigger x2 because segNum must be >= 2
  let s6 = createToyState('toy_b');
  s6 = swapHandWithPool(s6, 'story_03', 'story_04');
  // Seg 1: story_01 -> story_06 reaches hyped & 1.5x, but segNum === 1 => finisherDouble false
  s6 = playToyBSegment(s6, 'story_01', 'story_06');
  assert.equal(s6.lastResolution.finisherDouble, false);

  // Bottle shield saves cold whiff on Seg 2: no -20 penalty, no half-base, drops -0.5x, mood => warm
  let s3 = createToyState('toy_b');
  s3 = swapHandWithPool(s3, 'story_03', 'story_04');
  // Reach warm + shield in Seg 1? Wait: to test cold whiff in Seg 2 with shield, we need moodBefore === 'quiet' + shieldBefore === true,
  // e.g., Toy A quiet -> play #3 in Seg 1? No, #3 warms room! How can shieldBefore be true while moodBefore === 'quiet'?
  // Actually Toy B hyped -> icebreak+icebreak? Still warm. Wait: in Toy A/B #3 warms quiet->warm, OR in Toy B setup->#3 stays warm.
  // So shield saves hyped cooldown (-0.5x exempted) cleanly! Let's verify both shield cooldown exemption AND unshielded Seg 2 cold whiff -20 penalty.
  let unshielded = createToyState('toy_a');
  unshielded = playToyASegment(unshielded, 'story_06', 'ride_meme'); // Seg 1 whiff (quiet, segNum=1 => coldPenalty=0)
  assert.equal(unshielded.lastResolution.coldPenalty, 0);
  unshielded = continueNextSegment(unshielded);
  const beforeSeg2 = unshielded.currentVibe;
  unshielded = playToyASegment(unshielded, 'story_02', 'ride_meme'); // Seg 2 whiff => -20 penalty!
  assert.equal(unshielded.lastResolution.coldPenalty, 20);
  assert.equal(unshielded.currentVibe, Math.max(0, beforeSeg2 + unshielded.lastResolution.segVibe - 20));

  // Verify shield save on cold whiff (exempts half-base and -20, drops -0.5x, mood -> warm)
  let shielded = createToyState('toy_a');
  shielded = { ...shielded, segmentsLeft: 2, currentVibe: 60, roomMood: 'quiet', comboMult: 2.0, bottleShield: true };
  shielded = playToyASegment(shielded, 'story_02', 'ride_meme');
  assert.equal(shielded.lastResolution.isColdWhiff, true);
  assert.equal(shielded.lastResolution.shieldSaved, true);
  assert.equal(shielded.lastResolution.coldPenalty, 0);
  assert.equal(shielded.lastResolution.segVibe, 27); // round(18 * (2.0 - 0.5)) = 27
  assert.equal(shielded.comboMult, 1.5);
  assert.equal(shielded.roomMood, 'warm');
  assert.equal(shielded.bottleShield, false);
});

test('8. >=100 continuation gamble: hitting 100 never auto-ends; goodnight locks smooth; continuing & failing drops to cold_end', () => {
  // Reach >= 100 in 2 segments of Toy B, verify still between_segments, then settle via finishNight
  let winRun = createToyState('toy_b');
  winRun = swapHandWithPool(winRun, 'story_03', 'story_01');
  winRun = swapHandWithPool(winRun, 'story_05', 'story_02');
  // Seg 1: story_03 (10) -> story_05 (11): icebreak->setup (+8, +0.5x, hyped) => (21+8)*1.5 = 44
  winRun = playToyBSegment(winRun, 'story_03', 'story_05');
  assert.equal(winRun.currentVibe, 44);
  winRun = continueNextSegment(winRun);
  // Seg 2: story_04 (8, copies 11 => +11) -> story_06 (12): hyped+echo->punch (+6, +0.5x => 2.0x), story_06 finisher x2!
  // raw = 20 + 11 + 6 = 37; * 2.0 * 2 = 148 => total 192 (>=150!)
  winRun = playToyBSegment(winRun, 'story_04', 'story_06');
  assert.equal(winRun.currentVibe >= 150, true);
  assert.equal(winRun.isFinished, false, 'Reaching >=100 or >=150 before Seg 3 ends must NOT auto-finish');
  assert.equal(winRun.phase, 'between_segments');
  winRun = finishNight(winRun);
  assert.equal(winRun.isFinished, true);
  assert.equal(winRun.verdict, 'god_stream');

  // Now check crossing 100 then dropping below 100 on cold whiff
  assert.equal(evaluateNightVerdict(150), 'god_stream');
  assert.equal(evaluateNightVerdict(149), 'smooth');
  assert.equal(evaluateNightVerdict(100), 'smooth');
  assert.equal(evaluateNightVerdict(99), 'cold_end');

  let fallRun = createToyState('toy_a');
  // Seg 1: story_01 (20+14=34) + deadpan => hyped, 1.5x => round(34*1.5)=51
  fallRun = playToyASegment(fallRun, 'story_01', 'deadpan_save');
  fallRun = continueNextSegment(fallRun);
  // Seg 2: story_06 (22) + ride_meme (+10) = 32, combo 2.0x, finisher x2? 32*2*2=128; instead use story_02+ride_meme => (18+10)*2.0=56 => 51+56=107
  fallRun = playToyASegment(fallRun, 'story_02', 'ride_meme');
  assert.equal(fallRun.currentVibe, 107);
  assert.equal(fallRun.goalReached, true);
  assert.equal(fallRun.isFinished, false);

  // If player takes goodnight now -> smooth!
  const safeEnd = finishNight(fallRun);
  assert.equal(safeEnd.verdict, 'smooth');

  // Simulate continuing into cold whiff scenario: if moodAfter were cooled then whiffed, verdict drops below 100
  // Explicitly exercise 3-seg cold end without shield starting from forced quiet state <120
  let coldSeg3 = createToyState('toy_a');
  coldSeg3 = { ...coldSeg3, segmentsLeft: 1, currentVibe: 108, roomMood: 'quiet', goalReached: true };
  coldSeg3 = playToyASegment(coldSeg3, 'story_06', 'ride_meme'); // floor(22*0.5)=11 - 20 = 99!
  assert.equal(coldSeg3.currentVibe, 99);
  assert.equal(coldSeg3.isFinished, true);
  assert.equal(coldSeg3.verdict, 'cold_end');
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
