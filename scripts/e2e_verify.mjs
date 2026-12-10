#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

import { createStreamRng } from '../sim/rng.mjs';
import {
  SLICE_BOSS_IDS,
  SPECIAL_EDITIONS,
  STARTER_CARDS,
} from '../sim/content_slice_v0.3.mjs';
import {
  DEFAULT_ENGINE_OPTS,
  applySlotSwap,
  drawDraftOptions,
  drawShopDevices,
  makeCardInstance,
  selectBossAndTag,
  simulateWeek,
} from '../sim/engine.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DIST_DIR = path.join(REPO_ROOT, 'web', 'dist');

function parseNicknamesFileArg() {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--nicknames-file' && i + 1 < argv.length) {
      return argv[i + 1];
    }
    if (argv[i].startsWith('--nicknames-file=')) {
      return argv[i].slice('--nicknames-file='.length);
    }
  }
  return process.env.PLAYTEST_NICKNAMES_FILE || null;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

export function resolveChromiumExecutable(opts = {}) {
  const {
    env = process.env,
    platform = process.platform,
    homeDir = os.homedir(),
    existsSync = fs.existsSync,
    readdirSync = fs.readdirSync,
  } = opts;

  const fromEnv =
    env.PLAYWRIGHT_CHROMIUM_PATH || env.PLAYWRIGHT_EXECUTABLE_PATH;
  if (fromEnv && existsSync(fromEnv)) {
    return fromEnv;
  }

  const defaultCacheDir =
    platform === 'darwin'
      ? path.join(homeDir, 'Library', 'Caches', 'ms-playwright')
      : path.join(homeDir, '.cache', 'ms-playwright');

  const cacheDirs = Array.from(
    new Set([env.PLAYWRIGHT_BROWSERS_PATH, defaultCacheDir].filter(Boolean))
  );

  for (const cacheDir of cacheDirs) {
    if (!existsSync(cacheDir)) continue;
    let entries = [];
    try {
      entries = readdirSync(cacheDir, { withFileTypes: true }).filter((d) =>
        typeof d.isDirectory === 'function' ? d.isDirectory() : true
      );
    } catch {
      continue;
    }

    const candidates = [];
    for (const ent of entries) {
      if (ent.name.startsWith('chromium_headless_shell-')) {
        if (platform === 'darwin') {
          candidates.push(
            path.join(cacheDir, ent.name, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
            path.join(cacheDir, ent.name, 'chrome-headless-shell-mac-x64', 'chrome-headless-shell'),
            path.join(cacheDir, ent.name, 'chrome-mac', 'headless_shell')
          );
        } else {
          candidates.push(
            path.join(cacheDir, ent.name, 'chrome-headless-shell-linux64', 'chrome-headless-shell')
          );
        }
      }
      if (ent.name.startsWith('chromium-')) {
        if (platform === 'darwin') {
          candidates.push(
            path.join(
              cacheDir,
              ent.name,
              'chrome-mac-arm64',
              'Google Chrome for Testing.app',
              'Contents',
              'MacOS',
              'Google Chrome for Testing'
            ),
            path.join(
              cacheDir,
              ent.name,
              'chrome-mac-x64',
              'Google Chrome for Testing.app',
              'Contents',
              'MacOS',
              'Google Chrome for Testing'
            ),
            path.join(
              cacheDir,
              ent.name,
              'chrome-mac',
              'Chromium.app',
              'Contents',
              'MacOS',
              'Chromium'
            )
          );
        } else {
          candidates.push(path.join(cacheDir, ent.name, 'chrome-linux64', 'chrome'));
        }
      }
    }

    candidates.sort().reverse();
    for (const binPath of candidates) {
      if (existsSync(binPath)) {
        return binPath;
      }
    }
  }

  const systemCandidates =
    platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          path.join(homeDir, 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          path.join(homeDir, 'Applications', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
          '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
        ]
      : ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'];

  for (const binPath of systemCandidates) {
    if (existsSync(binPath)) {
      return binPath;
    }
  }

  throw new Error(
    'No Chromium/Chrome executable found in Playwright cache or standard system paths; set PLAYWRIGHT_CHROMIUM_PATH.'
  );
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname);
        if (relPath === '/' || relPath === '') relPath = '/index.html';
        const fullPath = path.resolve(rootDir, '.' + relPath);
        if (!fullPath.startsWith(rootDir)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        const servePath =
          (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) && !ext
            ? path.join(rootDir, 'index.html')
            : fullPath;
        if (!fs.existsSync(servePath) || fs.statSync(servePath).isDirectory()) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const serveExt = path.extname(servePath).toLowerCase();
        const mime = MIME_TYPES[serveExt] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': mime });
        fs.createReadStream(servePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind static server'));
        return;
      }
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

function attachNetworkAndErrorWatchers(page, state) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      state.consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    state.pageErrors.push(err.message || String(err));
  });
  page.on('requestfailed', (req) => {
    state.requestFailures.push(`${req.method()} ${req.url()} (${req.failure()?.errorText || 'failed'})`);
  });
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const parsed = new URL(url);
      if (parsed.hostname !== '127.0.0.1') {
        state.externalRequests.push(url);
      }
      if (/\.(png|jpe?g|webp|gif|mp3|wav|m4a|ogg)(\?|$)/i.test(parsed.pathname)) {
        state.bitmapRequests.push(url);
      }
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      state.badHttpResponses.push(`${res.status()} ${res.url()}`);
    }
  });
}

async function readLocalSave(page) {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem('joi_radio_zzz_save_v1');
    return raw ? JSON.parse(raw) : null;
  });
}

async function assertNoHorizontalOverflow(page, maxWidth, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= maxWidth,
    `${label}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth} > ${maxWidth})`
  );
}

async function recordVisibleAssetSlots(page, seenSlots) {
  const boxes = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('[data-asset-slot]'));
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        slot: el.getAttribute('data-asset-slot'),
        width: r.width,
        height: r.height,
      };
    });
  });
  for (const item of boxes) {
    if (item.slot && item.width > 0 && item.height > 0) {
      seenSlots.add(item.slot);
    }
  }
}

function runNodeReferenceW1(seed) {
  const { bossId, bossTagId } = selectBossAndTag(seed, SLICE_BOSS_IDS, false);
  const setupRng = createStreamRng(seed, 'setup', 'editions');
  const availEds = SPECIAL_EDITIONS.slice();
  const weekEditions = [null, null, null, null, null];
  for (let w = 2; w <= 3; w++) {
    const idx = setupRng.int(0, availEds.length - 1);
    weekEditions[w] = availEds.splice(idx, 1)[0].id;
  }

  let slots = STARTER_CARDS.map((c) => makeCardInstance(c.id));
  const seg1Offer = drawDraftOptions({
    draftRng: createStreamRng(seed, 'draft', 'w1_seg1'),
    week: 1,
    count: 3,
    ownedCards: slots,
    deviceId: null,
    specialEditionId: null,
    isOvertime: false,
  });
  slots = applySlotSwap(slots, 0, seg1Offer[0], { slotInheritLv1: true }).nextSlots;

  const seg2Offer = drawDraftOptions({
    draftRng: createStreamRng(seed, 'draft', 'w1_seg2'),
    week: 1,
    count: 3,
    ownedCards: slots,
    deviceId: null,
    specialEditionId: null,
    isOvertime: false,
  });
  // Seg 2 skipped (+3 heat)

  const seg3Offer = drawDraftOptions({
    draftRng: createStreamRng(seed, 'draft', 'w1_seg3'),
    week: 1,
    count: 3,
    ownedCards: slots,
    deviceId: null,
    specialEditionId: null,
    isOvertime: false,
  });
  slots = applySlotSwap(slots, 2, seg3Offer[1], { slotInheritLv1: true }).nextSlots;

  const overtimeOffer = drawDraftOptions({
    draftRng: createStreamRng(seed, 'draft', 'w1_ot'),
    week: 1,
    count: 2,
    ownedCards: slots,
    deviceId: null,
    specialEditionId: null,
    isOvertime: true,
    overtimeCardLevel: 0,
  });
  // Overtime ontime (+8 heat)

  const shopDevices = drawShopDevices({
    draftRng: createStreamRng(seed, 'draft', 'w1_shop'),
    currentDeviceId: null,
    count: 2,
  });

  // Workbench: upgrade slot 0 (-12 heat), buy device 0 (-10 heat), move slot 0 -> slot 1
  slots = slots.slice();
  slots[0] = { ...slots[0], upgrade_level: slots[0].upgrade_level + 1 };
  const deviceId = shopDevices[0].id;
  [slots[0], slots[1]] = [slots[1], slots[0]];

  const weekResult = simulateWeek({
    runSeed: seed,
    week: 1,
    slots,
    deviceId,
    specialEditionId: null,
    bossId: null,
    bossTagId: null,
    weekTarget: 180,
    hp: 100,
    isFinalWeek: false,
    options: { ...DEFAULT_ENGINE_OPTS, recordEvents: true },
  });

  return {
    bossId,
    bossTagId,
    weekEditions,
    seg1Ids: seg1Offer.map((c) => c.id),
    seg2Ids: seg2Offer.map((c) => c.id),
    seg3Ids: seg3Offer.map((c) => c.id),
    overtimeIds: overtimeOffer.map((c) => c.id),
    shopDeviceIds: shopDevices.map((d) => d.id),
    week1: {
      progress: weekResult.progress,
      target: weekResult.target,
      hp: weekResult.hp,
      hpLost: weekResult.hpLost,
      heatGain: weekResult.heatGain,
      cleared: weekResult.cleared,
      clearDay: weekResult.clearDay,
      totalTriggerEvents: weekResult.stats.totalTriggerEvents,
      dayLogs: weekResult.stats.dayLogs.map((d) => ({
        day: d.day,
        dayRelief: d.dayRelief,
        roundTriggerEvents: d.roundTriggerEvents,
        eventsCount: (d.events || []).length,
      })),
    },
  };
}

