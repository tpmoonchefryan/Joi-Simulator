import type { CardInstance } from '../lib/simBridge';
import type { ActiveRunState, CuratedQuote, SaveEnvelopeV1 } from '../types/game';
import { escapeHtml } from '../assets/assetRegistry';
import {
  CURATED_QUOTES,
  DISCLAIMER_NOTE,
  PACK_VERSION,
  QUOTE_BY_ID,
} from '../lib/contentCatalog';
import { buildQuoteErrorReport, getBilibiliJumpInfo } from '../lib/quoteCompliance';
import { encodeSaveCode } from '../lib/saveSystem';
import { renderCardHtml } from './cardView';

export function renderBilibiliComplianceBlock(
  quote: CuratedQuote | null | undefined,
  displayedText: string
): string {
  if (!quote) {
    return `<div class="muted">改编台词无原话切片条目。</div>`;
  }
  const jump = getBilibiliJumpInfo(quote);
  if (jump.allowed) {
    return `
      <div style="display:flex;flex-direction:column;gap:6px;">
        <div class="hud-row">
          <a class="btn btn-sm btn-primary" href="${escapeHtml(jump.url)}" target="_blank" rel="noopener noreferrer">📺 空降 B站原切片</a>
          <button type="button" class="btn btn-sm btn-danger" data-action="open-error-report" data-quote-id="${escapeHtml(quote.quote_id)}" data-display-text="${escapeHtml(displayedText)}">报错 (O6)</button>
        </div>
        <details class="muted">
          <summary style="cursor:pointer;">无法外链跳转？展开手动定位信息</summary>
          <div style="margin-top:4px;">${escapeHtml(jump.manualHint)}</div>
        </details>
      </div>
    `;
  }

  return `
    <div style="display:flex;flex-direction:column;gap:6px;">
      <div class="notice-box warn">🔒 提问箱投稿回应保护（${escapeHtml(jump.reason)}）：仅保留纯文本考据，不提供 B 站跳转与 BV 号/时间戳。</div>
      <div>
        <button type="button" class="btn btn-sm btn-danger" data-action="open-error-report" data-quote-id="${escapeHtml(quote.quote_id)}" data-display-text="${escapeHtml(displayedText)}">报错 (O6)</button>
      </div>
    </div>
  `;
}

