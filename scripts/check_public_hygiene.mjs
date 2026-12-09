#!/usr/bin/env node
// Public-repo & build-artifact hygiene guard for 《困困夜行电台 zzZ》
// Usage:
//   node scripts/check_public_hygiene.mjs [--target <dir>] [--nicknames-file <path>]

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
let targetArg = '.';
let nicknamesFile = null;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--target' && i + 1 < args.length) {
    targetArg = args[++i];
  } else if (args[i] === '--nicknames-file' && i + 1 < args.length) {
    nicknamesFile = args[++i];
  } else if (args[i].startsWith('--target=')) {
    targetArg = args[i].slice('--target='.length);
  } else if (args[i].startsWith('--nicknames-file=')) {
    nicknamesFile = args[i].slice('--nicknames-file='.length);
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: node scripts/check_public_hygiene.mjs [--target <dir>] [--nicknames-file <path>]');
    process.exit(0);
  }
}

const targetRoot = path.resolve(targetArg);
if (!fs.existsSync(targetRoot) || !fs.statSync(targetRoot).isDirectory()) {
  console.error(`ERROR: Target directory does not exist: ${targetArg}`);
  process.exit(1);
}

// Detect whether --target points directly at a build directory (e.g., dist or web/dist)
const normTarget = targetRoot.replace(/\\/g, '/');
const isBuildTarget =
  path.basename(targetRoot) === 'dist' ||
  normTarget.endsWith('/web/dist') ||
  fs.existsSync(path.join(targetRoot, 'index.html'));

const SKIP_DIRS = new Set(['.git', 'node_modules']);

const BLACKLIST_EXACT_NAMES = new Set([
  'AGENTS.md',
  'CLAUDE.md',
  'fan_nicknames.json',
  'asr_lore_lexicon.json',
  'vtuber_names_glossary.json',
  'hotwords.json',
  'joi-outfits-preview.png',
]);

const BLACKLIST_PATH_PREFIXES = [
  'data/transcripts',
  'data/danmaku',
  'data/askbox',
  'data/reference',
  'sim/snapshots',
];

const BLACKLIST_MEDIA_EXTS = new Set(['.m4a', '.mp3', '.wav', '.mp4']);

// Construct host-path regexes dynamically so this script does not contain literal host-path strings.
const ABS_UNIX_PATH_RE = new RegExp('/(?:' + 'home|Users)/[A-Za-z0-9._-]+', 'g');
const ABS_WIN_PATH_RE = new RegExp('C:' + '\\\\\\\\Users\\\\\\\\[A-Za-z0-9._-]+', 'gi');

// Privacy & legacy term lists (privacy terms encoded via Unicode escapes to avoid raw literals)
const FORBIDDEN_PRIVACY_TERMS = [
  '\u5468\u946b',
  '\u5e7f\u5dde\u4e2d\u533b\u836f\u5927\u5b66',
  '\u4e00\u767e\u96f6\u4e8c\u5468\u5e74\u6821\u5e86',
  '102\u5468\u5e74\u6821\u5e86',
];

const FORBIDDEN_LEGACY_TERMS = [
  '\u884c\u52a8\u70b9',
  '\u62bd 2 \u5f20',
  '\u62bd2\u5f20',
  '\u95ea\u907f\u7387',
  'Boss \u653b\u51fb\u529b',
  'Boss\u653b\u51fb\u529b',
  '\u8df3\u8fc7 Boss \u672c\u56de\u5408\u5927\u62db',
  '\u7cbe\u529b\u4e0a\u9650',
];

// Explicitly documented <=2-char ordinary Chinese word whitelist.
// Only generic everyday words in this set may be excluded from <=2-char nickname matching.
const ORDINARY_SHORT_CHINESE_WHITELIST = new Set([
  '晚安',
  '哈哈',
  '好的',
  '加油',
  '开心',
  '快乐',
  '可爱',
  '谢谢',
  '辛苦',
  '喜欢',
  '睡觉',
  '大家',
]);

const TEXT_EXTS = new Set([
  '.md', '.txt', '.json', '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.html', '.css', '.scss', '.svg', '.yml', '.yaml', '.xml', '.csv', '.py', '.sh',
]);

function isLikelyTextFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (TEXT_EXTS.has(ext)) return true;
  const base = path.basename(filePath);
  return base === '.gitignore' || base === 'LICENSE';
}

function isProtectedContentPath(relNorm) {
  if (isBuildTarget) return true;
  return (
    relNorm.startsWith('data/curated/') ||
    relNorm.startsWith('web/') ||
    relNorm.startsWith('dist/')
  );
}

function isExemptFromTermScan(relNorm) {
  if (isProtectedContentPath(relNorm)) return false;
  return relNorm === 'docs/GDD_v3.0.md' || relNorm === 'scripts/check_public_hygiene.mjs';
}

