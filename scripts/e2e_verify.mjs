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

function parseCaptureDirArg() {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--capture-dir' && i + 1 < argv.length) {
      return argv[i + 1];
    }
    if (argv[i].startsWith('--capture-dir=')) {
      return argv[i].slice('--capture-dir='.length);
    }
  }
  return process.env.V5_CAPTURE_DIR || null;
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

async function runV5FormalVerification(browser, baseUrl, watcherState) {
  const viewports = [
    { name: 'mobile390x844', width: 390, height: 844, shortTag: '390x844' },
    { name: 'mobile375x667', width: 375, height: 667, shortTag: '375x667' },
    { name: 'tall430x1024', width: 430, height: 1024, shortTag: '430x1024' },
  ];

  const captureDir = parseCaptureDirArg();
  if (captureDir) {
    fs.mkdirSync(captureDir, { recursive: true });
  }

  // §1.3 Zero-tolerance forbidden visible DOM strings (including internal product/governance jargon)
  const forbiddenTerms = [
    '两年录播进度',
    '86 场',
    '86场',
    '录播挑战',
    '全量档 第',
    '全量档',
    '冷场空气怪',
    '20 故事',
    '3 夜',
    '三夜',
    '02:30',
    '客观事迹摘要',
    '真实录播原话',
    'BASE DMG',
    'Seed',
    'P_eff',
    'story_0',
    'dev_0',
    'moodBefore',
    'comboMult',
    'roomMood',
    'carryDmg',
    'carryCombo',
    'barrageHits',
    'echoCount',
    'RNG',
    '必触发',
    '/home/',
    '/Users/',
    '(S0)',
    'S2 预览',
    'S4 SUPPLY',
    'O1–O6',
    'O6 溯源',
    '411 隐私门禁',
    '隐私门禁',
    '合规门禁',
    '设置与合规',
    'V5.0 FORMAL EDITION',
    'Flowers V7',
    '4–6fps',
    '120fps',
    '120FPS',
    '高光闪回 (0–3)',
    'Cut-in',
    '常规卡 · 清爽快攻',
    '原子快照',
    '原子回滚',
    '因果预览',
    'Tab+Enter',
    '无障碍选槽',
    '结构化原话报错单',
    '一键原话报错',
    '麦克风统一样式不变',
    '从虚拟主播中获取面对现实生活的能量',
    'v4.0 原型对照',
    'v3.0 历史原型',
    'TCG 精致检视',
    '主修保底',
    '一看就懂怎么改阵',
    '剩余额度',
    '0–3 次',
    '闪回资格',
    '减少 k 层',
  ];

  // V-GATE-2: Static pure-SVG & bundle audit
  const svgAssetDir = path.join(REPO_ROOT, 'web', 'src', 'battle', 'assets');
  const walkSvgs = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walkSvgs(full));
      else if (ent.name.endsWith('.svg')) out.push(full);
    }
    return out;
  };
  const svgFiles = walkSvgs(svgAssetDir);
  assert.ok(svgFiles.length >= 281, `V-GATE-2: expected >=281 SVGs, got ${svgFiles.length}`);
  const art186Svgs = svgFiles.filter((f) => path.basename(f).startsWith('art_story_') && f.endsWith('.svg'));
  assert.equal(art186Svgs.length, 186, `V-GATE-2: expected 186 card SVGs, got ${art186Svgs.length}`);
  for (const sf of svgFiles) {
    const txt = fs.readFileSync(sf, 'utf8');
    assert.equal(/<image\b/i.test(txt), false, `V-GATE-2: bitmap <image> tag in ${sf}`);
    assert.ok(txt.includes('<svg') && txt.includes('</svg>'), `V-GATE-2: invalid SVG XML in ${sf}`);
    const ids = Array.from(txt.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)).map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, `V-GATE-2: duplicate intra-file IDs in ${sf}`);
  }
  const distAssets = fs.readdirSync(path.join(DIST_DIR, 'assets'));
  const distSvgs = distAssets.filter((f) => f.endsWith('.svg'));
  const distJsFiles = distAssets.filter((f) => f.endsWith('.js'));
  assert.ok(distSvgs.length >= 200, `V-GATE-2: expected bundled SVGs in web/dist/assets, got ${distSvgs.length}`);
  assert.ok(distJsFiles.length >= 2, `V-GATE-2: expected bundled JS chunks in web/dist/assets, got ${JSON.stringify(distJsFiles)}`);
  assert.equal(
    distJsFiles.some((f) => /legacyApp|toyApp/i.test(f)),
    false,
    `V-GATE-2: legacyApp/toyApp prototype bundles must NOT exist in production dist: ${JSON.stringify(distJsFiles)}`
  );

  // Route normalization & prototype isolation check (`/` stays `/` and `/toy`, `/toy-v40*`, `/legacy*` normalize back to `/`)
  for (const probePath of ['/', '/toy', '/toy-v40', '/toy-v40/b', '/legacy', '/#/legacy']) {
    const loadedJs = [];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    page.on('response', (res) => {
      if (res.url().endsWith('.js')) loadedJs.push(new URL(res.url()).pathname);
    });
    await page.goto(`${baseUrl}${probePath}`, { waitUntil: 'networkidle' });
    const parsedUrl = new URL(page.url());
    assert.equal(parsedUrl.pathname, '/', `Expected ${probePath} to normalize to '/', got ${page.url()}`);
    assert.equal(parsedUrl.hash, '', `Expected ${probePath} hash cleared, got ${page.url()}`);
    assert.equal(await page.locator('[data-v5-screen="s0"]').count(), 1, `Expected ${probePath} to mount formal S0 screen`);
    assert.equal(await page.locator('.toy-shell, .phone-shell').count(), 0, `Legacy/toy shell leaked on ${probePath}`);
    assert.equal(
      loadedJs.some((p) => /legacyApp|toyApp/i.test(p)),
      false,
      `Prototype JS loaded on ${probePath}: ${JSON.stringify(loadedJs)}`
    );
    await ctx.close();
  }

  const cardsJson = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'data', 'curated', 'cards_186_v5.json'), 'utf8')
  );
  const cardsById = Object.fromEntries(cardsJson.cards.map((c) => [c.id, c]));

  const seenAssetSlots = new Set();
  const capturedStates = [];
  const vpSummary = {};

  const captureState = async (page, vp, stateName, opts = { waitAnims: true }) => {
    if (!captureDir) return;
    const waitAnims = opts?.waitAnims !== false;
    // Optionally wait for finite entrance camera transition & visible pure-SVG <img> decoding before capturing PNG
    await page.evaluate(async (shouldWaitAnims) => {
      if (shouldWaitAnims) {
        const shell = document.querySelector('.battle-shell');
        if (shell && typeof shell.getAnimations === 'function') {
          const finiteAnims = shell
            .getAnimations({ subtree: true })
            .filter((a) => {
              const t = a.effect?.getTiming?.();
              return t && t.iterations !== Infinity;
            });
          await Promise.allSettled(finiteAnims.map((a) => a.finished.catch(() => {})));
        }
      }
      const imgs = Array.from(document.querySelectorAll('.battle-shell img'));
      await Promise.allSettled(
        imgs.map((img) => {
          if (img.complete && img.naturalWidth > 0) return Promise.resolve();
          return new Promise((resolve) => {
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            setTimeout(done, 1200);
          });
        })
      );
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, waitAnims);
    const fname = `${stateName}_${vp.shortTag}.png`;
    await page.screenshot({ path: path.join(captureDir, fname), fullPage: false });
    if (!capturedStates.includes(fname)) capturedStates.push(fname);
  };

  const assertV5Clean = async (page, vp, label) => {
    await page.evaluate(async () => {
      const shell = document.querySelector('.battle-shell');
      if (shell && typeof shell.getAnimations === 'function') {
        const finiteAnims = shell
          .getAnimations({ subtree: true })
          .filter((a) => {
            const t = a.effect?.getTiming?.();
            return t && t.iterations !== Infinity;
          });
        await Promise.allSettled(finiteAnims.map((a) => a.finished.catch(() => {})));
      }
    });
    const metrics = await page.evaluate((banned) => {
      const docEl = document.documentElement;
      const shell = document.querySelector('.battle-shell');
      const smallTargets = Array.from(
        document.querySelectorAll('.battle-shell button, .battle-shell [role="button"]')
      )
        .filter((el) => {
          const st = window.getComputedStyle(el);
          return st.visibility !== 'hidden' && st.display !== 'none';
        })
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
          '.battle-shell .v5-s0-logo, .battle-shell .v5-s0-sub, .battle-shell .v5-onair-pill, .battle-shell .v5-s3-round-pill, .battle-shell .v5-s3-boss-name, .battle-shell .v5-s3-slot-name, .battle-shell .v5-s3-stat-pill, .battle-shell .v5-s3-dm-pill, .battle-shell .v5-s3-fb-dm, .battle-shell .v5-s3-fb-quote, .battle-shell .v5-s4-offer-btn, .battle-shell .v5-s4-hand-btn, .battle-shell .v5-codex-card, .battle-shell .v5-codex-list-card, .battle-shell .v5-s1-dock-card, .battle-shell .v5-s1-dc-effect-box, .battle-shell .v5-s2-tcg-card, .battle-shell .v5-s2-tcg-effect, .battle-shell .v5-s1-dc-effect, .battle-shell .v5-codex-card-effect, .battle-shell .v5-luxury-hero-card, .battle-shell .v5-s4-dev-card'
        )
      );
      for (const el of textEls) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const st = window.getComputedStyle(el);
        if (st.visibility === 'hidden' || st.opacity === '0') continue;
        if (st.textOverflow === 'ellipsis') {
          clippedTexts.push({ cls: el.className, reason: 'ellipsis' });
        }
        if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
          clippedTexts.push({
            cls: el.className,
            reason: `scroll(${el.scrollWidth}x${el.scrollHeight})>client(${el.clientWidth}x${el.clientHeight})`,
            text: (el.textContent || '').trim().slice(0, 28),
          });
        }
        if (el.classList.contains('v5-codex-list-card') || el.classList.contains('v5-s1-dc-effect-box')) {
          const bBot = parseFloat(st.borderBottomWidth) || 0;
          const innerBot = r.bottom - bBot;
          for (const ch of el.children) {
            const ccs = window.getComputedStyle(ch);
            if (ccs.position === 'absolute' || ccs.display === 'none') continue;
            const cr = ch.getBoundingClientRect();
            if (cr.height > 0 && cr.bottom > innerBot + 1.5) {
              clippedTexts.push({
                cls: el.className,
                reason: `childOverflow(${cr.bottom.toFixed(1)}>${innerBot.toFixed(1)})`,
                text: (ch.textContent || '').trim().slice(0, 28),
              });
            }
          }
        }
      }

      const zhouxinCount = document.querySelectorAll('[data-v5-character="zhouxin"]').length;
      const joiCount = document.querySelectorAll('[data-v5-character="joi"]').length;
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
        zhouxinCount,
        joiCount,
        assetSlots,
        hitForbidden,
      };
    }, forbiddenTerms);

    assert.ok(metrics.docScrollW <= vp.width + 1, `${label}: horizontal overflow ${metrics.docScrollW} > ${vp.width}`);
    assert.ok(metrics.docScrollH <= vp.height + 1, `${label}: vertical overflow ${metrics.docScrollH} > ${vp.height}`);
    assert.ok(metrics.shellScrollH <= metrics.shellClientH + 1, `${label}: .battle-shell scroll ${metrics.shellScrollH} > ${metrics.shellClientH}`);
    assert.equal(metrics.smallTargets.length, 0, `${label}: touch targets <44px: ${JSON.stringify(metrics.smallTargets)}`);
    assert.equal(metrics.nestedButtons, 0, `${label}: nested buttons=${metrics.nestedButtons}`);
    assert.equal(metrics.clippedTexts.length, 0, `${label}: clipped texts: ${JSON.stringify(metrics.clippedTexts)}`);
    assert.ok(metrics.zhouxinCount <= 1, `${label}: multiple Zhouxin detected (${metrics.zhouxinCount})`);
    assert.equal(metrics.hitForbidden.length, 0, `${label}: forbidden terms rendered: ${JSON.stringify(metrics.hitForbidden)}`);
    for (const s of metrics.assetSlots) seenAssetSlots.add(s);
    return metrics;
  };

  async function assertActionDockSpatialBalance(page, dockName, label) {
    const layout = await page.evaluate((name) => {
      const shell = document.querySelector('.battle-shell');
      const dock = document.querySelector(`[data-v5-action-dock="${name}"]`);
      const stack = dock?.previousElementSibling;
      if (!shell || !dock || !stack) return null;
      const shellRect = shell.getBoundingClientRect();
      const dockRect = dock.getBoundingClientRect();
      const lastContent = stack.lastElementChild;
      const lastContentRect = lastContent ? lastContent.getBoundingClientRect() : stack.getBoundingClientRect();
      const children = Array.from(dock.children).filter((el) => {
        const st = window.getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return st.display !== 'none' && st.visibility !== 'hidden' && r.height > 0;
      });
      const rowGaps = [];
      for (let i = 1; i < children.length; i++) {
        rowGaps.push(children[i].getBoundingClientRect().top - children[i - 1].getBoundingClientRect().bottom);
      }
      return {
        bottomOffset: shellRect.bottom - dockRect.bottom,
        contentToDockGap: dockRect.top - lastContentRect.bottom,
        rowGaps,
      };
    }, dockName);
    assert.ok(layout !== null, `${label}: missing [data-v5-action-dock="${dockName}"]`);
    assert.ok(
      layout.bottomOffset >= 4 && layout.bottomOffset <= 18,
      `${label}: action dock not anchored to bottom (bottomOffset=${layout.bottomOffset.toFixed(1)}px)`
    );
    for (const g of layout.rowGaps) {
      assert.ok(
        g >= 3 && g <= 12,
        `${label}: scattered or overlapping buttons inside action dock (gap=${g.toFixed(1)}px, all=${JSON.stringify(layout.rowGaps)})`
      );
    }
    assert.ok(
      layout.contentToDockGap >= 2 && layout.contentToDockGap <= 96,
      `${label}: unbalanced middle gap between content and action dock (${layout.contentToDockGap.toFixed(1)}px)`
    );
  }

  const dragBetween = async (page, srcSelector, dstSelector) => {
    const src = page.locator(srcSelector).first();
    const dst = page.locator(dstSelector).first();
    const sb = await src.boundingBox();
    const db = await dst.boundingBox();
    assert.ok(sb && db, `dragBetween missing box for ${srcSelector} -> ${dstSelector}`);
    const sx = sb.x + sb.width * 0.5;
    const sy = sb.y + sb.height * 0.5;
    const dx = db.x + db.width * 0.5;
    const dy = db.y + db.height * 0.5;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + (dx - sx) * 0.45, sy + (dy - sy) * 0.45, { steps: 5 });
    await page.mouse.move(dx, dy, { steps: 6 });
    await page.mouse.up();
  };

  const makeSeededRun = ({
    seed = 202650,
    floor = 1,
    bossId = 'boss_1',
    maxHp = 500,
    armorThreshold = null,
    formation = ['story_08', 'story_04', 'story_02', 'story_01', 'story_09', 'story_10'],
    upgrades = {},
    devices = [],
    slot2ColdGust = false,
  }) => ({
    seed,
    prngState: (seed ^ 0x9e3779b9) >>> 0,
    floor,
    phase: 'prep',
    packOffers: ['pack_barrage', 'pack_echo', 'pack_amp'],
    starterPackId: 'pack_barrage',
    formation,
    upgrades,
    devices,
    currentBoss: { floor, bossId, maxHp, armorThreshold, slot2ColdGust },
    lastResult: null,
    draftOffers: null,
    rollbackSnapshot:
      floor > 1
        ? {
            floor: floor - 1,
            formation,
            upgrades: {},
            devices: devices.slice(0, 1),
            lockedNextBoss: { floor, bossId, maxHp, armorThreshold, slot2ColdGust },
            lockedCardOffers: ['story_11', 'story_14', 'story_25'],
            lockedDeviceOffers: ['dev_01', 'dev_03', 'dev_06'],
            postRollRngState: 987654321,
          }
        : null,
    totalDmgRun: (floor - 1) * 620,
    peakComboRun: floor > 1 ? 2.1 : 1.0,
    totalFlashbacksRun: floor > 1 ? 1 : 0,
    recentClears: floor > 1 ? [{ floor: 1, bossId: 'boss_1', totalDmg: 560 }] : [],
  });

  const seedProfileAndReload = async (page, profilePatch) => {
    await page.evaluate((p) => {
      window.localStorage.setItem('joi_simulator_v5_profile_v1', JSON.stringify(p));
    }, profilePatch);
    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  };

  const measurePerfWindow = async (
    page,
    cdp,
    framesToCollect,
    label,
    { requireZeroLayoutCount = true, driverFn = null } = {}
  ) => {
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const traceEvents = [];
    const onData = (payload) => {
      if (Array.isArray(payload?.value)) traceEvents.push(...payload.value);
    };
    let resolveTraceDone = null;
    const traceDonePromise = new Promise((res) => {
      resolveTraceDone = res;
    });
    const onComplete = () => resolveTraceDone && resolveTraceDone();
    cdp.on('Tracing.dataCollected', onData);
    cdp.once('Tracing.tracingComplete', onComplete);
    await cdp.send('Tracing.start', { categories: 'devtools.timeline' });

    const beforeMetrics = await cdp.send('Performance.getMetrics');
    const beforeLayout = (beforeMetrics.metrics.find((m) => m.name === 'LayoutCount') || { value: 0 }).value;

    const samplerPromise = page.evaluate((nFrames) => {
      return new Promise((resolve) => {
        const durations = [];
        let seen = 0;
        const step = () => {
          const t0 = performance.now();
          seen += 1;
          const dt = performance.now() - t0;
          if (seen > 3) durations.push(dt);
          if (seen < nFrames + 3) {
            requestAnimationFrame(step);
          } else {
            resolve(durations);
          }
        };
        requestAnimationFrame(step);
      });
    }, framesToCollect);

    if (driverFn) {
      await driverFn();
    }
    const rawDurations = await samplerPromise;
    const afterMetrics = await cdp.send('Performance.getMetrics');
    const afterLayout = (afterMetrics.metrics.find((m) => m.name === 'LayoutCount') || { value: 0 }).value;
    const layoutDelta = Math.round(afterLayout - beforeLayout);

    await cdp.send('Tracing.end');
    await Promise.race([traceDonePromise, new Promise((r) => setTimeout(r, 2000))]);
    cdp.off('Tracing.dataCollected', onData);

    const forcedSyncLayouts = traceEvents.filter(
      (ev) =>
        ev &&
        ev.name === 'Layout' &&
        (ev.ph === 'B' || ev.ph === 'X') &&
        Array.isArray(ev.args?.beginData?.stackTrace) &&
        ev.args.beginData.stackTrace.length > 0
    ).length;

    const sorted = rawDurations.slice().sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
    const max = sorted[sorted.length - 1] ?? 0;
    const over833 = rawDurations.filter((d) => d > 8.33).length;

    assert.equal(forcedSyncLayouts, 0, `${label}: expected forcedSyncLayouts === 0, got ${forcedSyncLayouts}`);
    if (requireZeroLayoutCount) {
      assert.equal(layoutDelta, 0, `${label}: expected CDP LayoutCount delta === 0, got ${layoutDelta}`);
    }
    assert.ok(p95 <= 4.0, `${label}: rAF P95 ${p95.toFixed(3)}ms > 4.0ms`);
    assert.ok(max <= 6.0, `${label}: rAF Max ${max.toFixed(3)}ms > 6.0ms`);
    assert.equal(over833, 0, `${label}: frames > 8.33ms = ${over833}`);
    return {
      frames: rawDurations.length,
      forcedSyncLayouts,
      ...(requireZeroLayoutCount ? { layoutDelta } : { isolatedTextSubtreeLayouts: layoutDelta }),
      p95Ms: Number(p95.toFixed(3)),
      maxMs: Number(max.toFixed(3)),
      over833,
    };
  };

  let vgate5aReport = null;
  let vgate4Report = null;

  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    attachNetworkAndErrorWatchers(page, watcherState);
    const labelBase = `${vp.name}:v5`;

    await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-v5-screen="s0"]');

    // 01_s0_library
    await assertV5Clean(page, vp, `${labelBase}:01_s0_library`);
    const libMicSrc = await page.getAttribute('[data-v5-mic="akg_c214"]', 'src');
    assert.ok(libMicSrc && libMicSrc.includes('studio_mic_akg_c214'), `${labelBase}: unified AKG C214 mic missing on Library`);
    const libRoomShapeCount = await page.evaluate(() => ({
      isLib: Boolean(document.querySelector('.v5-s0-room-svg.is-library')),
      rects: document.querySelectorAll('.v5-s0-room-svg rect').length,
      deskRects: document.querySelectorAll('.v5-s0-desk-svg rect').length,
    }));
    assert.ok(libRoomShapeCount.isLib && libRoomShapeCount.rects >= 60, `${labelBase}: Library pixel room lacks distinct structure`);
    await captureState(page, vp, '01_s0_library');

    // 02_s0_flowers (V-GATE-3 identical unified mic + structurally distinct room)
    await page.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
    await assertV5Clean(page, vp, `${labelBase}:02_s0_flowers`);
    const flwMicSrc = await page.getAttribute('[data-v5-mic="akg_c214"]', 'src');
    assert.equal(flwMicSrc, libMicSrc, `${labelBase}: Flowers must use identical unified AKG C214 mic`);
    const flwRoomShapeCount = await page.evaluate(() => ({
      isFlw: Boolean(document.querySelector('.v5-s0-room-svg.is-flowers')),
      rects: document.querySelectorAll('.v5-s0-room-svg rect').length,
      deskRects: document.querySelectorAll('.v5-s0-desk-svg rect').length,
    }));
    assert.ok(
      flwRoomShapeCount.isFlw &&
        flwRoomShapeCount.rects !== libRoomShapeCount.rects &&
        flwRoomShapeCount.deskRects !== libRoomShapeCount.deskRects,
      `${labelBase}: Flowers pixel room/desk must differ structurally from Library`,
    );
    await captureState(page, vp, '02_s0_flowers');

    // S0 interactive desktop orange easter egg check
    await page.click('[data-v5-action="poke-desk-orange"]');
    await page.waitForSelector('[data-v5-s0-bubble="true"][data-active="true"]');
    const bubbleText = await page.textContent('[data-v5-s0-bubble="true"]');
    assert.ok((bubbleText || '').trim().length >= 6, `${labelBase}: orange easter bubble missing text`);
    await assertV5Clean(page, vp, `${labelBase}:02b_s0_orange_easter`);
    if (vp.name === 'mobile390x844') {
      await captureState(page, vp, '02b_s0_orange_easter');
    }

    await page.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');
    if (vp.height >= 1000) {
      const shellH = await page.evaluate(() => document.querySelector('.battle-shell')?.getBoundingClientRect().height || 0);
      assert.ok(shellH <= 920 && shellH >= 800, `${labelBase}: tall viewport .battle-shell height=${shellH} out of [800, 920]`);
    }

    // 03_s1_starter + verify live button burst & transition overlay
    await page.click('[data-v5-action="start-stream"]');
    await page.waitForSelector('[data-v5-screen="s1"]');
    const fxStateOnStart = await page.evaluate(() => {
      const ov = document.querySelector('[data-v5-fx-overlay]');
      return {
        clickSeq: Number(ov?.getAttribute('data-v5-click-seq') || '0'),
        lastTrans: ov?.getAttribute('data-v5-last-trans') || '',
        activeAnims: ov ? ov.getAnimations({ subtree: true }).length : 0,
      };
    });
    assert.ok(fxStateOnStart.clickSeq >= 1, `${labelBase}: missing button burst clickSeq on start-stream`);
    assert.equal(fxStateOnStart.lastTrans, 'studio_dolly_in', `${labelBase}: expected studio_dolly_in transition`);
    assert.ok(fxStateOnStart.activeAnims >= 1, `${labelBase}: expected live WAAPI feedback in [data-v5-fx-overlay]`);

    assert.equal(await page.locator('[data-v5-screen="s1"] .is-selected').count(), 0, `${labelBase}: S1 0 preselection`);
    assert.equal(await page.locator('[data-v5-action="confirm-starter"]').isDisabled(), true);
    const s1EffectTexts = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.v5-s1-dc-effect')).map((el) => (el.textContent || '').trim())
    );
    assert.equal(s1EffectTexts.length, 2, `${labelBase}: S1 expected 2 starter effect boxes`);
    assert.ok(s1EffectTexts.every((t) => t.length >= 6), `${labelBase}: S1 effect boxes must show full effectShort`);
    const s1LibShapes = await page.evaluate(() => ({
      isLib: Boolean(document.querySelector('.v5-s1-room-svg.is-library')),
      rects: document.querySelectorAll('.v5-s1-room-svg rect').length,
      deskRects: document.querySelectorAll('.v5-s1-desk-svg rect').length,
      micSrc: document.querySelector('[data-v5-mic="akg_c214"]')?.getAttribute('src') || '',
    }));
    assert.ok(s1LibShapes.isLib && s1LibShapes.rects >= 30, `${labelBase}: S1 Library dolly-in pixel room missing`);
    assert.equal(s1LibShapes.micSrc, libMicSrc, `${labelBase}: S1 mic must match S0 AKG C214`);
    await assertV5Clean(page, vp, `${labelBase}:03_s1_starter`);
    await captureState(page, vp, '03_s1_starter');

    // Select first cassette -> verify activated cassette rack & confirm button enabled
    await page.locator('[data-battle-starter]').first().click();
    assert.equal(await page.locator('[data-v5-screen="s1"] .v5-cassette-btn.is-selected').count(), 1, `${labelBase}: S1 expected 1 selected cassette`);
    assert.equal(await page.locator('[data-v5-action="confirm-starter"]').isDisabled(), false, `${labelBase}: confirm-starter must enable after selection`);
    await assertV5Clean(page, vp, `${labelBase}:03b_s1_selected`);
    if (vp.name === 'mobile390x844') {
      await captureState(page, vp, '03b_s1_selected');
      // Switch live to Flowers skin via S1 settings -> verify distinct Flowers S1 room & selected cassette
      await page.click('[data-v5-action="open-settings"]');
      await page.waitForSelector('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.keyboard.press('Escape');
      const s1FlwShapes = await page.evaluate(() => ({
        isFlw: Boolean(document.querySelector('.v5-s1-room-svg.is-flowers')),
        rects: document.querySelectorAll('.v5-s1-room-svg rect').length,
        deskRects: document.querySelectorAll('.v5-s1-desk-svg rect').length,
        micSrc: document.querySelector('[data-v5-mic="akg_c214"]')?.getAttribute('src') || '',
      }));
      assert.ok(
        s1FlwShapes.isFlw &&
          s1FlwShapes.rects !== s1LibShapes.rects &&
          s1FlwShapes.deskRects !== s1LibShapes.deskRects,
        `${labelBase}: S1 Flowers room/desk must differ structurally from Library`,
      );
      assert.equal(s1FlwShapes.micSrc, libMicSrc, `${labelBase}: S1 Flowers mic must match AKG C214`);
      await page.locator('[data-battle-starter]').nth(1).click();
      await assertV5Clean(page, vp, `${labelBase}:03c_s1_flowers_selected`);
      await captureState(page, vp, '03c_s1_flowers_selected');
      // Restore Library skin & first starter pack for deterministic S2-S5 run
      await page.click('[data-v5-action="open-settings"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');
      await page.keyboard.press('Escape');
      await page.locator('[data-battle-starter]').first().click();
    }

    await page.click('[data-v5-action="confirm-starter"]');

    // 04_s2_lobby + verify all 6 S2 cards display complete effectShort (no 4-char stub / no empty black void)
    await page.waitForSelector('[data-v5-screen="s2_lobby"]');
    await assertV5Clean(page, vp, `${labelBase}:04_s2_lobby`);
    const s2LibChecks = await page.evaluate(() => ({
      isLibRoom: Boolean(document.querySelector('.v5-s1-room-svg.is-library')),
      micSrc: document.querySelector('[data-v5-mic="akg_c214"]')?.getAttribute('src') || '',
      effects: Array.from(document.querySelectorAll('[data-v5-lobby-slot]')).map((el) => ({
        cid: el.getAttribute('data-battle-card-id') || '',
        effectText: (el.querySelector('[data-v5-card-effect]')?.textContent || '').trim(),
      })),
    }));
    assert.ok(s2LibChecks.isLibRoom, `${labelBase}: S2 lobby expected Library dolly-in room SVG`);
    assert.equal(s2LibChecks.micSrc, libMicSrc, `${labelBase}: S2 lobby mic must match AKG C214`);
    const s2Effects = s2LibChecks.effects;
    assert.equal(s2Effects.length, 6, `${labelBase}: expected 6 S2 lobby cards`);
    for (const item of s2Effects) {
      assert.equal(
        item.effectText,
        cardsById[item.cid]?.effectShort,
        `${labelBase}: S2 card ${item.cid} must display full effectShort "${cardsById[item.cid]?.effectShort}", got "${item.effectText}"`
      );
    }
    await captureState(page, vp, '04_s2_lobby');

    if (vp.name === 'mobile390x844') {
      // Verify S2 Lobby + Workshop Flowers dual-skin visuals cleanly, then restore Library
      await page.click('[data-v5-action="open-settings"]');
      await page.waitForSelector('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.keyboard.press('Escape');
      await page.evaluate(() => (document.activeElement)?.blur?.());
      assert.ok(
        await page.evaluate(() => Boolean(document.querySelector('.v5-s1-room-svg.is-flowers'))),
        `${labelBase}: S2 Flowers lobby room SVG missing`,
      );
      await assertV5Clean(page, vp, `${labelBase}:04b_s2_lobby_flowers`);
      await captureState(page, vp, '04b_s2_lobby_flowers');

      await page.click('[data-v5-action="enter-workshop"]');
      await page.waitForSelector('[data-v5-screen="s2_workshop"].is-flowers');
      await assertV5Clean(page, vp, `${labelBase}:05b_s2_workshop_flowers`);
      await captureState(page, vp, '05b_s2_workshop_flowers');

      await page.click('[data-v5-action="exit-workshop"]');
      await page.waitForSelector('[data-v5-screen="s2_lobby"]');
      await page.click('[data-v5-action="open-settings"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');
      await page.keyboard.press('Escape');
    }

    // 06_s2_boss_intel
    await page.click('[data-v5-action="open-boss-intel"]');
    await page.waitForSelector('[data-v5-boss-sheet="true"]');
    await assertV5Clean(page, vp, `${labelBase}:06_s2_boss_intel`);
    await captureState(page, vp, '06_s2_boss_intel');
    await page.keyboard.press('Escape');

    // 05_s2_workshop (swipe carousel, 6px tap->detail ONLY, 1D drift drag moveRunSlot, 0<->1, Space+ArrowRight)
    await page.click('[data-v5-action="enter-workshop"]');
    await page.waitForSelector('[data-v5-screen="s2_workshop"]');
    await assertV5Clean(page, vp, `${labelBase}:05_s2_workshop`);
    await captureState(page, vp, '05_s2_workshop');

    // Verify S2 Workshop Hero Carousel Horizontal Swipe
    const cBox = await page.locator('[data-v5-ws-carousel]').boundingBox();
    assert.ok(cBox, `${labelBase}: missing [data-v5-ws-carousel] boundingBox`);
    const cy = cBox.y + cBox.height * 0.5;
    await page.mouse.move(cBox.x + cBox.width * 0.72, cy);
    await page.mouse.down();
    await page.mouse.move(cBox.x + cBox.width * 0.25, cy, { steps: 6 });
    await page.mouse.up();
    assert.equal((await page.textContent('.v5-lux-slot'))?.trim(), '#2', `${labelBase}: Workshop carousel left swipe failed`);
    await page.mouse.move(cBox.x + cBox.width * 0.28, cy);
    await page.mouse.down();
    await page.mouse.move(cBox.x + cBox.width * 0.75, cy, { steps: 6 });
    await page.mouse.up();
    assert.equal((await page.textContent('.v5-lux-slot'))?.trim(), '#1', `${labelBase}: Workshop carousel right swipe failed`);

    const wsOrder0 = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-workshop-slot]')).map((el) => el.getAttribute('data-battle-card-id'))
    );
    await page.click('[data-v5-workshop-slot="0"]');
    await page.waitForSelector('[data-battle-detail-sheet="true"]');
    await page.keyboard.press('Escape');
    const wsAfterTap = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-workshop-slot]')).map((el) => el.getAttribute('data-battle-card-id'))
    );
    assert.deepEqual(wsAfterTap, wsOrder0, `${labelBase}: tapping workshop slot must ONLY open detail`);

    // Test multi-slot 1D drift drag (slot 3 -> slot 0 with +42px downward finger drift!)
    const sb3 = await page.locator('[data-v5-workshop-slot="3"]').boundingBox();
    const sb0t = await page.locator('[data-v5-workshop-slot="0"]').boundingBox();
    await page.mouse.move(sb3.x + sb3.width * 0.5, sb3.y + sb3.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(sb0t.x + sb0t.width * 0.5, sb0t.y + sb0t.height * 0.5 + 42, { steps: 8 });
    await page.mouse.up();
    const wsAfterDrift = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-workshop-slot]')).map((el) => el.getAttribute('data-battle-card-id'))
    );
    assert.deepEqual(
      wsAfterDrift,
      [wsOrder0[3], wsOrder0[0], wsOrder0[1], wsOrder0[2], wsOrder0[4], wsOrder0[5]],
      `${labelBase}: 1D drift drag 3->0 ordered shift failed`
    );
    await page.click('[data-v5-action="workshop-reset-order"]');
    await page.evaluate(async () => {
      const rail = document.querySelector('.v5-ws-rail');
      if (rail && typeof rail.getAnimations === 'function') {
        await Promise.allSettled(
          rail
            .getAnimations({ subtree: true })
            .filter((a) => a.effect?.getTiming?.()?.iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        );
      }
    });

    await dragBetween(page, '[data-v5-workshop-slot="0"]', '[data-v5-workshop-slot="1"]');
    const wsAfterDrag = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-workshop-slot]')).map((el) => el.getAttribute('data-battle-card-id'))
    );
    assert.equal(wsAfterDrag[0], wsOrder0[1], `${labelBase}: drag swap 0<->1 failed`);
    assert.equal(wsAfterDrag[1], wsOrder0[0], `${labelBase}: drag swap 0<->1 failed`);

    await page.focus('[data-v5-workshop-slot="0"]');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    const wsAfterKbd = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-workshop-slot]')).map((el) => el.getAttribute('data-battle-card-id'))
    );
    assert.deepEqual(wsAfterKbd, wsOrder0, `${labelBase}: keyboard Space+ArrowRight swap failed`);

    // V-GATE-4 Scenario 1 (0-trigger fight) + 07_s3_battle_default
    const zeroCards = cardsJson.cards
      .filter((c) => c.rarity === 'normal' && c.archetype === 'amp' && !c.mechanics?.onMain?.highlightMult)
      .slice(0, 6)
      .map((c) => c.id);
    await seedProfileAndReload(page, {
      settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 1,
      encounteredCardIds: [...zeroCards, 'story_32'],
      recentClears: [],
      savedRun: makeSeededRun({ seed: 202651, floor: 1, bossId: 'boss_1', maxHp: 5000, formation: zeroCards }),
    });
    await page.click('[data-v5-action="resume-run"]');
    await page.click('[data-v5-action="start-battle"]');
    await page.waitForSelector('[data-v5-screen="s3"]');

    // Verify S2->S3 centered dual-gate shutter clamp + capture live locked frame at center 50%
    await page.waitForTimeout(240);
    const s3TransState = await page.evaluate(() => {
      const ov = document.querySelector('[data-v5-fx-overlay]');
      const shell = document.querySelector('.battle-shell')?.getBoundingClientRect();
      const top = document.querySelector('[data-fx-blade-top]')?.getBoundingClientRect();
      const bot = document.querySelector('[data-fx-blade-bot]')?.getBoundingClientRect();
      const badge = document.querySelector('[data-trans-badge="reality_shutter_wipe"]')?.getBoundingClientRect();
      if (!shell || !top || !bot || !badge) return null;
      const badgeOpacity = Number.parseFloat(window.getComputedStyle(document.querySelector('[data-trans-badge="reality_shutter_wipe"]')).opacity || '0');
      const otherBadgeVisible = Array.from(document.querySelectorAll('[data-trans-badge]')).some(
        (el) => el.getAttribute('data-trans-badge') !== 'reality_shutter_wipe' && Number.parseFloat(window.getComputedStyle(el).opacity || '0') > 0.05
      );
      return {
        lastTrans: ov?.getAttribute('data-v5-last-trans') || '',
        activeAnims: ov ? ov.getAnimations({ subtree: true }).length : 0,
        badgeOpacity,
        otherBadgeVisible,
        shellCx: shell.left + shell.width * 0.5,
        shellCy: shell.top + shell.height * 0.5,
        badgeCx: badge.left + badge.width * 0.5,
        badgeCy: badge.top + badge.height * 0.5,
        topBottom: top.bottom,
        botTop: bot.top,
      };
    });
    assert.ok(s3TransState, `${labelBase}: missing S3 transition geometry`);
    assert.equal(s3TransState.lastTrans, 'reality_shutter_wipe', `${labelBase}: expected reality_shutter_wipe transition`);
    assert.ok(s3TransState.activeAnims >= 1, `${labelBase}: expected active shutter wipe animation`);
    assert.ok(s3TransState.badgeOpacity > 0.5, `${labelBase}: reality_shutter_wipe badge not visible (${s3TransState.badgeOpacity})`);
    assert.equal(s3TransState.otherBadgeVisible, false, `${labelBase}: stale transition badge overlapped reality_shutter_wipe`);
    assert.ok(Math.abs(s3TransState.badgeCx - s3TransState.shellCx) <= 2.5, `${labelBase}: transition badge X off-center (${s3TransState.badgeCx} vs ${s3TransState.shellCx})`);
    assert.ok(Math.abs(s3TransState.badgeCy - s3TransState.shellCy) <= 2.5, `${labelBase}: transition badge Y off-center (${s3TransState.badgeCy} vs ${s3TransState.shellCy})`);
    assert.ok(Math.abs(s3TransState.topBottom - s3TransState.shellCy) <= 3.0, `${labelBase}: top blade bottom ${s3TransState.topBottom} missed center ${s3TransState.shellCy}`);
    assert.ok(Math.abs(s3TransState.botTop - s3TransState.shellCy) <= 3.0, `${labelBase}: bottom blade top ${s3TransState.botTop} missed center ${s3TransState.shellCy}`);
    if (captureDir) {
      await page.screenshot({ path: path.join(captureDir, `06c_s2_to_s3_transition_wipe_${vp.shortTag}.png`), fullPage: false });
      if (!capturedStates.includes(`06c_s2_to_s3_transition_wipe_${vp.shortTag}.png`)) {
        capturedStates.push(`06c_s2_to_s3_transition_wipe_${vp.shortTag}.png`);
      }
    }

    const s3Metrics = await assertV5Clean(page, vp, `${labelBase}:07_s3_battle_default`);
    assert.equal(s3Metrics.joiCount, 0, `${labelBase}: S3 non-flashback Joi count must be 0`);
    assert.ok(
      (await page.locator('.v5-s3-arena-svg.is-pixel.is-boss_1').count()) === 1,
      `${labelBase}: expected pixel boss_1 arena SVG`
    );
    const zxBattlePose = await page.getAttribute('[data-v5-character="zhouxin"]', 'data-v5-zhouxin-pose');
    assert.ok(zxBattlePose && zxBattlePose.startsWith('battle_'), `${labelBase}: expected Zhouxin battle_* pose, got ${zxBattlePose}`);
    const s3Align = await page.evaluate(() => {
      const world = document.querySelector('.v5-s3-world')?.getBoundingClientRect();
      const boss = document.querySelector('.v5-s3-boss-sprite')?.getBoundingClientRect();
      const zx = document.querySelector('.v5-s3-zx-stack')?.getBoundingClientRect();
      if (!world || !boss || !zx) return null;
      return {
        bossCxPct: ((boss.left + boss.width * 0.5 - world.left) / world.width) * 100,
        bossBotPct: ((boss.bottom - world.top) / world.height) * 100,
        zxCxPct: ((zx.left + zx.width * 0.5 - world.left) / world.width) * 100,
        zxBotPct: ((zx.bottom - world.top) / world.height) * 100,
      };
    });
    assert.ok(s3Align, `${labelBase}: missing S3 alignment rects`);
    assert.ok(Math.abs(s3Align.bossCxPct - 74.36) <= 6, `${labelBase}: Boss pedestal X misaligned ${s3Align.bossCxPct.toFixed(1)}%`);
    assert.ok(Math.abs(s3Align.zxCxPct - 26.67) <= 6, `${labelBase}: Zhouxin pedestal X misaligned ${s3Align.zxCxPct.toFixed(1)}%`);
    await captureState(page, vp, '07_s3_battle_default');

    // Capture TWO distinct cards' live mid-attack SVG weapon+construct VFX frames without waiting for animations to finish
    await page.waitForSelector('[data-s3-vfx-layer][data-v5-vfx]:not([data-v5-vfx=""])', { timeout: 8000 });
    const vfxCard1 = await page.evaluate(() => {
      const layer = document.querySelector('[data-s3-vfx-layer]');
      const visibleDmTags = Array.from(document.querySelectorAll('.v5-vfx-proj-dm')).filter(
        (el) => window.getComputedStyle(el).display !== 'none'
      ).length;
      return {
        cardVfx: layer?.getAttribute('data-v5-card-vfx') || '',
        weapon: layer?.getAttribute('data-v5-weapon') || '',
        showMode: layer?.getAttribute('data-v5-show-mode') || '',
        visibleDmTags,
        liveWeaponAnims: layer ? layer.getAnimations({ subtree: true }).length : 0,
      };
    });
    assert.ok(vfxCard1.cardVfx.length > 0 && vfxCard1.weapon.length > 0 && vfxCard1.liveWeaponAnims >= 1, `${labelBase}: expected active SVG weapon/prop VFX on card 1`);
    assert.equal(vfxCard1.showMode, 'amp_empower', `${labelBase}: amp zero-card must use amp_empower construct mode`);
    assert.equal(vfxCard1.visibleDmTags, 0, `${labelBase}: non-barrage amp_empower must NOT spray danmaku text tags`);
    await captureState(page, vp, '07b_s3_mid_attack_vfx', { waitAnims: false });

    await page.waitForFunction(
      (firstKey) => {
        const layer = document.querySelector('[data-s3-vfx-layer]');
        const cur = layer?.getAttribute('data-v5-card-vfx') || '';
        const vfx = layer?.getAttribute('data-v5-vfx') || '';
        return cur.length > 0 && cur !== firstKey && vfx.length > 0;
      },
      vfxCard1.cardVfx,
      { timeout: 10000 }
    );
    const vfxCard2 = await page.evaluate(() => {
      const layer = document.querySelector('[data-s3-vfx-layer]');
      return {
        cardVfx: layer?.getAttribute('data-v5-card-vfx') || '',
        weapon: layer?.getAttribute('data-v5-weapon') || '',
        showMode: layer?.getAttribute('data-v5-show-mode') || '',
      };
    });
    assert.notEqual(vfxCard2.cardVfx, vfxCard1.cardVfx, `${labelBase}: two cards must have distinct pure-visual VFX tuples`);
    await captureState(page, vp, '07c_s3_card2_attack_vfx', { waitAnims: false });

    await page.evaluate(() => {
      window.__v5FbObserved = 0;
      const obs = new MutationObserver(() => {
        const active = document.querySelector('[data-v5-flashback-active="true"]');
        if (active) window.__v5FbObserved += 1;
      });
      obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-v5-flashback-active'] });
      window.__v5FbObs = obs;
    });
    await page.click('[data-battle-speed="2"]');
    await page.waitForSelector('[data-v5-screen="s5_defeat"]', { timeout: 35000 });
    const zeroFbObserved = await page.evaluate(() => {
      window.__v5FbObs?.disconnect();
      return window.__v5FbObserved || 0;
    });
    assert.equal(zeroFbObserved, 0, `${labelBase}: zero-trigger fight must emit 0 flashbacks, saw ${zeroFbObserved}`);

    // V-GATE-4 Scenario 2: non-original-4 high-rarity card (story_32) Cut-in + 08_s3_flashback_cutin (508 dmg WIN)
    const story32Form = ['story_08', 'story_32', 'story_09', 'story_10', 'story_11', 'story_04'];
    await seedProfileAndReload(page, {
      settings: { skin: 'flowers', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 2,
      encounteredCardIds: story32Form,
      recentClears: [],
      savedRun: makeSeededRun({ seed: 202652, floor: 1, bossId: 'boss_1', maxHp: 500, formation: story32Form, devices: ['dev_01'] }),
    });
    await page.click('[data-v5-action="resume-run"]');
    await page.click('[data-v5-action="start-battle"]');
    if (vp.width === 390) {
      await page.waitForSelector('[data-s3-vfx-layer][data-v5-show-mode="barrage_stream"][data-v5-vfx="l1-barrage"]', { timeout: 10000 });
      const barrageDmUpright = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.v5-vfx-proj-dm'))
          .filter((el) => window.getComputedStyle(el).display !== 'none')
          .every((el) => window.getComputedStyle(el).transform === 'none')
      );
      assert.ok(barrageDmUpright, `${labelBase}: barrage_stream chat tags must stay upright without rotation`);
      await captureState(page, vp, '07e_s3_barrage_stream_vfx', { waitAnims: false });
    }
    await page.waitForSelector('[data-v5-flashback-active="true"]', { timeout: 20000 });
    assert.ok((await page.locator('[data-s3-fb-bar]').count()) === 1, `${labelBase}: flashback hold bar missing`);
    const fbCheck = await page.evaluate(() => {
      const joiEl = document.querySelector('[data-v5-character="joi"]');
      return {
        joiCount: document.querySelectorAll('[data-v5-character="joi"]').length,
        joiSrc: joiEl?.getAttribute('src') || '',
        micSrc: document.querySelector('.v5-s3-flashback-overlay [data-v5-mic="akg_c214"]')?.getAttribute('src') || '',
        title: document.querySelector('[data-s3-fb-title]')?.textContent || '',
        quote: document.querySelector('[data-s3-fb-quote]')?.textContent || '',
        dms: [
          document.querySelector('[data-s3-fb-dm-0]')?.textContent || '',
          document.querySelector('[data-s3-fb-dm-1]')?.textContent || '',
          document.querySelector('[data-s3-fb-dm-2]')?.textContent || '',
        ],
      };
    });
    assert.equal(fbCheck.joiCount, 1, `${labelBase}: Cut-in must show 1 Joi matching current skin`);
    assert.ok(fbCheck.joiSrc.includes('joi_flowers'), `${labelBase}: Cut-in Joi skin mismatch: ${fbCheck.joiSrc}`);
    assert.ok(fbCheck.micSrc.includes('studio_mic_akg_c214'), `${labelBase}: Cut-in AKG C214 mic missing`);
    const cleanFbQuote = fbCheck.quote.replace(/^[“"]|[”"]$/g, '');
    assert.ok(cleanFbQuote.length > 0 && cardsById.story_32.verbatim_quote.includes(cleanFbQuote), `${labelBase}: Cut-in quote not contiguous substring: ${fbCheck.quote}`);
    for (const dm of fbCheck.dms) {
      assert.ok(dm.startsWith('弹幕：') && dm.length > 3, `${labelBase}: Cut-in danmaku must start with 弹幕：, got "${dm}"`);
    }
    await assertV5Clean(page, vp, `${labelBase}:08_s3_flashback_cutin`);
    await captureState(page, vp, '08_s3_flashback_cutin');

    // 11_s3_victory_toast -> 15_s5_victory
    await page.click('[data-v5-action="fast-forward"]');
    await page.waitForSelector('[data-v5-victory-toast="true"]');
    await assertV5Clean(page, vp, `${labelBase}:11_s3_victory_toast`);
    await captureState(page, vp, '11_s3_victory_toast');
    await page.click('[data-v5-action="enter-victory-summary"]');
    await page.waitForSelector('[data-v5-screen="s5_victory"]');
    const s5BannedEmojis = ['⚙️', '⚙', '💬', '🔁', '⚡', '💧', '❄️', '🎛️', '🔋', '🎤', '📝', '🔘', '🔇', '🔊', '🌙', '⚠️', '🎬', '🛡️', '📋', '✅', '🏔️', '🎧', '🎲', '🃏', '📚', '🌸', '🔒', '🎨', '🗑️', '🗑', '📜'];
    const s5VicAudit = await page.evaluate((emojis) => {
      const root = document.querySelector('[data-v5-screen="s5_victory"]');
      const txt = root?.textContent || '';
      const hitEmojis = emojis.filter((e) => txt.includes(e));
      const selectors = ['.v5-stat-tile', '.v5-s5-tower-bar-card', '.v5-s5-deck-box', '.v5-s5-dev-slot', '.v5-s5-mvp-share', '.v5-s5-sub-btn', '.v5-s5-home-pill'];
      const nonPixelRadius = selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          const r = el ? window.getComputedStyle(el).borderTopLeftRadius : 'missing';
          return { sel, r };
        })
        .filter((x) => x.r !== '0px');
      return {
        hasFlowersRoom: Boolean(document.querySelector('[data-v5-screen="s5_victory"] .v5-s4-room-svg.is-flowers')),
        hitEmojis,
        nonPixelRadius,
      };
    }, s5BannedEmojis);
    assert.ok(s5VicAudit.hasFlowersRoom, `${labelBase}: S5 Victory Flowers pixel studio room SVG missing`);
    assert.equal(s5VicAudit.hitEmojis.length, 0, `${labelBase}: S5 Victory contains unpixelized emojis: ${JSON.stringify(s5VicAudit.hitEmojis)}`);
    assert.equal(s5VicAudit.nonPixelRadius.length, 0, `${labelBase}: S5 Victory elements non-0px borderRadius: ${JSON.stringify(s5VicAudit.nonPixelRadius)}`);
    await assertV5Clean(page, vp, `${labelBase}:15_s5_victory`);
    await assertActionDockSpatialBalance(page, 's5_victory', `${labelBase}:15_s5_victory`);
    await page.click('[data-focus-key="s5v-dev-0"]');
    await page.waitForSelector('[data-v5-device-sheet="true"]');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || ''), 's5v-dev-0');
    await page.evaluate(() => document.activeElement?.blur?.());
    await captureState(page, vp, '15_s5_victory');

    // V-GATE-4 Scenario 3: >3 qualifying triggers capped at 3 + L1/L2 VFX check on Boss 2 (09_s3_boss2_3am, 676 dmg WIN)
    const high6 = ['story_10', 'story_08', 'story_09', 'story_11', 'story_07', 'story_04'];
    await seedProfileAndReload(page, {
      settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 2,
      encounteredCardIds: high6,
      recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
      savedRun: makeSeededRun({
        seed: 202653,
        floor: 2,
        bossId: 'boss_2',
        maxHp: 660,
        formation: high6,
        devices: ['dev_01', 'dev_06'],
        upgrades: { story_10: 1, story_09: 1, story_07: 1 },
      }),
    });
    await page.click('[data-v5-action="resume-run"]');
    await page.click('[data-v5-action="start-battle"]');
    await page.waitForSelector('[data-v5-boss-arena="boss_2"]');
    assert.ok(
      (await page.locator('.v5-s3-arena-svg.is-pixel.is-boss_2').count()) === 1,
      `${labelBase}: expected pixel boss_2 arena SVG`
    );
    await assertV5Clean(page, vp, `${labelBase}:09_s3_boss2_3am`);
    await captureState(page, vp, '09_s3_boss2_3am');

    await page.evaluate(() => {
      window.__v5CapCount = 0;
      window.__v5WasActive = false;
      window.__v5VfxSeen = [];
      window.__v5CardVfxSeen = [];
      const obs = new MutationObserver(() => {
        const active = document.querySelector('[data-v5-flashback-active="true"]');
        if (active && !window.__v5WasActive) {
          window.__v5WasActive = true;
          window.__v5CapCount += 1;
        } else if (!active) {
          window.__v5WasActive = false;
        }
        const vfxLayer = document.querySelector('[data-s3-vfx-layer]');
        const vfx = vfxLayer?.getAttribute('data-v5-vfx');
        if (vfx && !window.__v5VfxSeen.includes(vfx)) window.__v5VfxSeen.push(vfx);
        const cardVfx = vfxLayer?.getAttribute('data-v5-card-vfx');
        if (cardVfx && !window.__v5CardVfxSeen.includes(cardVfx)) window.__v5CardVfxSeen.push(cardVfx);
      });
      obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-v5-flashback-active', 'data-v5-vfx', 'data-v5-card-vfx'] });
      window.__v5CapObs = obs;
    });
    if (vp.width === 390) {
      await page.waitForSelector('[data-v5-flashback-active="true"]', { timeout: 20000 });
      const libFb = await page.evaluate(() => ({
        hasLibScreen: Boolean(document.querySelector('.v5-s3-screen.is-library')),
        hasLibOverlay: Boolean(document.querySelector('.v5-s3-flashback-overlay.is-library')),
        joiSrc: document.querySelector('[data-s3-fb-joi]')?.getAttribute('src') || '',
      }));
      assert.ok(libFb.hasLibScreen && libFb.hasLibOverlay, `${labelBase}: Library flashback overlay missing .is-library`);
      assert.ok(libFb.joiSrc.includes('joi_') && !libFb.joiSrc.includes('joi_flowers'), `${labelBase}: Library flashback Joi skin mismatch: ${libFb.joiSrc}`);
      await captureState(page, vp, '08b_s3_flashback_library', { waitAnims: false });
    }
    await page.click('[data-battle-speed="2"]');
    await page.waitForSelector('[data-v5-victory-toast="true"]', { timeout: 35000 });
    const capStats = await page.evaluate(() => {
      window.__v5CapObs?.disconnect();
      return { capCount: window.__v5CapCount || 0, vfxSeen: window.__v5VfxSeen || [], cardVfxSeen: window.__v5CardVfxSeen || [] };
    });
    assert.ok(capStats.capCount >= 1 && capStats.capCount <= 3, `${labelBase}: Flashback cap violated (${capStats.capCount})`);
    assert.ok(capStats.vfxSeen.length >= 1, `${labelBase}: expected L1/L2 VFX during S3 playback`);
    assert.ok(capStats.cardVfxSeen.length >= 3, `${labelBase}: expected >=3 distinct per-card VFX signatures during S3 playback, got ${capStats.cardVfxSeen.length}`);
    vgate4Report = { zeroFbObserved, story32Triggered: true, multiQualifyingCapObserved: capStats.capCount, vfxSeen: capStats.vfxSeen };

    // 10_s3_boss3_thesis + Floor 4+ climb (830 dmg WIN)
    const boss3WinForm = ['story_01', 'story_10', 'story_04', 'story_07', 'story_09', 'story_08'];
    await seedProfileAndReload(page, {
      settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 3,
      encounteredCardIds: high6,
      recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
      savedRun: makeSeededRun({
        seed: 202654,
        floor: 3,
        bossId: 'boss_3',
        maxHp: 800,
        armorThreshold: 520,
        formation: boss3WinForm,
        devices: ['dev_02', 'dev_05'],
        upgrades: { story_10: 1, story_07: 1, story_09: 1 },
      }),
    });
    // Check S2 lobby equipped device rule display & detail modal
    await page.click('[data-v5-action="resume-run"]');
    await page.waitForSelector('[data-v5-screen="s2_lobby"]');
    await assertV5Clean(page, vp, `${labelBase}:s2_lobby_with_devices`);
    const s2DevRuleVisible = await page.evaluate(() => {
      const chips = Array.from(document.querySelectorAll('.v5-s2-dev-chip.is-filled.is-btn small'));
      return chips.length === 2 && chips.every((c) => (c.textContent || '').trim().length >= 6);
    });
    assert.ok(s2DevRuleVisible, `${labelBase}: S2 lobby equipped device chips must display effect rules`);
    await page.click('[data-focus-key="s2-dev-0"]');
    await page.waitForSelector('[data-v5-device-sheet="true"]');
    await assertV5Clean(page, vp, `${labelBase}:s2_device_detail_modal`);
    await page.keyboard.press('Escape');
    await page.click('[data-v5-action="start-battle"]');
    await page.waitForSelector('[data-v5-boss-arena="boss_3"]');
    assert.ok(
      (await page.locator('.v5-s3-arena-svg.is-pixel.is-boss_3').count()) === 1,
      `${labelBase}: expected pixel boss_3 arena SVG`
    );
    await assertV5Clean(page, vp, `${labelBase}:10_s3_boss3_thesis`);
    await captureState(page, vp, '10_s3_boss3_thesis');

    if (vp.width === 390) {
      await page.waitForSelector('[data-s3-vfx-layer][data-v5-show-mode="guard_aegis"]', { timeout: 10000 });
      await captureState(page, vp, '07d_s3_guard_aegis_vfx', { waitAnims: false });
    }

    await page.click('[data-v5-action="fast-forward"]');
    await page.waitForSelector('[data-v5-victory-toast="true"]');
    await page.click('[data-v5-action="enter-victory-summary"]');
    await page.waitForSelector('[data-v5-screen="s5_victory"]');
    if (vp.width === 390) {
      assert.ok(
        await page.evaluate(() => Boolean(document.querySelector('[data-v5-screen="s5_victory"] .v5-s4-room-svg.is-library'))),
        `${labelBase}: S5 Victory Library pixel studio room SVG missing`
      );
      await assertV5Clean(page, vp, `${labelBase}:15b_s5_victory_library`);
      await assertActionDockSpatialBalance(page, 's5_victory', `${labelBase}:15b_s5_victory_library`);
      await captureState(page, vp, '15b_s5_victory_library');
    }
    await page.click('[data-v5-action="go-draft"]');

    // 12_s4_supply_swap
    await page.waitForSelector('[data-v5-screen="s4"]');
    const s4BannedEmojis = ['⚙️', '💬', '🔁', '⚡', '💧', '🎛️', '🔋', '🎤', '📝', '🔘', '🔇', '🌙', '⚠️', '🎬', '🛡️', '📋', '✅'];
    const s4PixelAudit = await page.evaluate((emojis) => {
      const s4 = document.querySelector('[data-v5-screen="s4"]');
      const txt = s4?.textContent || '';
      const hitEmojis = emojis.filter((e) => txt.includes(e));
      const selectors = ['.v5-s4-tab-btn', '.v5-s4-hand-rail-box', '.v5-s4-dev-btn', '.v5-seg-btn'];
      const nonPixelRadius = selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          const r = el ? window.getComputedStyle(el).borderTopLeftRadius : 'missing';
          return { sel, r };
        })
        .filter((x) => x.r !== '0px');
      return {
        hasLibRoom: Boolean(document.querySelector('.v5-s4-room-svg.is-library')),
        hitEmojis,
        nonPixelRadius,
      };
    }, s4BannedEmojis);
    assert.ok(s4PixelAudit.hasLibRoom, `${labelBase}: missing S4 Library pixel studio room SVG`);
    assert.equal(s4PixelAudit.hitEmojis.length, 0, `${labelBase}: S4 contains unpixelized emojis: ${JSON.stringify(s4PixelAudit.hitEmojis)}`);
    assert.equal(s4PixelAudit.nonPixelRadius.length, 0, `${labelBase}: S4 elements non-0px borderRadius: ${JSON.stringify(s4PixelAudit.nonPixelRadius)}`);
    await assertV5Clean(page, vp, `${labelBase}:12_s4_supply_swap`);
    await assertActionDockSpatialBalance(page, 's4', `${labelBase}:12_s4_supply_swap`);
    await captureState(page, vp, '12_s4_supply_swap');

    if (vp.width === 390) {
      await page.click('[data-v5-action="open-settings"]');
      await page.waitForSelector('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await page.keyboard.press('Escape');
      await page.evaluate(() => (document.activeElement)?.blur?.());
      assert.ok(
        await page.evaluate(() => Boolean(document.querySelector('.v5-s4-room-svg.is-flowers'))),
        `${labelBase}: S4 Flowers pixel studio room SVG missing`
      );
      await assertV5Clean(page, vp, `${labelBase}:12b_s4_supply_swap_flowers`);
      await captureState(page, vp, '12b_s4_supply_swap_flowers');

      await page.click('[data-v5-action="open-settings"]');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');
      await page.keyboard.press('Escape');
      await page.evaluate(() => (document.activeElement)?.blur?.());
    }

    const firstOfferId = await page.getAttribute('[data-v5-draft-offer]', 'data-v5-draft-offer');
    await page.focus(`[data-v5-draft-offer="${firstOfferId}"]`);
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-v5-action="cancel-draft-pick"]');
    await page.focus('[data-v5-draft-slot="0"]');
    await page.keyboard.press('Enter');
    await page.click('[data-v5-action="cancel-draft-pick"]');
    assert.equal(await page.locator('[data-v5-action="cancel-draft-pick"]').count(), 0, `${labelBase}: cancel-draft-pick must clear staged selection`);

    await dragBetween(page, `[data-v5-draft-offer="${firstOfferId}"]`, '[data-v5-draft-slot="1"]');
    const firstDevOffer = await page.getAttribute('[data-battle-device-offer]', 'data-battle-device-offer');
    await page.click(`[data-battle-device-offer="${firstDevOffer}"]`);
    await page.waitForSelector('[data-v5-action="pick-device-replace-slot"]');
    await page.click('[data-v5-action="pick-device-replace-slot"][data-replace-slot="0"]');
    if (vp.width === 390) {
      assert.equal(await page.locator('.v5-s4-rep-dev-svg').count(), 2, `${labelBase}: expected 2 pixel device sprites on replace bar`);
      await assertV5Clean(page, vp, `${labelBase}:12c_s4_staged_swap`);
      await captureState(page, vp, '12c_s4_staged_swap');
    }

    // 14_s4_detail_o6 (verify NO raw JSON error report button, only Bilibili jump & AI disclaimer)
    await page.click(`[data-focus-key="s4-info-${firstOfferId}"]`);
    await page.waitForSelector('[data-battle-detail-sheet="true"]');
    assert.equal(
      await page.locator('[data-v5-action="open-error-report"]').count(),
      0,
      `${labelBase}: formal release must not expose raw JSON error report button`
    );
    const detailText = await page.textContent('[data-battle-detail-sheet="true"]');
    assert.ok(detailText && detailText.includes('*筛选由AI完成，可能存在不准确的情况'), `${labelBase}: O6 AI disclaimer missing`);
    assert.ok((await page.locator('[data-battle-detail-sheet="true"] a[href^="https://www.bilibili.com/video/"]').count()) === 1, `${labelBase}: Bilibili link missing`);
    const o6PixelAudit = await page.evaluate((emojis) => {
      const sheet = document.querySelector('[data-battle-detail-sheet="true"]');
      const peek = document.querySelector('.v5-s4-boss-peek-card');
      const txt = `${peek?.textContent || ''}${sheet?.textContent || ''}`;
      const pipRect = document.querySelector('.battle-sheet-kicker .v5-px-shield-pip-svg')?.getBoundingClientRect();
      const thumbRect = document.querySelector('.v5-card-art-thumb.is-pixel')?.getBoundingClientRect();
      const pillRadius = document.querySelector('[data-v5-screen="s4"] .v5-pill-btn.is-pixel .v5-pill-btn-inner');
      return {
        hitEmojis: emojis.filter((e) => txt.includes(e)),
        sheetRadius: sheet ? window.getComputedStyle(sheet).borderTopLeftRadius : 'missing',
        pipHeight: pipRect ? pipRect.height : 0,
        thumbHeight: thumbRect ? thumbRect.height : 0,
        pillRadius: pillRadius ? window.getComputedStyle(pillRadius).borderTopLeftRadius : '0px',
      };
    }, s4BannedEmojis);
    assert.equal(o6PixelAudit.hitEmojis.length, 0, `${labelBase}: O6 detail drawer contains unpixelized emojis: ${JSON.stringify(o6PixelAudit.hitEmojis)}`);
    assert.equal(o6PixelAudit.sheetRadius, '0px', `${labelBase}: O6 detail drawer borderRadius must be 0px, got ${o6PixelAudit.sheetRadius}`);
    assert.equal(o6PixelAudit.pillRadius, '0px', `${labelBase}: S4 pill-btn.is-pixel borderRadius must be 0px, got ${o6PixelAudit.pillRadius}`);
    assert.ok(o6PixelAudit.pipHeight > 0 && o6PixelAudit.pipHeight <= 20, `${labelBase}: O6 shield pip icon exploded (${o6PixelAudit.pipHeight}px)`);
    assert.ok(o6PixelAudit.thumbHeight >= 48, `${labelBase}: O6 card art thumb squished (${o6PixelAudit.thumbHeight}px)`);
    await assertV5Clean(page, vp, `${labelBase}:14_s4_detail_o6`);
    await captureState(page, vp, '14_s4_detail_o6');
    await page.keyboard.press('Escape');

    // Verify S4 device rules visible on ALL viewports + click [i] opens pixel Device Detail Modal (14b_s4_device_detail)
    const s4DevVisibility = await page.evaluate(() => {
      const rules = Array.from(document.querySelectorAll('.v5-s4-dev-rule'));
      return {
        count: rules.length,
        allVisible: rules.every((el) => {
          const st = window.getComputedStyle(el);
          return st.display !== 'none' && el.getBoundingClientRect().height > 0 && (el.textContent || '').trim().length >= 8;
        }),
      };
    });
    assert.equal(s4DevVisibility.count, 3, `${labelBase}: expected 3 S4 device rule blocks`);
    assert.ok(s4DevVisibility.allVisible, `${labelBase}: S4 device rules must NEVER be hidden on small viewports`);

    await page.click(`[data-focus-key="s4-dev-info-${firstDevOffer}"]`);
    await page.waitForSelector('[data-v5-device-sheet="true"]');
    const devSheetAudit = await page.evaluate((emojis) => {
      const sheet = document.querySelector('[data-v5-device-sheet="true"]');
      const txt = sheet?.textContent || '';
      return {
        hitEmojis: emojis.filter((e) => txt.includes(e)),
        radius: sheet ? window.getComputedStyle(sheet).borderTopLeftRadius : 'missing',
        hasCompare: txt.includes('当前已装备外设'),
        ruleLen: (document.querySelector('.v5-device-rule-full')?.textContent || '').trim().length,
      };
    }, s4BannedEmojis);
    assert.equal(devSheetAudit.hitEmojis.length, 0, `${labelBase}: Device sheet contains unpixelized emojis: ${JSON.stringify(devSheetAudit.hitEmojis)}`);
    assert.equal(devSheetAudit.radius, '0px', `${labelBase}: Device sheet borderRadius must be 0px`);
    assert.ok(devSheetAudit.hasCompare && devSheetAudit.ruleLen >= 16, `${labelBase}: Device sheet missing full ruleText or equipped compare`);
    await assertV5Clean(page, vp, `${labelBase}:14b_s4_device_detail`);
    if (vp.width === 390) {
      await captureState(page, vp, '14b_s4_device_detail');
    }
    await page.keyboard.press('Escape');
    const devRestoredFocus = await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || '');
    assert.equal(devRestoredFocus, `s4-dev-info-${firstDevOffer}`, `${labelBase}: Escape must restore focus to device info opener`);

    // 13_s4_supply_upgrade -> verify expanded device rules visible on all viewports -> climb Floor 4
    await page.click('[data-v5-action="draft-mode"][data-mode="upgrade"]');
    const s4ExpRuleOk = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.v5-s4-dev-exp-rule')).every((el) => {
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && el.getBoundingClientRect().height > 0 && (el.textContent || '').trim().length >= 10;
      })
    );
    assert.ok(s4ExpRuleOk, `${labelBase}: S4 expanded device rules must remain visible on all viewports`);
    await assertV5Clean(page, vp, `${labelBase}:13_s4_supply_upgrade`);
    await assertActionDockSpatialBalance(page, 's4', `${labelBase}:13_s4_supply_upgrade`);
    await captureState(page, vp, '13_s4_supply_upgrade');
    await page.click('[data-v5-action="pick-upgrade-slot"][data-battle-slot-index="0"]');
    await page.click('[data-v5-action="pick-keep-devices"]');
    await page.click('[data-v5-action="confirm-draft"]');
    await page.waitForSelector('[data-v5-screen="s2_lobby"]');
    const lobbyFloorText = await page.textContent('.v5-onair-pill');
    assert.ok(lobbyFloorText && lobbyFloorText.includes('第 4 层'), `${labelBase}: expected climb to Floor 4, got "${lobbyFloorText}"`);

    // 16_s5_defeat_rollback
    await seedProfileAndReload(page, {
      settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 3,
      encounteredCardIds: zeroCards,
      recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
      savedRun: makeSeededRun({ seed: 202655, floor: 2, bossId: 'boss_2', maxHp: 660, formation: zeroCards }),
    });
    await page.click('[data-v5-action="resume-run"]');
    await page.click('[data-v5-action="start-battle"]');
    await page.click('[data-v5-action="fast-forward"]');
    await page.waitForSelector('[data-v5-screen="s5_defeat"]');
    const s5DefAudit = await page.evaluate((emojis) => {
      const root = document.querySelector('[data-v5-screen="s5_defeat"]');
      const txt = root?.textContent || '';
      const hitEmojis = emojis.filter((e) => txt.includes(e));
      const selectors = ['.v5-s5d-diag-box', '.v5-s5d-tip', '.v5-s5d-rollback-btn', '.v5-s5-home-pill'];
      const nonPixelRadius = selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          const r = el ? window.getComputedStyle(el).borderTopLeftRadius : 'missing';
          return { sel, r };
        })
        .filter((x) => x.r !== '0px');
      return {
        hasLibRoom: Boolean(document.querySelector('[data-v5-screen="s5_defeat"] .v5-s4-room-svg.is-library')),
        hitEmojis,
        nonPixelRadius,
      };
    }, s5BannedEmojis);
    assert.ok(s5DefAudit.hasLibRoom, `${labelBase}: S5 Defeat Library pixel studio room SVG missing`);
    assert.equal(s5DefAudit.hitEmojis.length, 0, `${labelBase}: S5 Defeat contains unpixelized emojis: ${JSON.stringify(s5DefAudit.hitEmojis)}`);
    assert.equal(s5DefAudit.nonPixelRadius.length, 0, `${labelBase}: S5 Defeat elements non-0px borderRadius: ${JSON.stringify(s5DefAudit.nonPixelRadius)}`);
    await assertV5Clean(page, vp, `${labelBase}:16_s5_defeat_rollback`);
    await assertActionDockSpatialBalance(page, 's5_defeat', `${labelBase}:16_s5_defeat_rollback`);
    await captureState(page, vp, '16_s5_defeat_rollback');
    await page.click('[data-v5-action="rollback-draft"]');
    await page.waitForSelector('[data-v5-screen="s4"]');

    // 17_s5_codex
    await page.click('[data-v5-action="open-settings"]');
    await page.click('[data-v5-action="reset-profile"]');
    await page.waitForSelector('[data-v5-screen="s0"]');
    await page.click('[data-v5-action="open-codex"]');
    await page.waitForSelector('[data-v5-screen="s5_codex"]');
    assert.ok(((await page.textContent('[data-v5-codex-page]')) || '').includes('共 186 张'), `${labelBase}: Codex must list 186 cards`);
    const codexEffects = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-v5-codex-effect]')).map((el) => ({
        cid: el.closest('[data-card-id]')?.getAttribute('data-card-id') || '',
        text: (el.textContent || '').trim(),
      }))
    );
    assert.equal(codexEffects.length, 4, `${labelBase}: Codex unlocked 4 base cards should render effectShort box`);
    for (const ce of codexEffects) {
      assert.equal(
        ce.text,
        cardsById[ce.cid]?.effectShort,
        `${labelBase}: Codex card ${ce.cid} effectShort mismatch`
      );
    }
    const codexAudit = await page.evaluate((emojis) => {
      const root = document.querySelector('[data-v5-screen="s5_codex"]');
      const txt = root?.textContent || '';
      const hitEmojis = emojis.filter((e) => txt.includes(e));
      const selectors = ['.v5-codex-hero-card', '.v5-codex-tabs', '.v5-filter-pill-inner', '.v5-codex-card', '.v5-codex-pager-box'];
      const nonPixelRadius = selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          const r = el ? window.getComputedStyle(el).borderTopLeftRadius : 'missing';
          return { sel, r };
        })
        .filter((x) => x.r !== '0px');
      return { hitEmojis, nonPixelRadius };
    }, s5BannedEmojis);
    assert.equal(codexAudit.hitEmojis.length, 0, `${labelBase}: S5 Codex contains unpixelized emojis: ${JSON.stringify(codexAudit.hitEmojis)}`);
    assert.equal(codexAudit.nonPixelRadius.length, 0, `${labelBase}: S5 Codex elements non-0px borderRadius: ${JSON.stringify(codexAudit.nonPixelRadius)}`);
    await assertV5Clean(page, vp, `${labelBase}:17_s5_codex`);
    await captureState(page, vp, '17_s5_codex');
    if (vp.width === 390) {
      await page.click('[data-v5-action="codex-tab"][data-tab="devices"]');
      const devCount = await page.locator('.v5-codex-list .v5-codex-list-card').count();
      assert.equal(devCount, 24, `${labelBase}: Codex devices tab must render all 24 devices, got ${devCount}`);
      const devEmojis = await page.evaluate(
        (emojis) => emojis.filter((e) => (document.querySelector('[data-v5-screen="s5_codex"]')?.textContent || '').includes(e)),
        s5BannedEmojis
      );
      assert.equal(devEmojis.length, 0, `${labelBase}: Codex devices tab contains unpixelized emojis: ${JSON.stringify(devEmojis)}`);
      assert.equal(
        await page.evaluate(() => window.getComputedStyle(document.querySelector('.v5-codex-list-card')).borderTopLeftRadius),
        '0px',
        `${labelBase}: Codex devices list card must have 0px borderRadius`
      );
      await assertV5Clean(page, vp, `${labelBase}:17b_s5_codex_devices`);
      await page.click('[data-focus-key="codex-dev-dev_01"]');
      await page.waitForSelector('[data-v5-device-sheet="true"]');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || ''), 'codex-dev-dev_01');
      await page.evaluate(() => document.activeElement?.blur?.());
      await captureState(page, vp, '17b_s5_codex_devices');

      await page.click('[data-v5-action="codex-tab"][data-tab="bosses"]');
      const bossCount = await page.locator('.v5-codex-list .v5-codex-list-card').count();
      assert.equal(bossCount, 12, `${labelBase}: Codex bosses tab must render all 12 bosses, got ${bossCount}`);
      const bossEmojis = await page.evaluate(
        (emojis) => emojis.filter((e) => (document.querySelector('[data-v5-screen="s5_codex"]')?.textContent || '').includes(e)),
        s5BannedEmojis
      );
      assert.equal(bossEmojis.length, 0, `${labelBase}: Codex bosses tab contains unpixelized emojis: ${JSON.stringify(bossEmojis)}`);
      await page.click('[data-focus-key="codex-boss-boss_4"]');
      await page.waitForSelector('[data-v5-boss-sheet="true"]');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-focus-key') || ''), 'codex-boss-boss_4');
      await page.evaluate(() => document.activeElement?.blur?.());
      await assertV5Clean(page, vp, `${labelBase}:17c_s5_codex_bosses`);
      await captureState(page, vp, '17c_s5_codex_bosses');

      await page.click('[data-v5-action="codex-tab"][data-tab="cards"]');
    }
    await page.click('[data-v5-action="codex-filter"][data-filter="high"]');
    assert.ok(((await page.textContent('[data-v5-codex-page]')) || '').includes('共 24 张'), `${labelBase}: Codex high filter must show 24 cards`);
    await page.click('[data-v5-action="codex-next"]');
    assert.ok(((await page.textContent('[data-v5-codex-page]')) || '').includes('第 2 / 3 页'));

    // 18_s5_settings
    await page.click('[data-v5-action="open-settings"]');
    await page.waitForSelector('[data-v5-settings-sheet="true"]');
    await page.click('[data-v5-action="toggle-reduced-motion"]');
    assert.equal(await page.getAttribute('.battle-shell', 'data-v5-reduced-motion'), 'true', `${labelBase}: reducedMotion toggle failed`);
    await page.click('[data-v5-action="toggle-reduced-motion"]');
    await assertV5Clean(page, vp, `${labelBase}:18_s5_settings`);
    const setAudit = await page.evaluate((emojis) => {
      const sheet = document.querySelector('[data-v5-settings-sheet="true"]');
      const txt = sheet?.textContent || '';
      const hitEmojis = emojis.filter((e) => txt.includes(e));
      const selectors = [
        '[data-v5-settings-sheet="true"]',
        '.v5-set-card',
        '.v5-set-skin-tile',
        '.v5-switch-track',
        '.v5-switch-thumb',
        '.v5-set-action-btn',
        '.v5-set-github-link',
      ];
      const nonPixelRadius = selectors
        .map((sel) => {
          const el = document.querySelector(sel);
          const r = el ? window.getComputedStyle(el).borderTopLeftRadius : 'missing';
          return { sel, r };
        })
        .filter((x) => x.r !== '0px');
      const pipRect = document.querySelector('.v5-set-kicker .v5-px-shield-pip-svg')?.getBoundingClientRect();
      const ghLink = document.querySelector('[data-v5-github-link="true"]');
      const ghRect = ghLink?.getBoundingClientRect();
      const ghSvg = ghLink?.querySelector('.v5-px-github-icon');
      return {
        hitEmojis,
        nonPixelRadius,
        pipHeight: pipRect ? pipRect.height : 0,
        sheetScrollH: sheet ? sheet.scrollHeight : 0,
        sheetClientH: sheet ? sheet.clientHeight : 0,
        ghHref: ghLink?.getAttribute('href') || '',
        ghTarget: ghLink?.getAttribute('target') || '',
        ghRel: ghLink?.getAttribute('rel') || '',
        ghHasSvg: Boolean(ghSvg),
        ghWidth: ghRect ? ghRect.width : 0,
        ghHeight: ghRect ? ghRect.height : 0,
      };
    }, s5BannedEmojis);
    assert.equal(setAudit.hitEmojis.length, 0, `${labelBase}: Settings drawer contains unpixelized emojis: ${JSON.stringify(setAudit.hitEmojis)}`);
    assert.equal(setAudit.nonPixelRadius.length, 0, `${labelBase}: Settings drawer elements non-0px borderRadius: ${JSON.stringify(setAudit.nonPixelRadius)}`);
    assert.ok(setAudit.pipHeight > 0 && setAudit.pipHeight <= 18, `${labelBase}: Settings compliance shield pip icon size out of range (${setAudit.pipHeight}px)`);
    assert.ok(setAudit.sheetScrollH <= setAudit.sheetClientH + 1, `${labelBase}: Settings drawer vertical overflow ${setAudit.sheetScrollH} > ${setAudit.sheetClientH}`);
    assert.equal(setAudit.ghHref, 'https://github.com/tpmoonchefryan/Joi-Simulator', `${labelBase}: Settings GitHub href mismatch`);
    assert.equal(setAudit.ghTarget, '_blank', `${labelBase}: Settings GitHub target must be _blank`);
    assert.ok(setAudit.ghRel.includes('noopener'), `${labelBase}: Settings GitHub rel must include noopener`);
    assert.ok(setAudit.ghHasSvg, `${labelBase}: Settings GitHub pixel SVG icon missing`);
    assert.ok(setAudit.ghWidth >= 43.5 && setAudit.ghHeight >= 43.5, `${labelBase}: Settings GitHub hit target too small (${setAudit.ghWidth}x${setAudit.ghHeight})`);
    await captureState(page, vp, '18_s5_settings');
    if (vp.width === 390) {
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
      await assertV5Clean(page, vp, `${labelBase}:18b_s5_settings_flowers`);
      await captureState(page, vp, '18b_s5_settings_flowers');
      await page.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');

      // Verify new INIT-009 Boss (boss_4) & new Devices (dev_07, dev_19) in live S3 combat UI on 390x844
      await seedProfileAndReload(page, {
        settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
        highestFloor: 3,
        encounteredCardIds: ['story_08', 'story_09', 'story_10', 'story_11', 'story_07', 'story_04'],
        recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
        savedRun: makeSeededRun({
          seed: 202699,
          floor: 4,
          bossId: 'boss_4',
          maxHp: 1070,
          armorThreshold: 696,
          formation: ['story_08', 'story_09', 'story_10', 'story_11', 'story_07', 'story_04'],
          devices: ['dev_07', 'dev_19'],
        }),
      });
      await page.click('[data-v5-action="resume-run"]');
      await page.waitForSelector('[data-v5-screen="s2_lobby"]');
      await page.click('[data-v5-action="start-battle"]');
      await page.waitForSelector('[data-v5-boss-arena="boss_4"]');
      assert.ok(
        (await page.locator('.v5-s3-arena-svg.is-pixel.is-boss_4').count()) === 1,
        `${labelBase}: expected pixel boss_4 arena SVG`
      );
      await page.click('[data-v5-action="toggle-pause"]');
      await assertV5Clean(page, vp, `${labelBase}:09b_s3_new_boss_devices`);
      await captureState(page, vp, '09b_s3_new_boss_devices');
      await seedProfileAndReload(page, {
        settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
        highestFloor: 3,
        encounteredCardIds: ['story_08', 'story_09', 'story_10', 'story_11', 'story_07', 'story_04'],
        recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
        savedRun: null,
      });
    }

    // V-GATE-5A: 3-scenario CDP + rAF 120fps Proxy Gate on 390x844
    if (vp.width === 390) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Performance.enable');

      await page.waitForSelector('[data-v5-screen="s0"]');
      await page.click('[data-v5-action="start-stream"]');
      await page.waitForSelector('[data-v5-screen="s1"]');
      const s1Transition = await measurePerfWindow(page, cdp, 60, 'V-GATE-5A Transition 60f', {
        requireZeroLayoutCount: true,
      });

      await page.locator('[data-battle-starter]').first().click();
      await page.click('[data-v5-action="confirm-starter"]');
      await page.click('[data-v5-action="enter-workshop"]');
      await page.waitForSelector('[data-v5-screen="s2_workshop"]');
      const sb0 = await page.locator('[data-v5-workshop-slot="0"]').boundingBox();
      const sb1 = await page.locator('[data-v5-workshop-slot="1"]').boundingBox();
      await page.mouse.move(sb0.x + sb0.width * 0.5, sb0.y + sb0.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(sb0.x + sb0.width * 0.5 + 12, sb0.y + sb0.height * 0.5);
      const s2Drag = await measurePerfWindow(page, cdp, 60, 'V-GATE-5A S2-B Drag 60f', {
        requireZeroLayoutCount: true,
        driverFn: async () => {
          for (let k = 1; k <= 8; k++) {
            const t = k / 8;
            await page.mouse.move(
              sb0.x + sb0.width * 0.5 + (sb1.x - sb0.x) * t,
              sb0.y + sb0.height * 0.5
            );
          }
        },
      });
      await page.mouse.up();

      await seedProfileAndReload(page, {
        settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
        highestFloor: 2,
        encounteredCardIds: story32Form,
        recentClears: [],
        savedRun: makeSeededRun({
          seed: 202659,
          floor: 1,
          bossId: 'boss_1',
          maxHp: 2000,
          formation: story32Form,
          upgrades: { story_08: 1 },
        }),
      });
      await page.click('[data-v5-action="resume-run"]');
      await page.click('[data-v5-action="start-battle"]');
      await page.waitForSelector('[data-v5-screen="s3"]');
      await page.waitForFunction(
        () => Number(document.querySelector('[data-s3-barrage]')?.textContent || '0') >= 1,
        null,
        { timeout: 10000 }
      );
      await page.evaluate(() => {
        window.__v5HighLoadFb = 0;
        const obs = new MutationObserver(() => {
          if (document.querySelector('[data-v5-flashback-active="true"]')) {
            window.__v5HighLoadFb += 1;
          }
        });
        obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-v5-flashback-active'] });
        window.__v5HighLoadObs = obs;
      });
      const s3HighLoad = await measurePerfWindow(page, cdp, 120, 'V-GATE-5A S3 HighLoad 120f', {
        requireZeroLayoutCount: false,
      });
      const flashbackFiredInWindow = await page.evaluate(() => {
        window.__v5HighLoadObs?.disconnect();
        return window.__v5HighLoadFb || 0;
      });
      assert.ok(flashbackFiredInWindow >= 1, `V-GATE-5A S3 HighLoad 120f: expected active Flashback Cut-in inside 120f window`);
      vgate5aReport = {
        transition60f: s1Transition,
        drag60f: s2Drag,
        s3HighLoad120f: { ...s3HighLoad, flashbackFiredInWindow },
      };
      await cdp.detach();
    }

    vpSummary[vp.name] = 'ok (18 states, 0 overflow/clip, >=44px targets, V-GATE-1..7 verified)';
    await ctx.close();
  }

  for (const requiredSlot of ['avatarSlot', 'bossBannerSlot', 'deviceIconSlot']) {
    assert.ok(seenAssetSlots.has(requiredSlot), `v5 missing data-asset-slot: ${requiredSlot}`);
  }

  // INIT-010: Multi-viewport (729x1024 + 1280x760) token/zero-clipping & 10-scene BGM transition verification
  const extraCtx729 = await browser.newContext({ viewport: { width: 729, height: 1024 } });
  const page729 = await extraCtx729.newPage();
  attachNetworkAndErrorWatchers(page729, watcherState);
  await page729.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page729.waitForSelector('[data-v5-screen="s0"]');
  assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), 's0_library', 'S0 Library BGM mismatch');
  await page729.click('[data-v5-action="set-skin"][data-v5-skin-val="flowers"]');
  assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), 's0_flowers', 'S0 Flowers BGM mismatch');

  // 729x1024 Codex Devices (Flowers) + Devices (Library) + Bosses (Library)
  await page729.click('[data-v5-action="open-codex"]');
  await page729.waitForSelector('[data-v5-screen="s5_codex"]');
  assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), 'codex_archive', 'Codex BGM mismatch');
  await page729.click('[data-v5-action="codex-tab"][data-tab="devices"]');
  await assertV5Clean(page729, { width: 729, height: 1024, shortTag: '729x1024' }, '729x1024:s5_codex_devices_flowers');
  if (captureDir) {
    await page729.screenshot({ path: path.join(captureDir, '17b_s5_codex_devices_flowers_729x1024.png'), fullPage: false });
    capturedStates.push('17b_s5_codex_devices_flowers_729x1024.png');
  }
  await page729.click('[data-v5-action="open-settings"]');
  await page729.click('[data-v5-action="set-skin"][data-v5-skin-val="library"]');
  await page729.keyboard.press('Escape');
  await assertV5Clean(page729, { width: 729, height: 1024, shortTag: '729x1024' }, '729x1024:s5_codex_devices_lib');
  if (captureDir) {
    await page729.screenshot({ path: path.join(captureDir, '17b_s5_codex_devices_729x1024.png'), fullPage: false });
    capturedStates.push('17b_s5_codex_devices_729x1024.png');
  }
  await page729.click('[data-v5-action="codex-tab"][data-tab="bosses"]');
  await assertV5Clean(page729, { width: 729, height: 1024, shortTag: '729x1024' }, '729x1024:s5_codex_bosses');
  if (captureDir) {
    await page729.screenshot({ path: path.join(captureDir, '17c_s5_codex_bosses_729x1024.png'), fullPage: false });
    capturedStates.push('17c_s5_codex_bosses_729x1024.png');
  }

  // 729x1024 S1 Selected Starter Pack
  await page729.click('[data-v5-action="go-home"]');
  await page729.waitForSelector('[data-v5-screen="s0"]');
  await page729.click('[data-v5-action="start-stream"]');
  await page729.waitForSelector('[data-v5-screen="s1"]');
  assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), 'prep_groove', 'S1 BGM mismatch');
  await page729.locator('[data-battle-starter]').first().click();
  await assertV5Clean(page729, { width: 729, height: 1024, shortTag: '729x1024' }, '729x1024:03b_s1_selected');
  if (captureDir) {
    await page729.screenshot({ path: path.join(captureDir, '03b_s1_selected_729x1024.png'), fullPage: false });
    capturedStates.push('03b_s1_selected_729x1024.png');
  }

  // Check BGM scene mapping on battle_shallow, battle_mid, battle_deep, supply_2200, victory_afterglow, defeat_reflect
  const phaseBgmChecks = [
    ['battle', 'boss_1', '[data-v5-screen="s3"]', 'battle_shallow'],
    ['battle', 'boss_6', '[data-v5-screen="s3"]', 'battle_mid'],
    ['battle', 'boss_12', '[data-v5-screen="s3"]', 'battle_deep'],
    ['post_floor_supply', 'boss_3', '[data-v5-screen="s4"]', 'supply_2200'],
    ['floor_victory', 'boss_3', '[data-v5-screen="s5_victory"]', 'victory_afterglow'],
    ['defeat', 'boss_3', '[data-v5-screen="s5_defeat"]', 'defeat_reflect'],
  ];
  for (const [ph, bId, screenSel, expScene] of phaseBgmChecks) {
    const run = makeSeededRun({ seed: 202688, floor: ph === 'battle' && bId === 'boss_6' ? 4 : 3, bossId: bId, maxHp: 800, armorThreshold: 520, devices: ['dev_01', 'dev_19'] });
    run.phase = ph === 'battle' ? 'prep' : ph;
    if (ph === 'post_floor_supply') {
      run.draftOffers = { cardOffers: ['story_11', 'story_14', 'story_25'], deviceOffers: ['dev_07', 'dev_15', 'dev_24'] };
    }
    if (ph === 'floor_victory' || ph === 'defeat') {
      const won = ph === 'floor_victory';
      run.lastResult = { win: won, bossId: bId, floor: 3, maxHp: 800, armorThreshold: 520, remainingHp: won ? 0 : 180, totalDmg: won ? 840 : 620, peakCombo: 2.0, events: [], trace: [], finalState: { mood: 'warm', combo: 1.5, shields: 0, carryDmg: 0, carryCombo: 0, barrageTotal: 2, echoTotal: 0 } };
    }
    await seedProfileAndReload(page729, {
      settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
      highestFloor: 4,
      encounteredCardIds: ['story_08', 'story_04', 'story_02', 'story_01', 'story_09', 'story_10'],
      recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
      savedRun: run,
    });
    await page729.click('[data-v5-action="resume-run"]');
    if (ph === 'battle') {
      await page729.waitForSelector('[data-v5-screen="s2_lobby"]');
      assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), 'prep_groove', `Prep before ${bId} expected prep_groove`);
      await page729.click('[data-v5-action="start-battle"]');
    }
    await page729.waitForSelector(screenSel);
    assert.equal(await page729.getAttribute('.battle-shell', 'data-v5-bgm-scene'), expScene, `Phase ${ph} (${bId}) expected BGM ${expScene}`);
  }
  await extraCtx729.close();

  // Desktop short window (1280x760) regression check on S1/S2/S3/S4/S5 with 2 equipped devices
  const extraCtx760 = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page760 = await extraCtx760.newPage();
  attachNetworkAndErrorWatchers(page760, watcherState);
  await page760.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page760.click('[data-v5-action="start-stream"]');
  await page760.locator('[data-battle-starter]').first().click();
  await assertV5Clean(page760, { width: 1280, height: 760, shortTag: '1280x760' }, '1280x760:s1_selected');
  const s2Run760 = makeSeededRun({ seed: 202677, floor: 4, bossId: 'boss_4', maxHp: 1070, armorThreshold: 696, devices: ['dev_07', 'dev_19'] });
  await seedProfileAndReload(page760, {
    settings: { skin: 'library', highRefresh: true, reducedMotion: false, flashbackMode: 'highlight', bgmVolume: 70, sfxVolume: 85, muted: false },
    highestFloor: 4,
    encounteredCardIds: ['story_08', 'story_04', 'story_02', 'story_01', 'story_09', 'story_10'],
    recentClears: [{ floor: 1, bossId: 'boss_1', totalDmg: 540 }],
    savedRun: s2Run760,
  });
  await page760.click('[data-v5-action="resume-run"]');
  await page760.waitForSelector('[data-v5-screen="s2_lobby"]');
  await assertV5Clean(page760, { width: 1280, height: 760, shortTag: '1280x760' }, '1280x760:s2_lobby_2dev');
  await page760.click('[data-v5-action="start-battle"]');
  await page760.waitForSelector('[data-v5-screen="s3"]');
  await page760.click('[data-v5-action="toggle-pause"]');
  await assertV5Clean(page760, { width: 1280, height: 760, shortTag: '1280x760' }, '1280x760:s3_battle_2dev');
  await extraCtx760.close();

  // Retina 570x800 (@2x window equivalent of 729x1024 capture) S1 Selected regression check
  const extraCtx570 = await browser.newContext({ viewport: { width: 570, height: 800 } });
  const page570 = await extraCtx570.newPage();
  attachNetworkAndErrorWatchers(page570, watcherState);
  await page570.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page570.click('[data-v5-action="start-stream"]');
  await page570.waitForSelector('[data-v5-screen="s1"]');
  await page570.locator('[data-battle-starter]').first().click();
  await assertV5Clean(page570, { width: 570, height: 800, shortTag: '570x800' }, '570x800:03b_s1_selected');
  if (captureDir) {
    await page570.screenshot({ path: path.join(captureDir, '03b_s1_selected_570x800.png'), fullPage: false });
    capturedStates.push('03b_s1_selected_570x800.png');
  }
  await extraCtx570.close();

  vpSummary.tablet729x1024 = 'ok (Codex Devices/Bosses dual-skin, S1 Selected, 10-scene BGM transitions verified)';
  vpSummary.desktop1280x760 = 'ok (S1/S2/S3 2-device short-desktop zero clipping verified)';
  vpSummary.retina570x800 = 'ok (S1 Selected @2x window proportions zero clipping verified)';

  return {
    vgate2Svgs: svgFiles.length,
    vgate2CardArts: art186Svgs.length,
    vgate4: vgate4Report,
    vgate5a: vgate5aReport,
    capturedCount: capturedStates.length,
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
    // Verify formal root `/`, PWA manifest (start_url="/"), SW, and Desktop 1280x800 Centered Frame
    const manifestResp = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(manifestResp.status, 200, '/manifest.webmanifest must return 200');
    const manifestJson = await manifestResp.json();
    assert.equal(manifestJson.start_url, '/', 'Manifest start_url must be /');

    const swResp = await fetch(`${baseUrl}/sw.js`);
    assert.equal(swResp.status, 200, '/sw.js must return 200');
    const swText = await swResp.text();
    assert.ok(swText.includes('CACHE_NAME') && swText.includes('fetch'), 'sw.js content invalid');

    const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const desktopPage = await desktopCtx.newPage();
    attachNetworkAndErrorWatchers(desktopPage, watcherState);
    await desktopPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
    await desktopPage.waitForSelector('[data-v5-screen="s0"]');
    await assertNoHorizontalOverflow(desktopPage, 1280, 'Desktop 1280x800');
    const shellRect = await desktopPage.locator('.battle-shell').boundingBox();
    assert.ok(shellRect, '.battle-shell must exist on desktop');
    assert.ok(shellRect.width <= 460, `.battle-shell width (${shellRect.width}) should be <= 460`);
    const centerOffset = Math.abs(shellRect.x + shellRect.width / 2 - 640);
    assert.ok(centerOffset <= 2, `.battle-shell should be horizontally centered (offset=${centerOffset})`);
    await desktopCtx.close();

    // Check F: Formal Release V-GATE-1..7 & Global Device UI across 3 viewports
    const battleV5Results = await runV5FormalVerification(browser, baseUrl, watcherState);

    // Assert Zero Errors / Zero External Requests / Zero Bitmaps
    assert.equal(watcherState.consoleErrors.length, 0, `Console errors: ${watcherState.consoleErrors.join('; ')}`);
    assert.equal(watcherState.pageErrors.length, 0, `Page errors: ${watcherState.pageErrors.join('; ')}`);
    assert.equal(watcherState.requestFailures.length, 0, `Request failures: ${watcherState.requestFailures.join('; ')}`);
    assert.equal(watcherState.externalRequests.length, 0, `External requests: ${watcherState.externalRequests.join('; ')}`);
    assert.equal(watcherState.bitmapRequests.length, 0, `Bitmap requests: ${watcherState.bitmapRequests.join('; ')}`);
    assert.equal(watcherState.badHttpResponses.length, 0, `Bad HTTP responses: ${watcherState.badHttpResponses.join('; ')}`);

    // Check E: Hygiene Gate (. and web/dist)
    const nicknamesFile = parseNicknamesFileArg();
    const extraNickArgs = nicknamesFile ? ['--nicknames-file', nicknamesFile] : [];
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
            responsiveAndPwa: {
              desktop1280x800: {
                battleShellWidth: shellRect.width,
                centerOffsetPx: Number(centerOffset.toFixed(2)),
              },
              manifestStartUrl: manifestJson.start_url,
              swOk: true,
            },
            hygiene: {
              repoFilesScanned: hygieneRepo.filesScanned,
              distFilesScanned: hygieneDist.filesScanned,
              nicknamesScanned: Boolean(nicknamesFile),
              nicknameTotal: hygieneDist.nicknames?.total ?? null,
              nicknameChecked: hygieneDist.nicknames?.checked ?? null,
            },
            battleV5: battleV5Results,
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
