import type { CardInstance } from '../lib/simBridge';
import {
  escapeHtml,
  renderCardFrameAttrs,
  renderRouteBadgeSlot,
} from '../assets/assetRegistry';
import {
  CARD_INFO_BY_ID,
  RARITY_LABEL,
  describeCardEffects,
  getCardDisplayStats,
} from '../lib/contentCatalog';

export function renderLvPips(level: number): string {
  return `
    <span class="lv-pips" title="强化等级 Lv${level}">
      <span class="lv-dot ${level >= 1 ? 'on' : ''}"></span>
      <span class="lv-dot ${level >= 2 ? 'on' : ''}"></span>
      <span>Lv${level}</span>
    </span>
  `;
}

export function renderCardHtml(params: {
  card: CardInstance;
  slotIdx?: number;
  pEffPreview?: number;
  pEffNotes?: string[];
  isSelected?: boolean;
  isPityInjected?: boolean;
  compactQuote?: boolean;
  footerHtml?: string;
  clickAttr?: string;
}): string {
  const {
    card,
    slotIdx,
    pEffPreview,
    pEffNotes = [],
    isSelected = false,
    isPityInjected = false,
    compactQuote = false,
    footerHtml = '',
    clickAttr = '',
  } = params;

  const info = CARD_INFO_BY_ID[card.id];
  const name = info?.name || card.id;
  const hostingMove = info?.hosting_move || '主持';
  const line = info?.line || '';
  const quoteTier = info?.quote_tier || 'adapted';
  const quoteId = info && 'quote_id' in info ? info.quote_id : null;
  const sourceLabel = info && 'source_label' in info ? info.source_label : null;
  const episodeDate = info && 'episode_date' in info ? info.episode_date : null;
  const hms = info && 'hms' in info ? info.hms : null;

  const stats = getCardDisplayStats(card);
  const effects = describeCardEffects(card);
  const frameAttrs = renderCardFrameAttrs({
    route: card.route,
    rarity: card.rarity,
    level: card.upgrade_level,
    isEndgame: card.is_endgame,
  });

  return `
    <div class="card-box ${isSelected ? 'is-selected' : ''}" ${frameAttrs} ${clickAttr}>
      <div class="card-top">
        <div class="card-title-wrap">
          <div class="card-name">
            ${slotIdx !== undefined ? `<span class="mini-pill">#${slotIdx + 1}</span> ` : ''}${escapeHtml(name)}
          </div>
          <div class="card-pills">
            ${renderRouteBadgeSlot(card.route)}
            <span class="mini-pill rarity-${escapeHtml(card.rarity)}">${escapeHtml(RARITY_LABEL[card.rarity] || card.rarity)}</span>
            <span class="mini-pill">${escapeHtml(hostingMove)}</span>
            ${card.is_endgame ? `<span class="mini-pill rarity-epic">终局核心</span>` : ''}
            ${isPityInjected ? `<span class="mini-pill pity-pill">路线共鸣保底</span>` : ''}
          </div>
        </div>
        ${renderLvPips(card.upgrade_level)}
      </div>

      <div class="card-stats-row">
        <span class="stat-chip">基础概率 ${stats.prob}%</span>
        <span class="stat-chip">主解压 ${stats.relief}</span>
        ${
          pEffPreview !== undefined
            ? `<span class="stat-chip ${pEffPreview > 100 ? 'peff-over' : ''}">有效概率 P_eff ${pEffPreview}%${pEffPreview > 100 ? ' (溢出)' : ''}</span>`
            : ''
        }
        <span class="mini-pill">${card.upgrade_mode === 'cold_safe' ? '冷场专精强化' : '标准强化'}</span>
      </div>

      ${pEffNotes.length > 0 ? `<div class="muted">条件修正：${escapeHtml(pEffNotes.join(' · '))}</div>` : ''}

      <ul class="card-effects">
        ${effects.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}
      </ul>

      ${
        line
          ? `<div class="card-quote">
               <div>“${escapeHtml(line)}”</div>
               <div class="muted" style="margin-top:3px;display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                 <span>${quoteTier === 'verbatim' ? `原话 ${escapeHtml(episodeDate || '')} ${escapeHtml(hms || '')}` : escapeHtml(sourceLabel || '改编取材')}</span>
                 ${
                   quoteId && !compactQuote
                     ? `<button type="button" class="icon-btn" data-action="open-quote-detail" data-quote-id="${escapeHtml(quoteId)}" data-display-text="${escapeHtml(line)}">出处 / 报错</button>`
                     : ''
                 }
               </div>
             </div>`
          : ''
      }

      ${footerHtml ? `<div class="card-actions">${footerHtml}</div>` : ''}
    </div>
  `;
}