const failures = [];
let filesScanned = 0;

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    const relNorm = path.relative(targetRoot, full).replace(/\\/g, '/');

    if (BLACKLIST_EXACT_NAMES.has(ent.name)) {
      failures.push({ rule: 'BLACKLIST_NAME', path: relNorm, detail: `Forbidden filename: ${ent.name}` });
    }
    for (const prefix of BLACKLIST_PATH_PREFIXES) {
      if (relNorm === prefix || relNorm.startsWith(`${prefix}/`)) {
        failures.push({ rule: 'BLACKLIST_PATH', path: relNorm, detail: `Forbidden path prefix: ${prefix}` });
      }
    }

    if (ent.isDirectory()) {
      walk(full);
      continue;
    }

    const ext = path.extname(ent.name).toLowerCase();
    if (BLACKLIST_MEDIA_EXTS.has(ext)) {
      failures.push({ rule: 'BLACKLIST_MEDIA', path: relNorm, detail: `Forbidden media file extension: ${ext}` });
      continue;
    }

    if (!isLikelyTextFile(full)) continue;
    filesScanned += 1;

    const text = fs.readFileSync(full, 'utf8');

    // (b) Absolute host paths across all repo source/docs/dist
    ABS_UNIX_PATH_RE.lastIndex = 0;
    ABS_WIN_PATH_RE.lastIndex = 0;
    if (ABS_UNIX_PATH_RE.test(text) || ABS_WIN_PATH_RE.test(text)) {
      failures.push({ rule: 'ABSOLUTE_HOST_PATH', path: relNorm, detail: 'Contains absolute host path' });
    }

    // (c) Privacy & legacy terms inside data/curated/, web/, dist/ (or build target)
    if (isProtectedContentPath(relNorm)) {
      for (const term of FORBIDDEN_PRIVACY_TERMS) {
        if (text.includes(term)) {
          failures.push({ rule: 'FORBIDDEN_PRIVACY_TERM', path: relNorm, detail: 'Matched forbidden privacy term' });
        }
      }
      for (const term of FORBIDDEN_LEGACY_TERMS) {
        if (text.includes(term)) {
          failures.push({ rule: 'FORBIDDEN_LEGACY_TERM', path: relNorm, detail: `Matched legacy term: ${term}` });
        }
      }
    } else if (!isExemptFromTermScan(relNorm)) {
      for (const term of FORBIDDEN_PRIVACY_TERMS) {
        if (text.includes(term)) {
          failures.push({ rule: 'FORBIDDEN_PRIVACY_TERM', path: relNorm, detail: 'Matched forbidden privacy term' });
        }
      }
    }
  }
}

walk(targetRoot);

// (d) Optional 411-nickname scan
let nicknameTotal = 0;
let nicknameChecked = 0;
let whitelistedShortMatched = [];

if (nicknamesFile) {
  const nickPath = path.resolve(nicknamesFile);
  if (!fs.existsSync(nickPath)) {
    console.error(`ERROR: Nicknames file not found: ${nicknamesFile}`);
    process.exit(1);
  }
  const rawNickJson = JSON.parse(fs.readFileSync(nickPath, 'utf8'));
  const rawList = Array.isArray(rawNickJson?.nicknames) ? rawNickJson.nicknames : [];
  nicknameTotal = rawList.length;

  const activeNicknames = [];
  const whitelistedSeen = new Set();
  for (const item of rawList) {
    const n = String(item || '').trim();
    if (!n) continue;
    if (n.length <= 2 && ORDINARY_SHORT_CHINESE_WHITELIST.has(n)) {
      whitelistedSeen.add(n);
      continue;
    }
    activeNicknames.push(n);
  }
  whitelistedShortMatched = Array.from(whitelistedSeen);
  nicknameChecked = activeNicknames.length;

  const scanFilesForNicknames = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (SKIP_DIRS.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      const relNorm = path.relative(targetRoot, full).replace(/\\/g, '/');
      if (ent.isDirectory()) {
        scanFilesForNicknames(full);
        continue;
      }
      if (!isLikelyTextFile(full)) continue;
      const shouldScan = isBuildTarget ? true : relNorm.startsWith('data/curated/') || relNorm.startsWith('web/') || relNorm.startsWith('dist/');
      if (!shouldScan) continue;

      const content = fs.readFileSync(full, 'utf8');
      let hitCount = 0;
      for (const nick of activeNicknames) {
        if (content.includes(nick)) hitCount += 1;
      }
      if (hitCount > 0) {
        let fieldInfo = 'text';
        if (relNorm.endsWith('.json')) {
          try {
            const parsed = JSON.parse(content);
            const matchedFields = [];
            const inspectNode = (node, p) => {
              if (typeof node === 'string') {
                for (const nick of activeNicknames) {
                  if (node.includes(nick)) {
                    matchedFields.push(p);
                    break;
                  }
                }
              } else if (Array.isArray(node)) {
                for (let idx = 0; idx < node.length; idx++) inspectNode(node[idx], `${p}[${idx}]`);
              } else if (node && typeof node === 'object') {
                for (const [k, v] of Object.entries(node)) inspectNode(v, p ? `${p}.${k}` : k);
              }
            };
            inspectNode(parsed, '');
            if (matchedFields.length > 0) fieldInfo = matchedFields.slice(0, 10).join(', ');
          } catch {
            // Non-JSON or malformed JSON falls back to generic fieldInfo
          }
        }
        failures.push({
          rule: 'NICKNAME_LEAK',
          path: relNorm,
          detail: `Detected ${hitCount} nickname match(es) in ${fieldInfo} (raw values redacted)`,
        });
      }
    }
  };

  scanFilesForNicknames(targetRoot);
}

console.log(
  JSON.stringify(
    {
      ok: failures.length === 0,
      target: targetArg,
      isBuildTarget,
      filesScanned,
      nicknames: nicknamesFile
        ? {
            total: nicknameTotal,
            checked: nicknameChecked,
            whitelistedShortWords: whitelistedShortMatched,
          }
        : null,
      failureCount: failures.length,
      failures,
    },
    null,
    2
  )
);

if (failures.length > 0) {
  process.exit(1);
}
