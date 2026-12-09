import type { DayEventRecord, DayLog, SimWeekResult } from '../lib/simBridge';
import type { ActiveRunState } from '../types/game';
import { escapeHtml } from '../assets/assetRegistry';
import { CARD_INFO_BY_ID } from '../lib/contentCatalog';
import { DAY_NAMES } from '../lib/gameEngine';

export interface FlatReplayItem {
  day: number;
  event: DayEventRecord;
}

export function flattenReplayEvents(result: SimWeekResult): FlatReplayItem[] {
  const items: FlatReplayItem[] = [];
  for (const log of result.stats.dayLogs) {
    if (!log.events) continue;
    for (const ev of log.events) {
      items.push({ day: log.day, event: ev });
    }
  }
  return items;
}

function cardName(cardId?: string): string {
  if (!cardId) return '';
  return CARD_INFO_BY_ID[cardId]?.name || cardId;
}

function formatBreakdown(b?: Record<string, number> | null): string {
  if (!b) return '';
  const parts = [`基础${b.baseProb}%`];
  if (b.upgradeProb) parts.push(`强化+${b.upgradeProb}%`);
  if (b.rightBuffFamily) {
    parts.push(`右邻+${b.rightBuffFamily}%${b.rightBuffFamily > 90 ? `(封顶${b.cappedRightBuff}%)` : ''}`);
  }
  if (b.allProbBuff) parts.push(`全右侧+${b.allProbBuff}%`);
  if (b.deviceProb) parts.push(`设备+${b.deviceProb}%`);
  if (b.editionProb) parts.push(`场次${b.editionProb}%`);
  if (b.bossProb) parts.push(`Boss${b.bossProb}%`);
  if (b.tagProb) parts.push(`词条${b.tagProb}%`);
  return parts.join(' + ');
}