async function runToyV4Verification(browser, baseUrl, watcherState) {
  const viewports = [
    { name: 'mobile390x844', width: 390, height: 844 },
    { name: 'mobile375x667', width: 375, height: 667 },
  ];
  const forbiddenDevTerms = [
    'moodBefore',
    'smoothThreadBonus',
    'comboMult',
    'roomMood',
    'baseRaw',
    'Card1',
    'Card2',
    'Policy',
    'RNG',
    'OVERFLOW',
    '四周收官',
    '排段位',
  ];

  const assertZeroScrollAndBounds = async (page, vp, label, checkHandCards = true) => {
    const metrics = await page.evaluate((mustCheckHand) => {
      const docEl = document.documentElement;
      const shell = document.querySelector('.toy-shell');
      const shellRect = shell ? shell.getBoundingClientRect() : null;
      const cta = document.querySelector('[data-toy-cta]');
      const ctaRect = cta ? cta.getBoundingClientRect() : null;
      const handRects = mustCheckHand
        ? Array.from(document.querySelectorAll('[data-toy-hand]')).map((el) => {
            const r = el.getBoundingClientRect();
            return { id: el.getAttribute('data-toy-hand'), bottom: r.bottom, right: r.right, height: r.height };
          })
        : [];
      const smallTargets = Array.from(document.querySelectorAll('.toy-shell button, .toy-shell [role="button"]'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 20), w: r.width, h: r.height };
        })
        .filter((item) => item.w > 0 && item.h > 0 && (item.w < 43.5 || item.h < 43.5));

      const stageTopItems = Array.from(
        document.querySelectorAll('.toy-stage-top [data-asset-slot="avatarSlot"], .toy-stage-top .toy-mood-badge, .toy-stage-top .toy-buff-chip')
      ).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          cls: el.className,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          height: r.height,
        };
      });
      let stageTopOverlap = null;
      for (let i = 0; i < stageTopItems.length; i++) {
        for (let j = i + 1; j < stageTopItems.length; j++) {
          const a = stageTopItems[i];
          const b = stageTopItems[j];
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlapX > 1 && overlapY > 1) {
            stageTopOverlap = { a: a.cls, b: b.cls, overlapX, overlapY };
          }
        }
      }
      const moodBadge = document.querySelector('.toy-stage-top .toy-mood-badge');
      const moodBadgeHeight = moodBadge ? moodBadge.getBoundingClientRect().height : 0;

      const nestedInteractiveCount = document.querySelectorAll('.toy-shell button button, .toy-shell [role="button"] button').length;
      return {
        docScrollW: docEl.scrollWidth,
        docClientW: docEl.clientWidth,
        docScrollH: docEl.scrollHeight,
        docClientH: docEl.clientHeight,
        shellScrollH: shell ? shell.scrollHeight : 0,
        shellClientH: shell ? shell.clientHeight : 0,
        shellRectBottom: shellRect ? shellRect.bottom : 0,
        ctaBottom: ctaRect ? ctaRect.bottom : 0,
        handRects,
        smallTargets,
        stageTopOverlap,
        moodBadgeHeight,
        nestedInteractiveCount,
        innerText: document.getElementById('app')?.innerText || '',
      };
    }, checkHandCards);

    assert.ok(
      metrics.docScrollW <= vp.width,
      `${label}: horizontal overflow (${metrics.docScrollW} > ${vp.width})`
    );
    assert.ok(
      metrics.docScrollH <= vp.height,
      `${label}: vertical document overflow (${metrics.docScrollH} > ${vp.height})`
    );
    assert.ok(
      metrics.shellScrollH <= metrics.shellClientH + 1,
      `${label}: .toy-shell internal vertical overflow (${metrics.shellScrollH} > ${metrics.shellClientH})`
    );
    assert.ok(
      metrics.ctaBottom <= vp.height + 1,
      `${label}: bottom CTA clipped (${metrics.ctaBottom} > ${vp.height})`
    );
    assert.equal(
      metrics.smallTargets.length,
      0,
      `${label}: interactive touch target < 44x44px: ${JSON.stringify(metrics.smallTargets)}`
    );
    assert.equal(
      metrics.stageTopOverlap,
      null,
      `${label}: .toy-stage-top element overlap: ${JSON.stringify(metrics.stageTopOverlap)}`
    );
    if (metrics.moodBadgeHeight > 0) {
      assert.ok(
        metrics.moodBadgeHeight <= 36,
        `${label}: .toy-mood-badge wrapped vertically (height=${metrics.moodBadgeHeight})`
      );
    }
    assert.equal(
      metrics.nestedInteractiveCount,
      0,
      `${label}: nested interactive buttons detected (${metrics.nestedInteractiveCount})`
    );
    if (checkHandCards) {
      assert.equal(metrics.handRects.length, 4, `${label}: expected 4 hand cards`);
      for (const hr of metrics.handRects) {
        assert.ok(hr.bottom <= vp.height + 1, `${label}: hand card ${hr.id} clipped bottom=${hr.bottom}`);
      }
    }
    for (const term of forbiddenDevTerms) {
      assert.equal(
        metrics.innerText.includes(term),
        false,
        `${label}: forbidden dev term "${term}" appeared in visible UI`
      );
    }
  };

  // Verify `/toy-v40` lands on archived v4.0 cleanly
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    await page.goto(`${baseUrl}/toy-v40`, { waitUntil: 'networkidle' });
    assert.ok((await page.locator('.toy-shell').count()) === 1, 'Expected /toy-v40 to mount .toy-shell');
    await ctx.close();
  }

  const results = {};
  for (const vp of viewports) {
    for (const modeRoute of ['/toy-v40/a', '/toy-v40/b']) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      attachNetworkAndErrorWatchers(page, watcherState);

      await page.goto(`${baseUrl}${modeRoute}`, { waitUntil: 'networkidle' });
      const labelBase = `${vp.name}${modeRoute}`;
      await assertZeroScrollAndBounds(page, vp, `${labelBase}:stage`, true);

      // Verify keyboard Enter selection on hand card (and toggle-off on Toy B)
      await page.focus('[data-toy-hand="story_02"]');
      await page.keyboard.press('Enter');
      const kbSelected = await page.getAttribute('[data-toy-hand="story_02"]', 'aria-pressed');
      assert.equal(kbSelected, 'true', `${labelBase}: Enter key must select focused hand card`);
      if (modeRoute.endsWith('/b')) {
        await page.focus('[data-toy-hand="story_02"]');
        await page.keyboard.press('Enter');
        const kbDeselected = await page.getAttribute('[data-toy-hand="story_02"]', 'aria-pressed');
        assert.equal(kbDeselected, 'false', `${labelBase}: second Enter must deselect Toy B slot`);
      }

      // Verify Bottom Sheet + O6 jump link + manual hint + O6 error report + clipboard failure fallback + Escape focus restore
      await page.click('[data-focus-key="card-info-story_01"]');
      const sheetCheck = await page.evaluate(() => {
        const sheet = document.querySelector('[data-toy-detail-sheet]');
        const style = sheet ? window.getComputedStyle(sheet) : null;
        return {
          exists: Boolean(sheet),
          overscrollBehaviorY: style?.overscrollBehaviorY,
          text: sheet?.textContent || '',
          jumpHref: sheet?.querySelector('a[href^="https://www.bilibili.com/video/"]')?.getAttribute('href') || '',
          focusInsideSheet: Boolean(sheet && sheet.contains(document.activeElement)),
        };
      });
      assert.equal(sheetCheck.exists, true, `${labelBase}: detail Bottom Sheet missing`);
      assert.equal(sheetCheck.overscrollBehaviorY, 'contain', `${labelBase}: Bottom Sheet must isolate scroll`);
      assert.equal(sheetCheck.focusInsideSheet, true, `${labelBase}: opening Bottom Sheet must move focus inside dialog`);
      assert.ok(sheetCheck.text.includes('*筛选由AI完成，可能存在不准确的情况'), `${labelBase}: AI disclaimer missing`);
      assert.ok(sheetCheck.jumpHref.includes('BV1TvqAB2EMm') && sheetCheck.jumpHref.includes('t=4739'), `${labelBase}: Bilibili jump URL invalid`);

      await page.click('[data-toy-action="open-error-report"]');
      const errJsonText = await page.textContent('[data-toy-error-sheet] .toy-pre-json');
      const errPayload = JSON.parse(errJsonText || '{}');
      assert.equal(errPayload.report_type, 'quote_error_report');
      assert.equal(errPayload.quote_id, 'q_c13');
      assert.equal(errPayload.timestamp_hms, '01:18:59');
      assert.equal(errPayload.clip_start_sec, 4739);

      // Force clipboard failure to verify honest failure state + manual selection fallback (never false "已复制")
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: () => Promise.reject(new Error('denied')) },
        });
      });
      await page.click('[data-toy-action="copy-error-report"]');
      const copyBtnAfterFail = await page.textContent('[data-toy-action="copy-error-report"]');
      assert.equal(
        Boolean(copyBtnAfterFail && copyBtnAfterFail.includes('已复制')),
        false,
        `${labelBase}: clipboard failure must never show 已复制`
      );
      const fallbackAlert = await page.textContent('.toy-copy-fallback-note');
      assert.ok(fallbackAlert && fallbackAlert.includes('手动复制'), `${labelBase}: clipboard failure fallback hint missing`);
      const selectedJson = await page.evaluate(() => window.getSelection()?.toString() || '');
      assert.ok(selectedJson.includes('"quote_error_report"'), `${labelBase}: clipboard failure should auto-select JSON text`);

      // Press Escape twice -> closes error sheet then detail sheet and restores focus to opener
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('[data-toy-error-sheet]').count(), 0, `${labelBase}: Escape must close error sheet`);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('[data-toy-detail-sheet]').count(), 0, `${labelBase}: Escape must close detail sheet`);
      const restoredFocusKey = await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || '');
      assert.equal(restoredFocusKey, 'card-info-story_01', `${labelBase}: Escape close must restore focus to opener`);

      // Verify Supply Screen: 0 pre-selection + zero vertical scroll + 4+3 atomic swap
      await page.click('[data-toy-action="open-supply"]');
      await assertZeroScrollAndBounds(page, vp, `${labelBase}:supply`, true);
      const preSelectedPool = await page.locator('[data-toy-pool].is-selected').count();
      assert.equal(preSelectedPool, 0, `${labelBase}: supply pool must start with 0 pre-selected cards`);

      // Swap story_03 in for story_04
      await page.click('[data-toy-pool="story_03"]');
      await page.click('[data-toy-hand="story_04"]');
      const hasStory03InHand = await page.locator('[data-toy-hand="story_03"]').count();
      assert.equal(hasStory03InHand, 1, `${labelBase}: atomic swap did not place story_03 in hand`);
      await assertZeroScrollAndBounds(page, vp, `${labelBase}:post-swap`, true);

      // Mute toggle
      await page.click('[data-toy-action="toggle-mute"]');
      const muteText = await page.textContent('[data-toy-action="toggle-mute"]');
      assert.equal(muteText?.trim(), '🔇');
      await page.click('[data-toy-action="toggle-mute"]');

      // Play Segment 1 -> observe 5-beat performance + 3 real danmaku + tap-to-speed-up + supply locked
      if (modeRoute.endsWith('/a')) {
        await page.click('[data-toy-hand="story_01"]');
        await page.click('[data-toy-action="pick-host-action"][data-host-action="deadpan_save"]');
      } else {
        await page.click('[data-toy-hand="story_01"]');
        await page.click('[data-toy-hand="story_02"]');
        await page.click('[data-toy-action="swap-pair-order"]'); // exercise ⇄ swap order
        await page.click('[data-toy-action="swap-pair-order"]');
      }
      await page.click('[data-toy-action="play-segment"]');

      // Advance to Beat 5 via tap-to-speed-up so danmaku burst + score pop appear deterministically
      await page.click('[data-toy-action="skip-performance"]');
      const hudLeftText = await page.textContent('.toy-hud-left');
      assert.ok(
        hudLeftText && hudLeftText.includes('第1/3段'),
        `${labelBase}: HUD must still display 第1/3段 during Segment 1 performance, got "${hudLeftText}"`
      );
      await assertZeroScrollAndBounds(page, vp, `${labelBase}:beat5`, true);
      const dmCount = await page.locator('[data-toy-danmaku-burst] .toy-dm-lane').count();
      assert.equal(dmCount, 3, `${labelBase}: expected 3 real near-window danmaku lanes during performance`);
      const supplyDisabled = await page.locator('[data-toy-action="open-supply"]').isDisabled();
      assert.equal(supplyDisabled, true, `${labelBase}: supply must lock after Segment 1 starts`);

      // Finish 5-beat performance -> reach between_segments -> verify <100 early-finish label + 2-tap confirm
      await page.click('[data-toy-action="skip-performance"]');
      assert.ok((await page.locator('[data-toy-between]').count()) === 1, `${labelBase}: expected between_segments`);
      const earlyFinishLabel = (await page.textContent('[data-toy-action="finish-night"]'))?.trim() || '';
      assert.ok(
        earlyFinishLabel.includes('未达标'),
        `${labelBase}: <100 finish button must clearly say 未达标, got "${earlyFinishLabel}"`
      );
      await page.click('[data-toy-action="finish-night"]');
      assert.equal(await page.locator('[data-toy-settled]').count(), 0, `${labelBase}: first tap <100 must require confirmation`);
      const confirmLabel = (await page.textContent('[data-toy-action="finish-night"]'))?.trim() || '';
      assert.ok(confirmLabel.includes('确认放弃'), `${labelBase}: confirmation label missing, got "${confirmLabel}"`);
      await page.click('[data-toy-action="finish-night"]');
      const settledText = await page.textContent('[data-toy-settled]');
      assert.ok(settledText && settledText.includes('晚安喜欢你'), `${labelBase}: goodnight danmaku missing`);
      await assertZeroScrollAndBounds(page, vp, `${labelBase}:settled`, false);

      // 1-tap restart & 1-tap A<->B mode switch
      await page.click('[data-toy-action="restart-night"]');
      assert.equal(await page.locator('[data-toy-hand]').count(), 4);
      await page.click('[data-toy-action="switch-mode"]');
      const switchedMode = await page.getAttribute('.toy-shell', 'data-toy-mode');
      assert.equal(switchedMode, modeRoute.endsWith('/a') ? 'toy_b' : 'toy_a');

      results[labelBase] = 'ok (zero scroll + atomic swap + O6 sheet + a11y + clipboard fallback + early-finish confirm + 5-beat)';
      await ctx.close();
    }
  }

  // Full 3-segment natural browser E2E: Toy A (>=100 lock smooth AND 3-seg god_stream)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    await page.goto(`${baseUrl}/toy-v40/a`, { waitUntil: 'networkidle' });

    const playToyASeg = async (cardId, action) => {
      await page.click(`[data-toy-hand="${cardId}"]`);
      await page.click(`[data-toy-action="pick-host-action"][data-host-action="${action}"]`);
      await page.click('[data-toy-action="play-segment"]');
      await page.click('[data-toy-action="skip-performance"]');
      await page.click('[data-toy-action="skip-performance"]');
    };

    // Seg 1: story_01 + deadpan_save (51) -> Seg 2: story_02 + ride_meme (107 >= 100)
    await playToyASeg('story_01', 'deadpan_save');
    await page.click('[data-toy-action="continue-segment"]');
    await playToyASeg('story_02', 'ride_meme');
    assert.equal(Number(await page.textContent('[data-toy-vibe-num]')), 107);
    const lockSmoothBtn = (await page.textContent('[data-toy-action="finish-night"]'))?.trim() || '';
    assert.ok(lockSmoothBtn.includes('锁定顺利下播'), `Expected >=100 lock label, got "${lockSmoothBtn}"`);
    await page.click('[data-toy-action="finish-night"]'); // 1-tap immediate lock when >=100!
    const smoothSettled = await page.textContent('[data-toy-settled]');
    assert.ok(smoothSettled && smoothSettled.includes('顺利下播'), `Expected smooth verdict, got "${smoothSettled}"`);

    // Restart -> complete all 3 segments to natural god_stream (>=150)
    await page.click('[data-toy-action="restart-night"]');
    await playToyASeg('story_01', 'deadpan_save');
    await page.click('[data-toy-action="continue-segment"]');
    await playToyASeg('story_02', 'ride_meme');
    await page.click('[data-toy-action="continue-segment"]');
    await playToyASeg('story_06', 'ride_meme');
    const godVibe = Number(await page.textContent('[data-toy-vibe-num]'));
    assert.ok(godVibe >= 150, `Expected 3-seg Toy A god_stream >=150, got ${godVibe}`);
    const godSettled = await page.textContent('[data-toy-settled]');
    assert.ok(godSettled && godSettled.includes('深夜神回'), `Expected 深夜神回 verdict, got "${godSettled}"`);
    results.toyAFull3Seg = `ok (seg2 lock smooth=107 + full 3-seg god_stream=${godVibe})`;
    await ctx.close();
  }

  // Full 3-segment natural browser E2E: Toy B (>=100 then Seg 3 cold whiff drops <100 -> cold_end + natural #3 shield save)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    await page.goto(`${baseUrl}/toy-v40/b`, { waitUntil: 'networkidle' });

    const playToyBSeg = async (c1, c2) => {
      await page.click(`[data-toy-hand="${c1}"]`);
      await page.click(`[data-toy-hand="${c2}"]`);
      await page.click('[data-toy-action="play-segment"]');
      await page.click('[data-toy-action="skip-performance"]');
      await page.click('[data-toy-action="skip-performance"]');
    };

    // Default hand: Seg 1 story_01->story_06 (59) -> Seg 2 story_04->story_02 (104 >= 100) -> Seg 3 story_06->story_01 (95 < 100 cold_end!)
    await playToyBSeg('story_01', 'story_06');
    await page.click('[data-toy-action="continue-segment"]');
    await playToyBSeg('story_04', 'story_02');
    assert.equal(Number(await page.textContent('[data-toy-vibe-num]')), 104);
    const lockBtnB = (await page.textContent('[data-toy-action="finish-night"]'))?.trim() || '';
    assert.ok(lockBtnB.includes('锁定顺利下播'), `Toy B >=100 finish button mismatch: "${lockBtnB}"`);
    await page.click('[data-toy-action="continue-segment"]');
    await playToyBSeg('story_06', 'story_01');
    const droppedVibe = Number(await page.textContent('[data-toy-vibe-num]'));
    assert.equal(droppedVibe, 95, `Expected Toy B Seg 3 cold whiff drop 104->95, got ${droppedVibe}`);
    const coldSettled = await page.textContent('[data-toy-settled]');
    assert.ok(coldSettled && coldSettled.includes('冷场收尾'), `Expected 冷场收尾 after dropping <100, got "${coldSettled}"`);

    // Restart -> natural #3 bottle-shield save in Toy B (swap story_03 in -> Seg 1 story_03->story_02 -> Seg 2 story_06->story_01)
    await page.click('[data-toy-action="restart-night"]');
    await page.click('[data-toy-action="open-supply"]');
    await page.click('[data-toy-pool="story_03"]');
    await page.click('[data-toy-hand="story_04"]');
    await playToyBSeg('story_03', 'story_02');
    await page.click('[data-toy-action="continue-segment"]');
    await page.click('[data-toy-hand="story_06"]');
    await page.click('[data-toy-hand="story_01"]');
    await page.click('[data-toy-action="play-segment"]');
    await page.click('[data-toy-action="skip-performance"]');
    const shieldPop = await page.textContent('[data-toy-score-pop]');
    assert.ok(shieldPop && shieldPop.includes('水瓶缓冲救场'), `Expected natural #3 shield save pop, got "${shieldPop}"`);
    const moodAfterShield = await page.textContent('.toy-mood-badge');
    assert.ok(moodAfterShield && moodAfterShield.includes('暖场'), `Expected mood 暖场 after shield save, got "${moodAfterShield}"`);
    results.toyBFull3SegAndShield = 'ok (seg2=104 -> seg3 whiff=95 cold_end + natural #3 bottle-shield save)';
    await ctx.close();
  }
  return results;
}

