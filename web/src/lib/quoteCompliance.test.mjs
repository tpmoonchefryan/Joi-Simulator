import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSecToHms, getBilibiliJumpInfo, buildQuoteErrorReport } from './quoteCompliance.ts';

test('getBilibiliJumpInfo allows jump ONLY for streamer_self_statement with allow_bilibili_jump=true', () => {
  const quote = {
    quote_id: 'q_c01',
    verbatim_quote: '除非我有几个卡组，然后讲完之后就开始开始逐条读弹幕，开始捡一下',
    quote_tier: 'verbatim',
    bvid: 'BV1WsqTY8Efu',
    part: 'p2',
    episode_date: '2024-12-09',
    clip_start_sec: 1300.62,
    hms: '00:21:40',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
  };

  const res = getBilibiliJumpInfo(quote);
  assert.equal(res.allowed, true);
  if (res.allowed) {
    assert.equal(res.url, 'https://www.bilibili.com/video/BV1WsqTY8Efu?p=2&t=1300');
    assert.equal(res.bvid, 'BV1WsqTY8Efu');
    assert.equal(res.partNumber, 2);
    assert.equal(res.startSec, 1300);
    assert.equal(res.hms, '00:21:40');
    assert.match(res.manualHint, /BV1WsqTY8Efu/);
    assert.match(res.manualHint, /00:21:40 \(t=1300s\)/);
  }
});

test('getBilibiliJumpInfo blocks submission_response even if bvid/timestamp exist (no leak)', () => {
  const protectedQuote = {
    quote_id: 'q_sub_01',
    verbatim_quote: '某条受保护的提问箱回应语录',
    quote_tier: 'verbatim',
    bvid: 'BV1SecretLeakTest',
    part: 'p1',
    clip_start_sec: 420.9,
    hms: '00:07:00',
    askbox_state: 'submission_response',
    allow_bilibili_jump: false,
  };

  const res = getBilibiliJumpInfo(protectedQuote);
  assert.equal(res.allowed, false);
  assert.equal('url' in res, false);
  assert.equal('bvid' in res, false);
  assert.equal('manualHint' in res, false);
  if (!res.allowed) {
    assert.equal(res.reason, 'submission_response_protected');
  }

  // Even if allow_bilibili_jump were erroneously set true, submission_response MUST stay blocked
  const forcedTrue = getBilibiliJumpInfo({ ...protectedQuote, allow_bilibili_jump: true });
  assert.equal(forcedTrue.allowed, false);
  if (!forcedTrue.allowed) {
    assert.equal(forcedTrue.reason, 'submission_response_protected');
  }
});

test('getBilibiliJumpInfo blocks jump when allow_bilibili_jump is false on streamer_self_statement', () => {
  const disabledQuote = {
    quote_id: 'q_dis_01',
    bvid: 'BV1DisabledTest',
    part: 'p1',
    clip_start_sec: 90,
    hms: '00:01:30',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: false,
  };
  const res = getBilibiliJumpInfo(disabledQuote);
  assert.equal(res.allowed, false);
  if (!res.allowed) {
    assert.equal(res.reason, 'jump_disabled');
  }
});

test('buildQuoteErrorReport attaches bvid+timestamp ONLY when jump is allowed', () => {
  const allowedReport = buildQuoteErrorReport({
    quote: {
      quote_id: 'q_001',
      quote_tier: 'verbatim',
      bvid: 'BV1WsqTY8Efu',
      part: 'p1',
      clip_start_sec: 2209.4,
      hms: '00:36:49',
      askbox_state: 'streamer_self_statement',
      allow_bilibili_jump: true,
    },
    packVersion: 'v3.0',
    displayedText: '主播最近有好好睡觉，还行，还行。',
    userNote: '时间戳轻微偏差',
    reportedAt: '2026-12-09T06:00:00.000Z',
  });

  assert.equal(allowedReport.quote_id, 'q_001');
  assert.equal(allowedReport.pack_version, 'v3.0');
  assert.equal(allowedReport.jump_allowed, true);
  assert.equal(allowedReport.bvid, 'BV1WsqTY8Efu');
  assert.equal(allowedReport.timestamp_hms, '00:36:49');
  assert.equal(allowedReport.clip_start_sec, 2209);
  assert.equal(allowedReport.bilibili_url, 'https://www.bilibili.com/video/BV1WsqTY8Efu?p=1&t=2209');

  const protectedReport = buildQuoteErrorReport({
    quote: {
      quote_id: 'q_sub_99',
      quote_tier: 'verbatim',
      bvid: 'BV1ShouldNotLeak',
      part: 'p1',
      clip_start_sec: 500,
      hms: '00:08:20',
      askbox_state: 'submission_response',
      allow_bilibili_jump: false,
    },
    packVersion: 'v3.0',
    displayedText: '受保护片段文本',
    reportedAt: '2026-12-09T06:00:00.000Z',
  });

  assert.equal(protectedReport.quote_id, 'q_sub_99');
  assert.equal(protectedReport.pack_version, 'v3.0');
  assert.equal(protectedReport.displayed_text, '受保护片段文本');
  assert.equal(protectedReport.jump_allowed, false);
  assert.equal('bvid' in protectedReport, false);
  assert.equal('timestamp_hms' in protectedReport, false);
  assert.equal('clip_start_sec' in protectedReport, false);
  assert.equal('bilibili_url' in protectedReport, false);
});

test('formatSecToHms formats floored non-negative seconds as HH:MM:SS', () => {
  assert.equal(formatSecToHms(0), '00:00:00');
  assert.equal(formatSecToHms(3383.23), '00:56:23');
  assert.equal(formatSecToHms(7524.86), '02:05:24');
  assert.equal(formatSecToHms(-5), '00:00:00');
});

test('getBilibiliJumpInfo and buildQuoteErrorReport derive hms from clip_start_sec even when input hms drifted', () => {
  const driftedQuote = {
    quote_id: 'q_c02',
    verbatim_quote: '测试原话',
    quote_tier: 'verbatim',
    bvid: 'BV1WsqTY8Efu',
    part: 'p1',
    clip_start_sec: 3383.23,
    hms: '00:55:53',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
  };

  const jump = getBilibiliJumpInfo(driftedQuote);
  assert.equal(jump.allowed, true);
  if (jump.allowed) {
    assert.equal(jump.startSec, 3383);
    assert.equal(jump.hms, '00:56:23');
    assert.match(jump.manualHint, /00:56:23 \(t=3383s\)/);
    assert.equal(jump.manualHint.includes('00:55:53'), false);
  }

  const report = buildQuoteErrorReport({
    quote: driftedQuote,
    packVersion: 'v3.0',
    displayedText: '测试原话',
    reportedAt: '2026-12-09T07:20:00.000Z',
  });
  assert.equal(report.timestamp_hms, '00:56:23');
  assert.equal(report.clip_start_sec, 3383);
});

test('getBilibiliJumpInfo falls back cleanly to hms when clip_start_sec is missing', () => {
  const jump = getBilibiliJumpInfo({
    quote_id: 'q_fallback',
    bvid: 'BV1FallbackTest',
    part: 'p1',
    hms: '00:05:12',
    askbox_state: 'streamer_self_statement',
    allow_bilibili_jump: true,
  });
  assert.equal(jump.allowed, true);
  if (jump.allowed) {
    assert.equal(jump.startSec, 312);
    assert.equal(jump.hms, '00:05:12');
    assert.match(jump.manualHint, /00:05:12 \(t=312s\)/);
  }
});