export function renderReplayEventItem(item: FlatReplayItem): string {
  const ev = item.event;
  const dayLabel = DAY_NAMES[item.day - 1] || `Day ${item.day}`;
  const slotLabel = ev.slotIdx !== undefined ? `${ev.slotIdx + 1}号槽「${escapeHtml(cardName(ev.cardId))}」` : '';

  if (ev.step === 'slot_scan') {
    const cls = ev.outcome === 'cold' ? 'ev-cold' : 'ev-hit';
    const outcomeText =
      ev.outcome === 'cold'
        ? '❄️ 主扫描冷场（锁定本槽冷场）'
        : ev.outcome === 'dev02_compress'
          ? `🔇 静音弹幕池压缩为 1 段高倍率主触发`
          : ev.outcome === 'overflow'
            ? `⚡ 溢出连发 ×${ev.mainCount} 次主触发`
            : '✅ 主扫描命中';
    const rollInfo =
      ev.roll !== null && ev.roll !== undefined
        ? `骰点 ${ev.roll} vs ${ev.pEff}%`
        : `保底段数 ${ev.mainCount}`;
    return `
      <div class="event-item ${cls}">
        <div><strong>[${dayLabel}] ${slotLabel}</strong> · ${outcomeText}</div>
        <div class="muted">P_eff=${ev.pEff}%（${escapeHtml(formatBreakdown(ev.pBreakdown))}）· ${rollInfo}</div>
      </div>
    `;
  }

  if (ev.step === 'cold_proc') {
    const devNotes: string[] = [];
    if (ev.dev01RightBuff) devNotes.push(`直连麦赋予右邻 +${ev.dev01RightBuff}%`);
    if (ev.dev05Event) {
      const d5 = ev.dev05Event as Record<string, number | string>;
      if (d5.pendingCritBonus) devNotes.push(`罐头笑声暴击印记 +${d5.pendingCritBonus}%`);
      if (d5.barrageDealt) devNotes.push(`罐头弹幕 +${d5.barrageDealt}`);
    }
    const reliefNum = typeof ev.relief === 'number' ? ev.relief.toFixed(1) : '0';
    return `
      <div class="event-item ev-cold">
        <div><strong>[${dayLabel}] 冷场响应 · ${slotLabel}</strong> → 冷场解压 +${reliefNum}（当日第 ${ev.roundColdSlots} 冷场槽）</div>
        ${devNotes.length > 0 ? `<div class="muted">${escapeHtml(devNotes.join(' · '))}</div>` : ''}
      </div>
    `;
  }

  if (ev.step === 'boss_thorns') {
    const th = (ev.thorns || {}) as Record<string, number>;
    return `
      <div class="event-item ev-thorns">
        <div><strong>⚠️ [${dayLabel}] 走廊反震！第 ${ev.roundTriggerEvents} 次真实触发（≥${ev.threshold}）</strong></div>
        <div>在 ${slotLabel} 触发瞬间扣 <strong>-${th.hpLost} HP</strong>（剩余 ${th.hpAfter} HP），本次主解压与穿甲加成 <strong>×0.5</strong>！</div>
      </div>
    `;
  }

  if (ev.step === 'main_hit' || ev.step === 'derived_trigger') {
    const rel = (ev.relief || {}) as Record<string, number>;
    const crit = (ev.crit || {}) as Record<string, unknown>;
    const cls = ev.triggerKind === 'main' ? 'ev-hit' : 'ev-derived';
    const kindLabel =
      ev.triggerKind === 'main'
        ? ev.isOverflowExtraHit
          ? '⚡ 溢出追加段'
          : '🎙️ 主触发'
        : ev.triggerKind === 'repeat_self'
          ? '🔁 自身复读'
          : '↩️ 左邻重骰';

    const flags: string[] = [];
    if (ev.consumeBatteryNow) flags.push('🔋备用电池 ×1.5');
    if (ev.dev02Mult && ev.dev02Mult > 1) flags.push(`🔇压缩 ×${ev.dev02Mult.toFixed(2)}`);
    if (ev.isSealed) flags.push('✖️判官封派生但主解压 ×1.3');
    if (crit.isCritRelief) flags.push(`💥暴击 ×${Number(crit.mult || 2).toFixed(1)}`);
    if (crit.blockedByTag) flags.push('🛡️首暴倍率被拦截');
    if (rel.barrageDealt > 0) flags.push(`弹幕 +${rel.barrageDealt}`);
    if ((ev.healedAmount || 0) > 0) flags.push(`回血 +${ev.healedAmount} HP`);

    const mirrorHtml = ev.dev06Mirror
      ? `<div class="mirror-badge">🎛️ 回声混响器镜像 #${(ev.dev06Mirror as Record<string, number>).mirrorIndex}：计分 +1（当前计分 ${ev.roundTriggerScore} / 真实触发 ${ev.roundTriggerEvents}），附带弹幕 +${(ev.dev06Mirror as Record<string, number>).relief} · <strong>镜像计分不计真实触发、不触发反震/Combo</strong></div>`
      : '';

    return `
      <div class="event-item ${cls}">
        <div><strong>[${dayLabel}] ${kindLabel} · ${slotLabel}</strong> → 主解压 +${Number(rel.packetApplied || 0).toFixed(1)}（累计 ${Math.round(ev.progressAfter || 0)}）</div>
        <div class="muted">真实触发 #${ev.roundTriggerEvents}${flags.length > 0 ? ` · ${escapeHtml(flags.join(' · '))}` : ''}</div>
        ${mirrorHtml}
      </div>
    `;
  }

  if (ev.step === 'echo') {
    const relNum = typeof ev.relief === 'number' ? ev.relief.toFixed(1) : '0';
    return `
      <div class="event-item ev-derived">
        <div><strong>[${dayLabel}] 🌊 触发回响 · ${slotLabel}</strong>（每第 ${ev.nth} 次触发，本日第 ${ev.roundEchoes}/3 次）→ +${relNum}</div>
      </div>
    `;
  }

  if (ev.step === 'combo') {
    const labelMap: Record<string, string> = {
      combo_overflow: '⚡ 零冷场溢出 Combo（当日总解压 +15%）',
      combo_cold: '❄️ 冷场共鸣 Combo（2×8 穿甲弹幕 + 次日冷场 ×1.32）',
      combo_repeat: '🔁 高频复读 Combo（每周 1 次 +50 爆发解压）',
    };
    const relNum = typeof ev.relief === 'number' ? ev.relief.toFixed(1) : '0';
    return `
      <div class="event-item ev-combo">
        <div><strong>[${dayLabel}] ${escapeHtml(labelMap[ev.comboId || ''] || ev.comboId || 'Combo')}</strong> → +${relNum}</div>
      </div>
    `;
  }

  if (ev.step === 'boss02_check') {
    return `
      <div class="event-item ${ev.triggered ? 'ev-thorns' : 'ev-hit'}">
        <div><strong>[${dayLabel}] 电费账单 Day 3 达标检查（<55% 阈值）</strong></div>
        <div class="muted">${
          ev.triggered
            ? `未达 55%（${Math.round(ev.progress || 0)} / ${ev.targetBefore}），本周目标压力上调至 ${ev.targetAfter} (+20% 原始目标)！`
            : `已达 55% 安全线（${Math.round(ev.progress || 0)} / ${ev.targetBefore}），免于涨价！`
        }</div>
      </div>
    `;
  }

  if (ev.step === 'day_end') {
    return `
      <div class="event-item">
        <div><strong>[${dayLabel} 日终结算]</strong> 今日解压 ${Math.round(ev.dayRelief || 0)} · 进度 ${Math.round(ev.progress || 0)} / ${ev.target} · HP ${ev.hp}</div>
        <div class="muted">真实触发 ${ev.roundTriggerEvents}（计分 ${ev.roundTriggerScore}）· 冷场槽 ${ev.roundColdSlots} · 连续成功槽 ${ev.consecutiveSuccessSlots}${ev.clearedToday ? ' · 🎉 本日清零！' : ''}</div>
      </div>
    `;
  }

  return '';
}