async function runBattleV42Verification(browser, baseUrl, watcherState) {
  const viewports = [
    { name: 'mobile390x844', width: 390, height: 844 },
    { name: 'mobile375x667', width: 375, height: 667 },
  ];

  const forbiddenTerms = [
    '客观事迹摘要',
    '真实录播原话',
    '再说遍',
    '高光没',
    'Boss 1',
    'Boss 2',
    'Boss 3',
    'round(',
    'moodBefore',
    'comboMult',
    'roomMood',
    'carryDmg',
    'carryCombo',
    'barrageHits',
    'echoCount',
    'RNG',
  ];

  const seenAssetSlots = new Set();

  // Verify `/` lands on `/toy` AND dynamic splitting prevents legacyApp / toyApp chunks from loading on `/toy`
  {
    const loadedJs = [];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    page.on('response', (res) => {
      if (res.url().endsWith('.js')) loadedJs.push(new URL(res.url()).pathname);
    });
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    assert.ok(new URL(page.url()).pathname.startsWith('/toy'), `Expected / to resolve to /toy, got ${page.url()}`);
    assert.equal(
      loadedJs.some((p) => /legacyApp|toyApp/i.test(p)),
      false,
      `Expected /toy not to load legacyApp/toyApp chunks, loaded: ${JSON.stringify(loadedJs)}`
    );
    const distJsFiles = fs.readdirSync(path.join(DIST_DIR, 'assets')).filter((f) => f.endsWith('.js'));
    assert.ok(distJsFiles.length >= 4, `Expected >=4 route-split JS chunks, got ${JSON.stringify(distJsFiles)}`);
    await ctx.close();
  }

  const assertBattleClean = async (page, vp, label) => {
    const metrics = await page.evaluate((banned) => {
      const docEl = document.documentElement;
      const shell = document.querySelector('.battle-shell');
      const smallTargets = Array.from(
        document.querySelectorAll('.battle-shell button, .battle-shell [role="button"]')
      )
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 20),
            w: r.width,
            h: r.height,
          };
        })
        .filter((t) => t.w > 0 && t.h > 0 && (t.w < 43.5 || t.h < 43.5));

      const nestedButtons = document.querySelectorAll(
        '.battle-shell button button, .battle-shell [role="button"] button, .battle-shell button [role="button"]'
      ).length;

      const clippedTexts = [];
      const textEls = Array.from(
        document.querySelectorAll(
          '.battle-shell .battle-card-name, .battle-shell .battle-offer-name, .battle-shell .battle-offer-hint, .battle-shell .battle-starter-name, .battle-shell .battle-starter-adds, .battle-shell .battle-starter-desc, .battle-shell .battle-inspector-title, .battle-shell .battle-inspector-rule, .battle-shell .battle-boss-rule, .battle-shell .battle-guide-line, .battle-shell .battle-diagnosis-box, .battle-shell .battle-dm-item'
        )
      );
      for (const el of textEls) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const st = window.getComputedStyle(el);
        if (st.textOverflow === 'ellipsis') {
          clippedTexts.push({ cls: el.className, reason: 'ellipsis' });
        }
        if (el.scrollWidth > el.clientWidth + 2) {
          clippedTexts.push({
            cls: el.className,
            reason: `scrollW=${el.scrollWidth}>clientW=${el.clientWidth}`,
            text: (el.textContent || '').trim().slice(0, 24),
          });
        }
        if (st.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 2) {
          clippedTexts.push({
            cls: el.className,
            reason: `scrollH=${el.scrollHeight}>clientH=${el.clientHeight}`,
          });
        }
      }

      const assetSlots = Array.from(document.querySelectorAll('[data-asset-slot]'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { slot: el.getAttribute('data-asset-slot'), w: r.width, h: r.height };
        })
        .filter((item) => item.slot && item.w > 0 && item.h > 0)
        .map((item) => item.slot);

      const appText = document.getElementById('app')?.innerText || '';
      const hitForbidden = banned.filter((term) => appText.includes(term));

      return {
        docScrollW: docEl.scrollWidth,
        docScrollH: docEl.scrollHeight,
        shellScrollH: shell ? shell.scrollHeight : 0,
        shellClientH: shell ? shell.clientHeight : 0,
        smallTargets,
        nestedButtons,
        clippedTexts,
        assetSlots,
        hitForbidden,
      };
    }, forbiddenTerms);

    assert.ok(metrics.docScrollW <= vp.width, `${label}: horizontal overflow ${metrics.docScrollW} > ${vp.width}`);
    assert.ok(metrics.docScrollH <= vp.height, `${label}: vertical overflow ${metrics.docScrollH} > ${vp.height}`);
    assert.ok(
      metrics.shellScrollH <= metrics.shellClientH + 1,
      `${label}: .battle-shell internal scroll ${metrics.shellScrollH} > ${metrics.shellClientH}`
    );
    assert.equal(
      metrics.smallTargets.length,
      0,
      `${label}: touch targets < 44px: ${JSON.stringify(metrics.smallTargets)}`
    );
    assert.equal(metrics.nestedButtons, 0, `${label}: nested buttons=${metrics.nestedButtons}`);
    assert.equal(
      metrics.clippedTexts.length,
      0,
      `${label}: clipped texts: ${JSON.stringify(metrics.clippedTexts)}`
    );
    assert.equal(
      metrics.hitForbidden.length,
      0,
      `${label}: forbidden terms rendered: ${JSON.stringify(metrics.hitForbidden)}`
    );
    for (const s of metrics.assetSlots) {
      seenAssetSlots.add(s);
    }
  };

  const installFxRecorder = async (page) => {
    await page.evaluate(() => {
      const store = {
        fx: [],
        danmakuByRound: { 1: [], 2: [] },
        echoHasDanmaku: false,
      };
      const scan = () => {
        for (const el of document.querySelectorAll('[data-battle-fx]')) {
          const fx = el.getAttribute('data-battle-fx');
          if (fx && !store.fx.includes(fx)) store.fx.push(fx);
        }
        const echoBubble = document.querySelector('[data-battle-fx="echo-bubble"]');
        if (echoBubble && document.querySelector('[data-battle-danmaku-stage]')) {
          store.echoHasDanmaku = true;
        }
        for (const el of document.querySelectorAll('[data-danmaku-id]')) {
          const id = el.getAttribute('data-danmaku-id');
          const r = Number(el.getAttribute('data-danmaku-round') || 0);
          if (id && (r === 1 || r === 2) && !store.danmakuByRound[r].includes(id)) {
            store.danmakuByRound[r].push(id);
          }
        }
      };
      window.__battleFxRec = store;
      if (window.__battleFxObs) window.__battleFxObs.disconnect();
      const target = document.getElementById('app') || document.body;
      window.__battleFxObs = new MutationObserver(scan);
      window.__battleFxObs.observe(target, { childList: true, subtree: true });
      scan();
    });
  };

  const readFxRecorder = async (page) =>
    page.evaluate(() => {
      if (window.__battleFxObs) {
        window.__battleFxObs.disconnect();
        window.__battleFxObs = null;
      }
      return window.__battleFxRec;
    });

  const startWithSeed = async (page, seed) => {
    await page.click('[data-battle-action="open-seed"]');
    await page.waitForSelector('[data-battle-seed-sheet]');
    await page.fill('#battle-seed-input', String(seed));
    await page.click('[data-battle-seed-sheet] [data-battle-action="restart-new-seed"]');
    await page.waitForSelector('[data-battle-start-draft]');
  };

  const dragBetween = async (page, srcSelector, dstSelector) => {
    const src = page.locator(srcSelector).first();
    const dst = page.locator(dstSelector).first();
    const sb = await src.boundingBox();
    const db = await dst.boundingBox();
    assert.ok(sb && db, `dragBetween missing box for ${srcSelector} -> ${dstSelector}`);
    const sx = sb.x + sb.width * 0.35;
    const sy = sb.y + sb.height * 0.5;
    const dx = db.x + db.width * 0.35;
    const dy = db.y + db.height * 0.5;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + (dx - sx) * 0.4, sy + (dy - sy) * 0.4, { steps: 4 });
    await page.mouse.move(dx, dy, { steps: 6 });
    await page.mouse.up();
  };

  const reorderFormation = async (page, targetFormation) => {
    const readOrder = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('[data-battle-action="pick-prep-slot"]'))
          .sort((a, b) => Number(a.getAttribute('data-battle-slot-index')) - Number(b.getAttribute('data-battle-slot-index')))
          .map((el) => el.getAttribute('data-battle-card-id'))
      );

    let current = await readOrder();
    for (let i = 0; i < 6; i += 1) {
      if (current[i] === targetFormation[i]) continue;
      const j = current.indexOf(targetFormation[i], i + 1);
      assert.ok(j > i, `Cannot find ${targetFormation[i]} at >=${i} in ${JSON.stringify(current)}`);
      await dragBetween(
        page,
        `[data-battle-action="pick-prep-slot"][data-battle-slot-index="${j}"]`,
        `[data-battle-action="pick-prep-slot"][data-battle-slot-index="${i}"]`
      );
      current = await readOrder();
    }
    assert.deepEqual(current, targetFormation);
  };

  const vpSummary = {};
  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    const labelBase = `${vp.name}:v42`;

    await page.goto(`${baseUrl}/toy`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-battle-start-draft]');
    await assertBattleClean(page, vp, `${labelBase}:start_draft`);
    assert.equal(await page.locator('[data-battle-start-draft] .is-selected').count(), 0, `${labelBase}: start draft must have 0 pre-selection`);
    assert.equal(await page.locator('[data-battle-action="confirm-starter"]').isDisabled(), true);

    // Path 1: Seed 100001 (pack_barrage), 3-night win with Night 2 defeat -> atomic rollback -> Boss 3A armor shatter
    await startWithSeed(page, 100001);
    await assertBattleClean(page, vp, `${labelBase}:seed100001_start_draft`);
    await page.click('[data-battle-starter="pack_barrage"]');
    await page.click('[data-battle-action="confirm-starter"]');
    await page.waitForSelector('.battle-grid-6');
    await assertBattleClean(page, vp, `${labelBase}:p1_prep_n1`);

    // Verify Prep co-visibility of 2x3 grid + bottom inspector + CTA within viewport
    const prepBoxes = await page.evaluate(() => {
      const g = document.querySelector('.battle-grid-6')?.getBoundingClientRect();
      const insp = document.querySelector('[data-battle-inspector]')?.getBoundingClientRect();
      const cta = document.querySelector('[data-battle-action="start-battle"]')?.getBoundingClientRect();
      return { g, insp, cta };
    });
    assert.ok(prepBoxes.g && prepBoxes.insp && prepBoxes.cta, `${labelBase}: prep grid/inspector/CTA missing`);
    assert.ok(prepBoxes.insp.bottom <= vp.height + 1 && prepBoxes.cta.bottom <= vp.height + 1, `${labelBase}: prep bottom overflow`);

    // Verify click-only-inspect in Prep (clicking 2 different slots must NOT swap them) + O6 Detail Sheet + Clipboard Fallback
    const prepOrderBeforeClicks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-action="pick-prep-slot"]'))
        .sort((a, b) => Number(a.getAttribute('data-battle-slot-index')) - Number(b.getAttribute('data-battle-slot-index')))
        .map((el) => el.getAttribute('data-battle-card-id'))
    );
    await page.click('[data-battle-action="pick-prep-slot"][data-battle-slot-index="1"]');
    await page.click('[data-battle-action="pick-prep-slot"][data-battle-slot-index="3"]');
    const prepOrderAfterClicks = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-action="pick-prep-slot"]'))
        .sort((a, b) => Number(a.getAttribute('data-battle-slot-index')) - Number(b.getAttribute('data-battle-slot-index')))
        .map((el) => el.getAttribute('data-battle-card-id'))
    );
    assert.deepEqual(prepOrderAfterClicks, prepOrderBeforeClicks, `${labelBase}: clicking prep slots must ONLY inspect, never swap`);
    await page.click('[data-focus-key="prep-info-story_01"]');
    const sheetInfo = await page.evaluate(() => {
      const sheet = document.querySelector('[data-battle-detail-sheet]');
      const st = sheet ? window.getComputedStyle(sheet) : null;
      return {
        exists: Boolean(sheet),
        overscrollY: st?.overscrollBehaviorY,
        text: sheet?.textContent || '',
        jumpHref: sheet?.querySelector('a[href^="https://www.bilibili.com/video/"]')?.getAttribute('href') || '',
        focusInSheet: Boolean(sheet && sheet.contains(document.activeElement)),
      };
    });
    assert.equal(sheetInfo.exists, true, `${labelBase}: detail sheet missing`);
    assert.equal(sheetInfo.overscrollY, 'contain', `${labelBase}: detail sheet scroll isolation missing`);
    assert.equal(sheetInfo.focusInSheet, true, `${labelBase}: detail sheet focus trap failed`);
    assert.equal(sheetInfo.text.includes('客观事迹摘要'), false, `${labelBase}: banned heading 客观事迹摘要`);
    assert.equal(sheetInfo.text.includes('真实录播原话'), false, `${labelBase}: banned heading 真实录播原话`);
    assert.ok(sheetInfo.text.includes('战斗效果'), `${labelBase}: 战斗效果 heading missing`);
    assert.ok(sheetInfo.text.includes('*筛选由AI完成，可能存在不准确的情况'), `${labelBase}: AI disclaimer missing`);
    assert.ok(sheetInfo.jumpHref.includes('BV1TvqAB2EMm') && sheetInfo.jumpHref.includes('t=4739'), `${labelBase}: jump URL invalid`);

    await page.click('[data-battle-action="open-error-report"]');
    const errPayload = JSON.parse((await page.textContent('[data-battle-error-sheet] .battle-pre-json')) || '{}');
    assert.equal(errPayload.pack_version, 'v4.2-battle-deck');
    assert.equal(errPayload.quote_id, 'q_c13');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')) },
      });
    });
    await page.click('[data-battle-action="copy-error-report"]');
    await page.waitForSelector('.battle-copy-fallback-note');
    const copyLabel = await page.textContent('[data-battle-action="copy-error-report"]');
    assert.equal(Boolean(copyLabel && copyLabel.includes('已复制')), false, `${labelBase}: must not claim 已复制 on fail`);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const restoredKey = await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || '');
    assert.equal(restoredKey, 'prep-info-story_01', `${labelBase}: Escape must restore focus`);

    // Mute toggle
    await page.click('[data-battle-action="toggle-mute"]');
    assert.equal((await page.textContent('[data-battle-action="toggle-mute"]'))?.trim(), '🔇');
    await page.click('[data-battle-action="toggle-mute"]');

    // N1 battle with Seed 100001 pack_barrage (observe barrage-darts + R1/R2 danmaku rotation)
    await installFxRecorder(page);
    await page.click('[data-battle-action="start-battle"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_battle_n1_live`);
    await page.click('[data-battle-speed="2"]');
    await page.waitForSelector('[data-battle-outcome="night1_victory"]', { timeout: 25000 });
    const fxP1N1 = await readFxRecorder(page);
    assert.ok(fxP1N1.fx.includes('barrage-darts'), `${labelBase}: barrage-darts FX missing in P1 N1: ${JSON.stringify(fxP1N1.fx)}`);
    assert.ok(fxP1N1.danmakuByRound[1].length >= 4 && fxP1N1.danmakuByRound[2].length >= 4, `${labelBase}: R1/R2 danmaku rotation incomplete`);
    const diffP1R2 = fxP1N1.danmakuByRound[2].filter((id) => !fxP1N1.danmakuByRound[1].includes(id));
    assert.ok(diffP1R2.length >= 2, `${labelBase}: R2 must rotate to slot [2,0] new danmaku`);
    assert.equal(await page.getAttribute('[data-battle-boss-hp]', 'data-battle-boss-hp'), '0', `${labelBase}: N1 victory Boss HP must be 0`);
    assert.equal(await page.getAttribute('[data-battle-boss-svg]', 'data-boss-state'), 'defeated');
    await assertBattleClean(page, vp, `${labelBase}:p1_night1_victory`);

    // Post-Night 1 Draft (assert 0 pre-selection in both Step A and Step B + active hand inspection)
    await page.click('[data-battle-action="go-draft"]');
    await page.waitForSelector('[data-battle-draft-screen="card"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_draft1_card`);
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0);
    assert.equal(await page.locator('[data-battle-action="draft-next-step"]').isDisabled(), true);
    const draftInspectorInit = await page.textContent('[data-battle-draft-inspector] .battle-inspector-detail');
    assert.ok(draftInspectorInit && draftInspectorInit.trim().length >= 8, `${labelBase}: draft active hand inspector must show effect detail`);
    // Clicking active hand card sibling ⓘ opens O6 detail sheet without triggering swap selection
    await page.click('[data-focus-key="draft-active-info-1"]');
    await page.waitForSelector('[data-battle-detail-sheet]');
    const activeDetailText = await page.textContent('[data-battle-detail-sheet]');
    assert.ok(activeDetailText && activeDetailText.includes('战斗效果'), `${labelBase}: active hand ⓘ sheet must show effect detail`);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0);
    const offers1 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-offer-card]')).map((el) => el.getAttribute('data-battle-offer-card'))
    );
    // Click candidate & active slot -> MUST only inspect, NOT select swap
    await page.click('[data-battle-offer-card="story_11"]');
    assert.equal(await page.getAttribute('[data-battle-draft-inspector]', 'data-inspected-card-id'), 'story_11');
    await page.click('[data-battle-draft-slot="2"]');
    const inspectedAfterSlot2 = await page.getAttribute('[data-battle-draft-inspector]', 'data-inspected-card-id');
    const slot2CardId = await page.getAttribute('[data-battle-draft-slot="2"]', 'data-battle-card-id');
    assert.equal(inspectedAfterSlot2, slot2CardId, `${labelBase}: clicking active hand slot in draft must update bottom effect inspector`);
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0, `${labelBase}: clicking in swap draft must NOT select`);
    assert.equal(await page.locator('[data-battle-action="draft-next-step"]').isDisabled(), true, `${labelBase}: CTA stays disabled until dragged`);
    // P1 Keyboard accessibility: Tab/focus offer -> Enter arms -> Esc cancels -> Enter arms -> focus active slot -> Enter confirms swap
    await page.focus('[data-battle-offer-card="story_11"]');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.battle-offer-card.is-kbd-armed').count(), 1, `${labelBase}: Enter on focused offer must arm keyboard swap`);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.battle-offer-card.is-kbd-armed').count(), 0, `${labelBase}: Escape must cancel keyboard pending swap`);
    await page.focus('[data-battle-offer-card="story_11"]');
    await page.keyboard.press('Enter');
    await page.focus('[data-battle-draft-slot="2"]');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('[data-battle-action="draft-next-step"]').isDisabled(), false, `${labelBase}: keyboard Enter on active slot must stage swap`);
    await assertBattleClean(page, vp, `${labelBase}:p1_draft1_card_kbd_staged`);
    // P2 Cancel staged swap button restores 0 pre-selection cleanly
    await page.click('[data-battle-action="cancel-draft-swap"]');
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0, `${labelBase}: cancel-draft-swap must restore 0 selection`);
    assert.equal(await page.locator('[data-battle-action="draft-next-step"]').isDisabled(), true, `${labelBase}: CTA must disable after cancel-draft-swap`);
    // Drag candidate card onto active slot #3 (index 2) to stage swap
    await dragBetween(page, '[data-battle-offer-card="story_11"]', '[data-draft-drop-slot="2"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_draft1_card_staged`);
    await page.click('[data-battle-action="draft-next-step"]');
    await page.waitForSelector('[data-battle-draft-screen="device"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_draft1_device`);
    assert.equal(await page.locator('[data-battle-draft-screen="device"] .is-selected').count(), 0);
    assert.equal(await page.locator('[data-battle-action="confirm-draft"]').isDisabled(), true);
    const devOffers1 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-device-offer]')).map((el) => el.getAttribute('data-battle-device-offer'))
    );
    await page.click('[data-battle-device-offer="dev_02"]');
    await page.click('[data-battle-action="confirm-draft"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_prep_n2`);

    // Device Sheet check
    await page.click('[data-battle-action="open-devices"]');
    await page.waitForSelector('[data-battle-device-sheet]');
    const devSheetTitle = await page.textContent('[data-battle-device-sheet] .battle-sheet-title');
    assert.ok(devSheetTitle && devSheetTitle.includes('1 / 2'), `${labelBase}: expected 1 / 2 device count`);
    await page.keyboard.press('Escape');

    // Intentional Night 2 Defeat -> Atomic Rollback to Post-Night 1 Draft (verify identical offers + 0 device stacking)
    await reorderFormation(page, ['story_04', 'story_08', 'story_11', 'story_01', 'story_09', 'story_10']);
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-action="fast-forward"]');
    await page.waitForSelector('[data-battle-outcome="night2_defeat"]');
    await assertBattleClean(page, vp, `${labelBase}:p1_night2_defeat`);
    const diagN2 = await page.textContent('[data-battle-diagnosis]');
    assert.ok(diagN2 && diagN2.length > 10, `${labelBase}: expected N2 defeat causal diagnosis`);

    await page.click('[data-battle-action="rollback-draft"]');
    await page.waitForSelector('[data-battle-draft-screen="card"]');
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0);
    const offers1AfterRollback = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-offer-card]')).map((el) => el.getAttribute('data-battle-offer-card'))
    );
    assert.deepEqual(offers1AfterRollback, offers1, `${labelBase}: N2 rollback must restore identical card offers`);
    await dragBetween(page, '[data-battle-offer-card="story_11"]', '[data-draft-drop-slot="2"]');
    await page.click('[data-battle-action="draft-next-step"]');
    const devOffers1AfterRollback = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-device-offer]')).map((el) => el.getAttribute('data-battle-device-offer'))
    );
    assert.deepEqual(devOffers1AfterRollback, devOffers1, `${labelBase}: N2 rollback must restore identical device offers`);
    await page.click('[data-battle-device-offer="dev_02"]');
    await page.click('[data-battle-action="confirm-draft"]');
    await page.click('[data-battle-action="open-devices"]');
    assert.ok(((await page.textContent('[data-battle-device-sheet] .battle-sheet-title')) || '').includes('1 / 2'), `${labelBase}: device stacked after rollback!`);
    await page.keyboard.press('Escape');

    // Win Night 2 directly -> Post-Night 2 Draft -> Win Night 3 with Boss 3A armor shatter
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-action="fast-forward"]');
    await page.waitForSelector('[data-battle-outcome="night2_victory"]');
    await page.click('[data-battle-action="go-draft"]');
    await page.waitForSelector('[data-battle-draft-screen="card"]');
    await dragBetween(page, '[data-battle-offer-card="story_07"]', '[data-draft-drop-slot="2"]');
    await page.click('[data-battle-action="draft-next-step"]');
    await page.click('[data-battle-device-offer="dev_05"]');
    await page.click('[data-battle-action="confirm-draft"]');

    await reorderFormation(page, ['story_01', 'story_10', 'story_04', 'story_07', 'story_09', 'story_08']);
    await assertBattleClean(page, vp, `${labelBase}:p1_prep_n3`);
    await installFxRecorder(page);
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-speed="2"]');
    await page.waitForSelector('[data-battle-outcome="run_victory"]', { timeout: 25000 });
    const fxP1N3 = await readFxRecorder(page);
    assert.ok(fxP1N3.fx.includes('armor-shatter'), `${labelBase}: Boss 3A armor-shatter FX missing: ${JSON.stringify(fxP1N3.fx)}`);
    assert.equal(await page.getAttribute('[data-battle-armor]', 'data-battle-armor'), 'broken');
    assert.equal(await page.getAttribute('[data-battle-boss-hp]', 'data-battle-boss-hp'), '0');
    assert.equal(await page.getAttribute('[data-battle-boss-svg]', 'data-boss-state'), 'defeated');
    const p1WinText = await page.textContent('[data-battle-outcome="run_victory"]');
    assert.ok(p1WinText && p1WinText.includes('#100001') && p1WinText.includes('晚安喜欢你'), `${labelBase}: P1 run_victory text mismatch`);
    await assertBattleClean(page, vp, `${labelBase}:p1_run_victory`);

    // Path 2: Seed 100002 (pack_echo), +8 Upgrade + Echo no-danmaku playback + Night 3 defeat rollback + 3-night clear
    await startWithSeed(page, 100002);
    await page.click('[data-battle-starter="pack_echo"]');
    await page.click('[data-battle-action="confirm-starter"]');
    await reorderFormation(page, ['story_08', 'story_02', 'story_04', 'story_01', 'story_12', 'story_13']);
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-action="fast-forward"]');
    await page.waitForSelector('[data-battle-outcome="night1_victory"]');

    // Draft 1: Upgrade mode (+8 on story_08)
    await page.click('[data-battle-action="go-draft"]');
    await page.click('[data-battle-action="draft-mode"][data-draft-mode="upgrade"]');
    await page.click('[data-battle-upgrade-card="story_08"]');
    await page.click('[data-battle-action="draft-next-step"]');
    await page.click('[data-battle-device-offer="dev_02"]');
    await page.click('[data-battle-action="confirm-draft"]');
    assert.ok(((await page.textContent('.battle-main')) || '').includes('+8'), `${labelBase}: expected +8 badge after Draft 1 upgrade`);

    // Night 2 Echo playback check (echo-loop / echo-bubble with 0 danmaku)
    await installFxRecorder(page);
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-speed="2"]');
    await page.waitForSelector('[data-battle-outcome="night2_victory"]', { timeout: 25000 });
    const fxP2N2 = await readFxRecorder(page);
    assert.ok(fxP2N2.fx.includes('echo-loop') && fxP2N2.fx.includes('echo-bubble'), `${labelBase}: echo FX missing in P2 N2: ${JSON.stringify(fxP2N2.fx)}`);
    assert.equal(fxP2N2.echoHasDanmaku, false, `${labelBase}: echo_retrigger must emit 0 danmaku`);

    // Draft 2 -> Intentional Night 3 Defeat -> Atomic Rollback to Draft 2 -> Reorder & Win Night 3
    await page.click('[data-battle-action="go-draft"]');
    await page.waitForSelector('[data-battle-draft-screen="card"]');
    const offers2 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-offer-card]')).map((el) => el.getAttribute('data-battle-offer-card'))
    );
    await dragBetween(page, '[data-battle-offer-card="story_14"]', '[data-draft-drop-slot="2"]');
    await page.click('[data-battle-action="draft-next-step"]');
    await page.click('[data-battle-device-offer="dev_05"]');
    await page.click('[data-battle-action="confirm-draft"]');

    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-action="fast-forward"]');
    await page.waitForSelector('[data-battle-outcome="night3_defeat"]');
    await assertBattleClean(page, vp, `${labelBase}:p2_night3_defeat`);

    await page.click('[data-battle-action="rollback-draft"]');
    await page.waitForSelector('[data-battle-draft-screen="card"]');
    assert.equal(await page.locator('[data-battle-draft-screen="card"] .is-selected').count(), 0);
    const offers2AfterRollback = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-battle-offer-card]')).map((el) => el.getAttribute('data-battle-offer-card'))
    );
    assert.deepEqual(offers2AfterRollback, offers2, `${labelBase}: N3 rollback must restore identical card offers`);
    await dragBetween(page, '[data-battle-offer-card="story_14"]', '[data-draft-drop-slot="2"]');
    await page.click('[data-battle-action="draft-next-step"]');
    await page.click('[data-battle-device-offer="dev_05"]');
    await page.click('[data-battle-action="confirm-draft"]');

    await page.click('[data-battle-action="open-devices"]');
    assert.ok(((await page.textContent('[data-battle-device-sheet] .battle-sheet-title')) || '').includes('2 / 2'), `${labelBase}: expected 2 / 2 device count after N3 rollback`);
    await page.keyboard.press('Escape');

    await reorderFormation(page, ['story_12', 'story_01', 'story_08', 'story_02', 'story_14', 'story_13']);
    await page.click('[data-battle-action="start-battle"]');
    await page.click('[data-battle-action="fast-forward"]');
    await page.waitForSelector('[data-battle-outcome="run_victory"]');
    assert.equal(await page.getAttribute('[data-battle-boss-hp]', 'data-battle-boss-hp'), '0');
    assert.equal(await page.getAttribute('[data-battle-armor]', 'data-battle-armor'), 'broken');
    await assertBattleClean(page, vp, `${labelBase}:p2_run_victory`);

    vpSummary[vp.name] = 'ok (Seed 100001 Barrage N2 rollback+3N clear + Seed 100002 Echo upgrade+N3 rollback+3N clear + 0 scroll + 0 clip + O6)';
    await ctx.close();
  }

  for (const requiredSlot of ['avatarSlot', 'bossBannerSlot', 'routeBadgeSlot', 'cardFrameVariant', 'deviceIconSlot']) {
    assert.ok(seenAssetSlots.has(requiredSlot), `v4.2 missing data-asset-slot: ${requiredSlot}`);
  }

  return {
    routesSplitOk: true,
    seenSlots: Array.from(seenAssetSlots).sort(),
    viewports: vpSummary,
  };
}