export function renderCodexScreen(params: {
  unlockedQuoteIds: string[];
  filterMode: 'unlocked' | 'all';
  searchQuery: string;
}): string {
  const { unlockedQuoteIds, filterMode, searchQuery } = params;
  const unlockedSet = new Set(unlockedQuoteIds);
  const qLower = searchQuery.trim().toLowerCase();

  const items = CURATED_QUOTES.filter((q) => {
    if (filterMode === 'unlocked' && !unlockedSet.has(q.quote_id)) return false;
    if (qLower) {
      return (
        q.verbatim_quote.toLowerCase().includes(qLower) ||
        q.quote_id.toLowerCase().includes(qLower) ||
        (q.topic_tag || '').toLowerCase().includes(qLower)
      );
    }
    return true;
  });

  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">📚 原话考据图鉴</h2>
          <div class="panel-sub">已解锁 ${unlockedQuoteIds.length} / ${CURATED_QUOTES.length} 条（抽卡与真假题自动收录）</div>
        </div>
        <button type="button" class="btn btn-sm btn-secondary" data-action="close-codex">返回</button>
      </div>

      <div class="notice-box warn">
        ${escapeHtml(DISCLAIMER_NOTE)} · 本图鉴仅收录经 4-Pass 精校与四态门禁校验的原话片段。
      </div>

      <div class="seed-row">
        <input type="text" class="input" id="codex-search-input" value="${escapeHtml(searchQuery)}" placeholder="搜索原话文本或 quote_id..." />
        <button type="button" class="btn btn-sm ${filterMode === 'unlocked' ? 'btn-primary' : 'btn-ghost'}" data-action="codex-filter" data-mode="unlocked">已解锁</button>
        <button type="button" class="btn btn-sm ${filterMode === 'all' ? 'btn-primary' : 'btn-ghost'}" data-action="codex-filter" data-mode="all">全部</button>
      </div>
    </div>

    ${
      items.length === 0
        ? `<div class="panel"><div class="muted">暂无匹配的已解锁原话。可在周一选卡、提问箱真假题中不断解锁！</div></div>`
        : items
            .map((q) => {
              const isUnlocked = unlockedSet.has(q.quote_id);
              return `
                <div class="panel">
                  <div class="hud-row">
                    <span class="mini-pill">${escapeHtml(q.quote_id)} · ${escapeHtml(q.quote_tier)}</span>
                    <span class="mini-pill">${isUnlocked ? '已解锁' : '未解锁预览'} · ${escapeHtml(q.episode_date || '')}</span>
                  </div>
                  <div style="font-size:13px;font-weight:600;">“${escapeHtml(q.verbatim_quote)}”</div>
                  ${
                    q.danmaku_sample && q.danmaku_sample.length > 0
                      ? `<div class="muted">切片弹幕：${escapeHtml(q.danmaku_sample.slice(0, 4).join(' / '))}</div>`
                      : ''
                  }
                  ${renderBilibiliComplianceBlock(q, q.verbatim_quote)}
                </div>
              `;
            })
            .join('')
    }
  `;
}

export function renderErrorReportModal(params: {
  quoteId: string;
  displayedText: string;
  userNote: string;
  copied: boolean;
}): string {
  const quote = QUOTE_BY_ID[params.quoteId] || {
    quote_id: params.quoteId,
    quote_tier: 'verbatim',
    askbox_state: 'unknown',
    allow_bilibili_jump: false,
  };
  const payload = buildQuoteErrorReport({
    quote,
    packVersion: PACK_VERSION,
    displayedText: params.displayedText,
    userNote: params.userNote,
  });
  const jsonText = JSON.stringify(payload, null, 2);

  return `
    <div class="modal-backdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="O6 一键原话报错">
        <div class="panel-header">
          <h3 class="panel-title">🚩 原话报错单 (O6 质量闭环)</h3>
          <button type="button" class="icon-btn" data-action="close-modal">关闭</button>
        </div>
        <div class="muted">${escapeHtml(DISCLAIMER_NOTE)} · 请复制或下载下方结构化报错单反馈给作者（若属提问箱受保护条目已自动剥离 BV 号与时间戳）。</div>
        <textarea id="error-report-note" class="input" rows="2" placeholder="可选补充说明（如：字词识别误差 / 断句偏早）">${escapeHtml(params.userNote)}</textarea>
        <pre class="report-pre">${escapeHtml(jsonText)}</pre>
        <div class="hud-row">
          <button type="button" class="btn btn-primary btn-block" data-action="copy-error-report">${params.copied ? '已复制 JSON ✓' : '复制报错 JSON'}</button>
          <button type="button" class="btn btn-secondary btn-block" data-action="download-error-report">下载 .json</button>
        </div>
      </div>
    </div>
  `;
}

export function renderQuoteDetailModal(params: {
  quoteId: string;
  displayedText: string;
}): string {
  const q = QUOTE_BY_ID[params.quoteId];
  return `
    <div class="modal-backdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="原话出处与报错">
        <div class="panel-header">
          <h3 class="panel-title">📜 原话出处核验</h3>
          <button type="button" class="icon-btn" data-action="close-modal">关闭</button>
        </div>
        <div class="notice-box warn">${escapeHtml(DISCLAIMER_NOTE)}</div>
        <div class="card-quote">“${escapeHtml(q?.verbatim_quote || params.displayedText)}”</div>
        ${
          q
            ? `<div class="muted">编号：${escapeHtml(q.quote_id)} · 录播日期：${escapeHtml(q.episode_date || '未知')}</div>`
            : ''
        }
        ${renderBilibiliComplianceBlock(q, params.displayedText)}
      </div>
    </div>
  `;
}

export function renderSaveModal(params: {
  save: SaveEnvelopeV1;
  importText: string;
  feedbackMsg: string | null;
}): string {
  const code = encodeSaveCode(params.save);
  return `
    <div class="modal-backdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="本地存档与导入导出">
        <div class="panel-header">
          <h3 class="panel-title">💾 存档管理（零后端纯本地）</h3>
          <button type="button" class="icon-btn" data-action="close-modal">关闭</button>
        </div>

        <div class="notice-box warn">
          ⚠️ <strong>iOS Safari 缓存清理提醒</strong>：iOS Safari 若连续 7 天未打开可能自动回收 localStorage。建议每次通关或关键节点后复制存档码或导出 <code>.json</code> 文件备份！
        </div>

        <div>
          <div class="muted" style="margin-bottom:4px;">当前存档码（Base64URL 无损导出进行中对局 + 图鉴 + 战绩）：</div>
          <textarea class="input" readonly rows="3" id="save-code-export">${escapeHtml(code)}</textarea>
        </div>

        <div class="hud-row">
          <button type="button" class="btn btn-primary btn-block" data-action="copy-save-code">复制存档码</button>
          <button type="button" class="btn btn-secondary btn-block" data-action="download-save-json">导出 .json</button>
        </div>

        <hr style="border:none;border-top:1px solid var(--border-subtle);width:100%;" />

        <div>
          <div class="muted" style="margin-bottom:4px;">导入存档码或 JSON：</div>
          <textarea class="input" rows="3" id="save-code-import" placeholder="粘贴 Base64URL 存档码或 JSON 内容...">${escapeHtml(params.importText)}</textarea>
        </div>

        <div class="hud-row">
          <button type="button" class="btn btn-amber btn-block" data-action="import-save-code">从文本框恢复存档</button>
          <label class="btn btn-ghost btn-block" style="cursor:pointer;">
            选择 .json 文件
            <input type="file" accept=".json,application/json" id="save-file-input" style="display:none;" />
          </label>
        </div>

        ${params.feedbackMsg ? `<div class="notice-box">${escapeHtml(params.feedbackMsg)}</div>` : ''}

        ${
          params.save.runHistory.length > 0
            ? `<div>
                 <div class="muted" style="margin-bottom:4px;">最近历史战绩（${params.save.runHistory.length} 局）：</div>
                 <div style="display:flex;flex-direction:column;gap:4px;">
                   ${params.save.runHistory
                     .slice(-4)
                     .reverse()
                     .map(
                       (h) =>
                         `<div class="mini-pill">${h.outcome === 'win' ? '🏆 通关' : `💀 W${h.weekReached}`} · Seed ${escapeHtml(h.runSeed)} · HP ${h.hpEnd}</div>`
                     )
                     .join('')}
                 </div>
               </div>`
            : ''
        }
      </div>
    </div>
  `;
}

export function renderSlot5ExpandModal(_run: ActiveRunState, offer: CardInstance[]): string {
  return `
    <div class="modal-backdrop">
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="扩充第 5 节目槽">
        <div class="panel-header">
          <h3 class="panel-title">✨ 第 5 槽原子补位（3选1 · 必选 1 张）</h3>
        </div>
        <div class="notice-box">
          已扣除 24🔥 并开启第 5 节目槽。此环节固定 3 选 1（不受提问箱专场影响），不可跳过，请选择 1 张直接填入 5 号槽！
        </div>
        <div class="slot-grid">
          ${offer
            .map((card, idx) =>
              renderCardHtml({
                card,
                compactQuote: true,
                footerHtml: `<button type="button" class="btn btn-primary btn-block" data-action="pick-slot5-card" data-idx="${idx}">填入第 5 槽</button>`,
              })
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}