export function renderReplayScreen(run: ActiveRunState, selectedDayFilter: number | 'cursor'): string {
  const res = run.lastWeekResult;
  if (!res) return '';

  const allItems = flattenReplayEvents(res);
  const clampedCursor = Math.min(allItems.length, Math.max(1, run.replayCursor || allItems.length));
  const isFinished = clampedCursor >= allItems.length;

  const visibleItems =
    selectedDayFilter === 'cursor'
      ? allItems.slice(0, clampedCursor).reverse()
      : allItems.filter((it) => it.day === selectedDayFilter);

  const lastVisible = allItems[clampedCursor - 1]?.event;
  const curProgress = isFinished
    ? res.progress
    : lastVisible?.progressAfter ?? lastVisible?.progress ?? 0;
  const curHp = isFinished ? res.hp : lastVisible?.hpAfter ?? lastVisible?.hp ?? run.hp;
  const curDay = isFinished
    ? res.stats.daysRun
    : allItems[clampedCursor - 1]?.day || 1;
  const pct = Math.min(100, Math.round((curProgress / Math.max(1, res.target)) * 100));

  const dayTabsHtml = res.stats.dayLogs
    .map((log: DayLog) => {
      const active = selectedDayFilter === log.day;
      return `<button type="button" class="day-tab ${active ? 'active' : ''}" data-action="replay-day-tab" data-day="${log.day}">${DAY_NAMES[log.day - 1] || `D${log.day}`}<br><span class="muted">${Math.round(log.dayRelief)}</span></button>`;
    })
    .join('');

  let settlementHtml = '';
  if (isFinished) {
    const remainingDays = Math.max(0, res.totalDays - res.clearDay);
    settlementHtml = `
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">${res.cleared ? `🎉 第 ${run.week} 周清零成功！` : res.abortedByThorns ? `💀 走廊反震致 HP 归零` : `😮‍💨 第 ${run.week} 周未清零`}</h3>
          <span class="stat-pill">${Math.round(res.progress)} / ${res.target}</span>
        </div>
        <div class="muted">
          ${
            res.cleared
              ? `于 ${DAY_NAMES[res.clearDay - 1]} 清零（提前 ${remainingDays} 天 × 3🔥 = +${remainingDays * 3}🔥），本周期共获得 <strong>+${res.heatGain}🔥</strong>！`
              : res.runDefeated
                ? `本周未达标或 HP 归零（${res.hp} HP），进入结局结算。`
                : `扣除 ${res.hpLost} HP（剩余 ${res.hp} HP），发放非末周保底热度 <strong>+${res.heatGain}🔥</strong>。`
          }
        </div>
        <div class="muted">
          统计：真实触发 ${res.stats.totalTriggerEvents} 次（含镜像计分 ${res.stats.totalTriggerScore}）· 自身复读 ${res.stats.selfRepeatCount} · 左邻重骰 ${res.stats.leftRerollCount} · 回响 ${res.stats.totalEchoes} · Combo(溢${res.stats.combosFired.overflow}/冷${res.stats.combosFired.cold}/复${res.stats.combosFired.repeat})
        </div>
      </div>
    `;
  }

  return `
    <div class="panel">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">周二～周六自动回放 · 第 ${run.week} 周</h2>
          <div class="panel-sub">当前播放：${DAY_NAMES[curDay - 1] || `Day ${curDay}`}（事件 ${clampedCursor}/${allItems.length}）</div>
        </div>
        <div class="hud-actions">
          <button type="button" class="btn btn-sm ${run.replaySpeed === 1 ? 'btn-primary' : 'btn-ghost'}" data-action="replay-speed" data-speed="1">1×</button>
          <button type="button" class="btn btn-sm ${run.replaySpeed === 2 ? 'btn-primary' : 'btn-ghost'}" data-speed="2" data-action="replay-speed">2×</button>
          ${
            !isFinished
              ? `<button type="button" class="btn btn-sm btn-amber" data-action="replay-skip">跳过</button>`
              : ''
          }
        </div>
      </div>

      <div>
        <div class="hud-row" style="margin-bottom:4px;">
          <span style="font-size:12px;font-weight:700;">累计解压进度：${Math.round(curProgress)} / ${res.target} (${pct}%)</span>
          <span style="font-size:12px;">HP ${curHp}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="day-tabs">
        <button type="button" class="day-tab ${selectedDayFilter === 'cursor' ? 'active' : ''}" data-action="replay-day-tab" data-day="cursor">实时流<br><span class="muted">${clampedCursor}/${allItems.length}</span></button>
        ${dayTabsHtml}
      </div>
    </div>

    ${settlementHtml}

    <div class="panel">
      <div class="panel-header">
        <h3 class="panel-title">因果高亮日志</h3>
        <span class="muted">${selectedDayFilter === 'cursor' ? '最新事件在上方' : `${DAY_NAMES[Number(selectedDayFilter) - 1]} 全量明细`}</span>
      </div>
      <div class="event-feed">
        ${visibleItems.map(renderReplayEventItem).join('')}
      </div>
    </div>
  `;
}