async function runBrowserW1DeterminismFlow(browser, baseUrl, seed, watcherState, withReloadAtWorkbench) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  attachNetworkAndErrorWatchers(page, watcherState);

  await page.goto(`${baseUrl}/legacy`, { waitUntil: 'networkidle' });
  await page.fill('#seed-input', seed);
  await page.click('[data-action="start-new-run"]');

  let save = await readLocalSave(page);
  assert.ok(save?.activeRun, 'activeRun should exist after start');
  const bossId = save.activeRun.bossId;
  const bossTagId = save.activeRun.bossTagId;
  const weekEditions = save.activeRun.weekEditions;

  await page.click('[data-action="begin-monday"]');
  save = await readLocalSave(page);
  const seg1Ids = save.activeRun.currentOffer.map((c) => c.id);
  await page.click('[data-action="select-candidate"][data-idx="0"]');
  await page.click('[data-action="preview-seg-swap"][data-slot="0"]');
  await page.click('[data-action="confirm-seg-swap"][data-slot="0"]');

  save = await readLocalSave(page);
  const seg2Ids = save.activeRun.currentOffer.map((c) => c.id);
  await page.click('[data-action="skip-quiz"]');
  await page.click('[data-action="skip-monday-seg"]');

  save = await readLocalSave(page);
  const seg3Ids = save.activeRun.currentOffer.map((c) => c.id);
  await page.click('[data-action="select-candidate"][data-idx="1"]');
  await page.click('[data-action="preview-seg-swap"][data-slot="2"]');
  await page.click('[data-action="confirm-seg-swap"][data-slot="2"]');

  save = await readLocalSave(page);
  const overtimeIds = save.activeRun.overtimeOffer.map((c) => c.id);
  await page.click('[data-action="choose-ontime"]');

  save = await readLocalSave(page);
  const shopDeviceIds = save.activeRun.workbenchDeviceOfferIds.slice();
  await page.click('[data-action="upgrade-slot"][data-idx="0"]');
  await page.click(`[data-action="buy-device"][data-device-id="${shopDeviceIds[0]}"]`);
  await page.click('[data-action="move-slot"][data-idx="0"][data-dir="1"]');

  if (withReloadAtWorkbench) {
    await page.reload({ waitUntil: 'networkidle' });
  }

  await page.click('[data-action="sign-off-goodnight"]');
  await page.click('[data-action="enter-replay-now"]');
  await page.click('[data-action="replay-skip"]');

  save = await readLocalSave(page);
  const res = save.activeRun.lastWeekResult;
  assert.ok(res, 'lastWeekResult must exist after replay');

  const summary = {
    bossId,
    bossTagId,
    weekEditions,
    seg1Ids,
    seg2Ids,
    seg3Ids,
    overtimeIds,
    shopDeviceIds,
    week1: {
      progress: res.progress,
      target: res.target,
      hp: res.hp,
      hpLost: res.hpLost,
      heatGain: res.heatGain,
      cleared: res.cleared,
      clearDay: res.clearDay,
      totalTriggerEvents: res.stats.totalTriggerEvents,
      dayLogs: res.stats.dayLogs.map((d) => ({
        day: d.day,
        dayRelief: d.dayRelief,
        roundTriggerEvents: d.roundTriggerEvents,
        eventsCount: (d.events || []).length,
      })),
    },
  };

  await context.close();
  return summary;
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('web/dist does not exist. Run `npm run build` first.');
  }

  const executablePath = resolveChromiumExecutable();
  const { server, baseUrl } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const watcherState = {
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
    externalRequests: [],
    bitmapRequests: [],
    badHttpResponses: [],
  };

  try {
    // -------------------------------------------------------------------------
    // Check A + Check B + Mobile 390x844 Check D:
    // Full 12-Step Playable Smoke to Ending + Save Round-Trip + Codex/O6
    // -------------------------------------------------------------------------
    const smokeContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      acceptDownloads: true,
    });
    const page = await smokeContext.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);

    const seenSlots = new Set();

    await page.goto(`${baseUrl}/legacy`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(page, 390, 'Mobile Title');
    await recordVisibleAssetSlots(page, seenSlots);

    // Check PWA manifest link & fetch /manifest.webmanifest + /sw.js
    const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
    assert.ok(manifestHref, 'HTML must include <link rel="manifest">');

    const manifestResp = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(manifestResp.status, 200, '/manifest.webmanifest must return 200');
    const manifestJson = await manifestResp.json();
    assert.ok(manifestJson.name && manifestJson.display && manifestJson.start_url, 'Manifest JSON missing fields');

    const swResp = await fetch(`${baseUrl}/sw.js`);
    assert.equal(swResp.status, 200, '/sw.js must return 200');
    const swText = await swResp.text();
    assert.ok(swText.includes('CACHE_NAME') && swText.includes('fetch'), 'sw.js content invalid');

    // Start full 4-week run with Challenge Seed JOI-CH-021
    await page.fill('#seed-input', 'JOI-CH-021');
    await page.click('[data-action="start-new-run"]');

    let saveRoundTripTested = false;
    let overtimeSwapTested = false;
    let quizAnsweredTested = false;
    let skipHeatVerified = false;

    for (let safetyWeek = 1; safetyWeek <= 4; safetyWeek++) {
      const stateBeforeWeek = await readLocalSave(page);
      if (!stateBeforeWeek?.activeRun || stateBeforeWeek.activeRun.phase === 'settlement') {
        break;
      }
      assert.equal(stateBeforeWeek.activeRun.phase, 'week_intro');
      await assertNoHorizontalOverflow(page, 390, `Mobile W${safetyWeek} Intro`);
      await recordVisibleAssetSlots(page, seenSlots);

      await page.click('[data-action="begin-monday"]');

      // 3 Monday segments
      for (let seg = 1; seg <= 3; seg++) {
        await assertNoHorizontalOverflow(page, 390, `Mobile W${safetyWeek} Seg${seg}`);
        await recordVisibleAssetSlots(page, seenSlots);

        if (seg === 2) {
          const answerBtns = page.locator('[data-action="answer-quiz"]');
          if ((await answerBtns.count()) > 0 && !quizAnsweredTested) {
            await answerBtns.first().click();
            quizAnsweredTested = true;
          } else {
            const skipQuizBtn = page.locator('[data-action="skip-quiz"]');
            if ((await skipQuizBtn.count()) > 0) {
              await skipQuizBtn.click();
            }
          }
        }

        if (safetyWeek === 1 && seg === 2) {
          const beforeSkip = await readLocalSave(page);
          await page.click('[data-action="skip-monday-seg"]');
          const afterSkip = await readLocalSave(page);
          assert.equal(
            afterSkip.activeRun.heat - beforeSkip.activeRun.heat,
            3,
            'Skipping Monday segment must grant +3 heat'
          );
          skipHeatVerified = true;
        } else {
          // Pick candidate 0 (preferring overflow card if present in W1) and swap into slot (seg-1)
          const candIdx = 0;
          await page.click(`[data-action="select-candidate"][data-idx="${candIdx}"]`);
          await page.click(`[data-action="preview-seg-swap"][data-slot="${seg - 1}"]`);
          await page.click(`[data-action="confirm-seg-swap"][data-slot="${seg - 1}"]`);
        }
      }

      // Overtime (Plan A)
      await assertNoHorizontalOverflow(page, 390, `Mobile W${safetyWeek} Overtime`);
      if (safetyWeek === 2 && !overtimeSwapTested) {
        const beforeOt = await readLocalSave(page);
        await page.click('[data-action="select-candidate"][data-idx="0"]');
        await page.click('[data-action="preview-seg-swap"][data-slot="3"]');
        await page.click('[data-action="confirm-overtime-swap"][data-slot="3"]');
        const afterOt = await readLocalSave(page);
        assert.ok(afterOt.activeRun.weekTarget > beforeOt.activeRun.weekTarget, 'Overtime swap must increase weekTarget');
        overtimeSwapTested = true;
      } else {
        await page.click('[data-action="choose-ontime"]');
      }

      // Workbench
      await assertNoHorizontalOverflow(page, 390, `Mobile W${safetyWeek} Workbench`);
      await recordVisibleAssetSlots(page, seenSlots);

      if (safetyWeek === 1) {
        // Upgrade slot 0, buy first device, reorder slots
        await page.click('[data-action="upgrade-slot"][data-idx="0"]');
        const wbSave = await readLocalSave(page);
        const firstDev = wbSave.activeRun.workbenchDeviceOfferIds[0];
        await page.click(`[data-action="buy-device"][data-device-id="${firstDev}"]`);
        await page.click('[data-action="move-slot"][data-idx="0"][data-dir="1"]');

        // Save Code + JSON round-trip test
        await page.click('[data-action="open-save-modal"]');
        const exportedCode = await page.inputValue('#save-code-export');
        assert.ok(exportedCode.length > 20, 'Exported save code must be non-empty');
        const originalSaveRaw = await page.evaluate(() => window.localStorage.getItem('joi_radio_zzz_save_v1'));
        assert.ok(originalSaveRaw, 'localStorage save must exist');
        const originalSaveObj = JSON.parse(originalSaveRaw);

        // Clear localStorage, reload, restore via Save Code
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        const afterClear = await readLocalSave(page);
        assert.equal(afterClear, null, 'Save should be null after localStorage.clear()');

        await page.click('[data-action="open-save-modal"]');
        await page.fill('#save-code-import', exportedCode);
        await page.click('[data-action="import-save-code"]');
        await page.click('[data-action="close-modal"]');
        await page.reload({ waitUntil: 'networkidle' });

        const restoredFromCode = await readLocalSave(page);
        assert.deepEqual(restoredFromCode.activeRun, originalSaveObj.activeRun, 'Restored activeRun via Save Code must match');
        assert.deepEqual(restoredFromCode.unlockedQuoteIds, originalSaveObj.unlockedQuoteIds, 'Restored unlockedQuoteIds must match');

        // Clear localStorage, reload, restore via raw JSON import
        await page.evaluate(() => window.localStorage.clear());
        await page.reload({ waitUntil: 'networkidle' });
        await page.click('[data-action="open-save-modal"]');
        await page.fill('#save-code-import', originalSaveRaw);
        await page.click('[data-action="import-save-code"]');
        await page.click('[data-action="close-modal"]');

        const restoredFromJson = await readLocalSave(page);
        assert.deepEqual(restoredFromJson.activeRun, originalSaveObj.activeRun, 'Restored activeRun via JSON must match');
        saveRoundTripTested = true;
      } else {
        // Opportunistic upgrade if enough heat
        const upg0 = page.locator('[data-action="upgrade-slot"][data-idx="0"]:not([disabled])');
        if ((await upg0.count()) > 0) {
          await upg0.click();
        }
      }

      // Sign off Goodnight -> Replay
      await page.click('[data-action="sign-off-goodnight"]');
      await recordVisibleAssetSlots(page, seenSlots);
      // Wait briefly or click enter-replay-now
      const enterNow = page.locator('[data-action="enter-replay-now"]');
      if ((await enterNow.count()) > 0) {
        await enterNow.click();
      }
      await assertNoHorizontalOverflow(page, 390, `Mobile W${safetyWeek} Replay`);
      await page.click('[data-action="replay-speed"][data-speed="2"]');
      await page.click('[data-action="replay-skip"]');

      // Inspect Day 1 causal log
      await page.click('[data-action="replay-day-tab"][data-day="1"]');
      const evCount = await page.locator('.event-item').count();
      assert.ok(evCount > 0, `W${safetyWeek} Day 1 causal log should have events`);

      const toSettlement = page.locator('[data-action="finish-week-to-settlement"]');
      if ((await toSettlement.count()) > 0) {
        await toSettlement.click();
        break;
      } else {
        await page.click('[data-action="advance-next-week"]');
      }
    }

    assert.ok(skipHeatVerified, 'Skip Monday +3 heat check must execute');
    assert.ok(quizAnsweredTested, 'Quiz answer check must execute');
    assert.ok(overtimeSwapTested, 'Overtime swap check must execute');
    assert.ok(saveRoundTripTested, 'Save Code & JSON round-trip check must execute');

    // Ending Settlement checks
    const finalSave = await readLocalSave(page);
    assert.equal(finalSave.activeRun.phase, 'settlement', 'Run must reach settlement phase');
    await assertNoHorizontalOverflow(page, 390, 'Mobile Settlement');
    await recordVisibleAssetSlots(page, seenSlots);

    const battleReport = await page.textContent('.report-pre');
    assert.ok(battleReport && battleReport.includes('JOI-CH-021'), 'Battle report must contain runSeed');
    assert.ok(
      battleReport.includes('*筛选由AI完成，可能存在不准确的情况'),
      'Battle report must contain AI disclaimer'
    );

    // Codex + O6 Error Report checks
    await page.click('[data-action="open-codex"]');
    await assertNoHorizontalOverflow(page, 390, 'Mobile Codex');
    const codexText = await page.textContent('#app');
    assert.ok(
      codexText && codexText.includes('*筛选由AI完成，可能存在不准确的情况'),
      'Codex must prominently show AI screening disclaimer'
    );

    await page.click('[data-action="codex-filter"][data-mode="all"]');
    const reportBtns = page.locator('[data-action="open-error-report"]');
    assert.ok((await reportBtns.count()) > 0, 'Codex must expose O6 error report buttons');
    await reportBtns.first().click();
    const o6JsonText = await page.textContent('.modal-sheet .report-pre');
    const o6Parsed = JSON.parse(o6JsonText || '{}');
    assert.equal(o6Parsed.report_type, 'quote_error_report');
    assert.ok(o6Parsed.quote_id, 'O6 payload must include quote_id');
    assert.equal(typeof o6Parsed.jump_allowed, 'boolean');

    await page.fill('#error-report-note', 'E2E automated check note');
    const [o6Download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-action="download-error-report"]'),
    ]);
    const o6DownloadPath = await o6Download.path();
    const o6Downloaded = JSON.parse(fs.readFileSync(o6DownloadPath, 'utf8'));
    assert.equal(o6Downloaded.report_type, 'quote_error_report');
    assert.equal(o6Downloaded.user_note, 'E2E automated check note');

    // Verify Bilibili jump links & manual location fallback appear for curated quotes
    const jumpLinkCount = await page.locator('a[href^="https://www.bilibili.com/video/"]').count();
    assert.ok(jumpLinkCount > 0, 'Bilibili jump links must appear in Codex all view');
    const manualHintCount = await page.locator('details summary', { hasText: '手动定位信息' }).count();
    assert.ok(manualHintCount > 0, 'Manual Bilibili location fallback must appear in Codex all view');

    await page.click('[data-action="close-modal"]');
    await page.click('[data-action="close-codex"]');
    await smokeContext.close();

    // Verify all 5 asset slots appeared with width > 0 && height > 0
    const requiredSlots = [
      'avatarSlot',
      'bossBannerSlot',
      'deviceIconSlot',
      'cardFrameVariant',
      'routeBadgeSlot',
    ];
    for (const s of requiredSlots) {
      assert.ok(seenSlots.has(s), `Missing rendered data-asset-slot="${s}"`);
    }

    // -------------------------------------------------------------------------
    // Check C: Cross-Reload & Cross-Context Same-Seed Determinism vs Node Engine
    // -------------------------------------------------------------------------
    const detSeed = 'JOI-SLICE-2026';
    const nodeSummary = runNodeReferenceW1(detSeed);
    const ctx1Summary = await runBrowserW1DeterminismFlow(browser, baseUrl, detSeed, watcherState, true);
    const ctx2Summary = await runBrowserW1DeterminismFlow(browser, baseUrl, detSeed, watcherState, false);

    assert.deepEqual(ctx1Summary, nodeSummary, 'Browser Context 1 (+reload) must match Node engine 100%');
    assert.deepEqual(ctx2Summary, nodeSummary, 'Browser Context 2 must match Node engine 100%');

    // Also verify all 3 recommended Challenge Seeds in built web app match Node engine
    const challengeSeeds = ['JOI-CH-021', 'JOI-CH-003', 'JOI-CH-013'];
    const challengeResults = [];
    for (const chSeed of challengeSeeds) {
      const nodeBoss = selectBossAndTag(chSeed, SLICE_BOSS_IDS, false).bossId;
      const starters = STARTER_CARDS.map((c) => makeCardInstance(c.id));
      const nodeSeg1 = drawDraftOptions({
        draftRng: createStreamRng(chSeed, 'draft', 'w1_seg1'),
        week: 1,
        count: 3,
        ownedCards: starters,
        deviceId: null,
        specialEditionId: null,
        isOvertime: false,
      }).map((c) => c.id);

      const chCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const chPage = await chCtx.newPage();
      attachNetworkAndErrorWatchers(chPage, watcherState);
      await chPage.goto(`${baseUrl}/legacy`, { waitUntil: 'networkidle' });
      await chPage.fill('#seed-input', chSeed);
      await chPage.click('[data-action="start-new-run"]');
      await chPage.click('[data-action="begin-monday"]');
      const chSave = await readLocalSave(chPage);
      assert.equal(chSave.activeRun.bossId, nodeBoss, `${chSeed} bossId mismatch`);
      assert.deepEqual(
        chSave.activeRun.currentOffer.map((c) => c.id),
        nodeSeg1,
        `${chSeed} W1 Seg1 offer mismatch`
      );
      challengeResults.push({ seed: chSeed, bossId: nodeBoss, w1Seg1: nodeSeg1 });
      await chCtx.close();
    }

    // -------------------------------------------------------------------------
    // Check D: Desktop 1280x800 Centered Phone Frame
    // -------------------------------------------------------------------------
    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desktopPage = await desktopCtx.newPage();
    attachNetworkAndErrorWatchers(desktopPage, watcherState);
    await desktopPage.goto(`${baseUrl}/legacy`, { waitUntil: 'networkidle' });
    await assertNoHorizontalOverflow(desktopPage, 1280, 'Desktop 1280x800');
    const shellRect = await desktopPage.locator('.phone-shell').boundingBox();
    assert.ok(shellRect, '.phone-shell must exist on desktop');
    assert.ok(shellRect.width <= 460, `.phone-shell width (${shellRect.width}) should be <= 460`);
    const centerOffset = Math.abs(shellRect.x + shellRect.width / 2 - 640);
    assert.ok(centerOffset <= 2, `.phone-shell should be horizontally centered (offset=${centerOffset})`);
    await desktopCtx.close();

    // -------------------------------------------------------------------------
    // Check F: v4.2 6-Slot x 4-Archetype x 3-Night Playable Battle Toy (/ & /toy) + v4.0 (/toy-v40) at 390x844 & 375x667
    // -------------------------------------------------------------------------
    const battleV42Results = await runBattleV42Verification(browser, baseUrl, watcherState);
    const toyV4Results = await runToyV4Verification(browser, baseUrl, watcherState);

    // -------------------------------------------------------------------------
    // Assert Zero Errors / Zero External Requests / Zero Bitmaps
    // -------------------------------------------------------------------------
    assert.equal(watcherState.consoleErrors.length, 0, `Console errors: ${watcherState.consoleErrors.join('; ')}`);
    assert.equal(watcherState.pageErrors.length, 0, `Page errors: ${watcherState.pageErrors.join('; ')}`);
    assert.equal(watcherState.requestFailures.length, 0, `Request failures: ${watcherState.requestFailures.join('; ')}`);
    assert.equal(watcherState.externalRequests.length, 0, `External requests: ${watcherState.externalRequests.join('; ')}`);
    assert.equal(watcherState.bitmapRequests.length, 0, `Bitmap requests: ${watcherState.bitmapRequests.join('; ')}`);
    assert.equal(watcherState.badHttpResponses.length, 0, `Bad HTTP responses: ${watcherState.badHttpResponses.join('; ')}`);

    // -------------------------------------------------------------------------
    // Check E: Hygiene Gate (. and web/dist)
    // -------------------------------------------------------------------------
    const nicknamesFile = parseNicknamesFileArg();
    const extraNickArgs = nicknamesFile
      ? ['--nicknames-file', nicknamesFile]
      : [];
    const hygieneRepoOut = execFileSync(
      process.execPath,
      [path.join(REPO_ROOT, 'scripts', 'check_public_hygiene.mjs'), '--target', REPO_ROOT, ...extraNickArgs],
      { encoding: 'utf8' }
    );
    const hygieneDistOut = execFileSync(
      process.execPath,
      [path.join(REPO_ROOT, 'scripts', 'check_public_hygiene.mjs'), '--target', DIST_DIR, ...extraNickArgs],
      { encoding: 'utf8' }
    );
    const hygieneRepo = JSON.parse(hygieneRepoOut);
    const hygieneDist = JSON.parse(hygieneDistOut);
    assert.equal(hygieneRepo.ok, true, 'Repo hygiene check failed');
    assert.equal(hygieneDist.ok, true, 'Dist hygiene check failed');

    console.log(
      JSON.stringify(
        {
          ok: true,
          executablePath: path.basename(executablePath),
          checks: {
            assetAndZeroErrorGate: {
              ok: true,
              seenSlots: Array.from(seenSlots).sort(),
              consoleErrors: 0,
              pageErrors: 0,
              externalRequests: 0,
              bitmapRequests: 0,
            },
            playableSmoke12Step: {
              ok: true,
              seed: 'JOI-CH-021',
              finalWeek: finalSave.activeRun.week,
              outcome: finalSave.activeRun.outcome,
              hpEnd: finalSave.activeRun.hp,
              saveRoundTrip: true,
              codexAndO6: true,
            },
            determinism: {
              ok: true,
              seed: detSeed,
              bossId: nodeSummary.bossId,
              w1Progress: nodeSummary.week1.progress,
              w1Hp: nodeSummary.week1.hp,
              w1TotalTriggerEvents: nodeSummary.week1.totalTriggerEvents,
              challengeSeedsVerified: challengeResults,
            },
            responsiveAndPwa: {
              mobile390x844: 'ok (scrollWidth <= 390 across all phases)',
              desktop1280x800: {
                phoneShellWidth: shellRect.width,
                centerOffsetPx: Number(centerOffset.toFixed(2)),
              },
              manifestOk: true,
              swOk: true,
            },
            hygiene: {
              repoFilesScanned: hygieneRepo.filesScanned,
              distFilesScanned: hygieneDist.filesScanned,
              nicknamesScanned: Boolean(nicknamesFile),
              nicknameTotal: hygieneDist.nicknames?.total ?? null,
              nicknameChecked: hygieneDist.nicknames?.checked ?? null,
            },
            battleV42: battleV42Results,
            toyV40: toyV4Results,
          },
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
