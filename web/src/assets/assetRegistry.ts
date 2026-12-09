// Centralized placeholder asset registry for 《困困夜行电台 zzZ》 MVP Demo
// D2 Zero External Images: crisp minimal inline geometric SVGs + midnight-radio color blocks + semantic badges.
// All 5 fixed slots carry explicit `data-asset-slot` attributes for clean Stage 4 art/sprite swaps.

export type HostAvatarState =
  | 'idle'
  | 'hyped'
  | 'cold'
  | 'overtime'
  | 'goodnight'
  | 'win'
  | 'lose';

export interface RouteVisualMeta {
  id: 'overflow' | 'cold' | 'repeat' | 'starter';
  label: string;
  shortLabel: string;
  glyph: string;
  accentHex: string;
  bgHex: string;
  borderHex: string;
  badgeClass: string;
}

export const ROUTE_META: Record<string, RouteVisualMeta> = {
  overflow: {
    id: 'overflow',
    label: '溢出连发',
    shortLabel: '溢出',
    glyph: '⚡',
    accentHex: '#f5b971',
    bgHex: 'rgba(245, 185, 113, 0.14)',
    borderHex: 'rgba(245, 185, 113, 0.45)',
    badgeClass: 'route-overflow',
  },
  cold: {
    id: 'cold',
    label: '冷场反转',
    shortLabel: '冷场',
    glyph: '❄️',
    accentHex: '#5cc8ff',
    bgHex: 'rgba(92, 200, 255, 0.14)',
    borderHex: 'rgba(92, 200, 255, 0.45)',
    badgeClass: 'route-cold',
  },
  repeat: {
    id: 'repeat',
    label: '复读计次',
    shortLabel: '复读',
    glyph: '🔁',
    accentHex: '#b794f4',
    bgHex: 'rgba(183, 148, 244, 0.14)',
    borderHex: 'rgba(183, 148, 244, 0.45)',
    badgeClass: 'route-repeat',
  },
  starter: {
    id: 'starter',
    label: '起手垫话',
    shortLabel: '起手',
    glyph: '🎙️',
    accentHex: '#94a3b8',
    bgHex: 'rgba(148, 163, 184, 0.12)',
    borderHex: 'rgba(148, 163, 184, 0.35)',
    badgeClass: 'route-starter',
  },
};

export const AVATAR_STATES: Record<
  HostAvatarState,
  {
    code: string;
    label: string;
    caption: string;
    wavePath: string;
    accent: string;
  }
> = {
  idle: {
    code: 'ON AIR · 01:15',
    label: '待机开麦中',
    caption: '深夜电台波形平稳，准备排段位。',
    wavePath: 'M4 18h10l4-6 5 12 4-9 4 5 5-3h10',
    accent: '#5cc8ff',
  },
  hyped: {
    code: 'PEAK · OVERFLOW',
    label: '连麦上头',
    caption: '接梗丝滑连发，弹幕刷满屏！',
    wavePath: 'M4 18h5l4-13 4 24 5-22 4 19 4-14 4 10 5-4h7',
    accent: '#f5b971',
  },
  cold: {
    code: 'SILENCE · 0dB',
    label: '空气突然安静',
    caption: '冷场也是节目效果，冷面恶魔蓄力中…',
    wavePath: 'M4 18h16l3-2 3 4 3-2h17',
    accent: '#7dd3fc',
  },
  overtime: {
    code: 'OVERTIME · 03:40',
    label: '熬夜加播中',
    caption: '困困但还想再聊两句，注意本周压力涨幅。',
    wavePath: 'M4 18h8l4-8 4 15 5-11 4 7 4-5 5 2h8',
    accent: '#fb7185',
  },
  goodnight: {
    code: 'OFF AIR · zzZ',
    label: '晚安下播',
    caption: '晚安喜欢你 · 轴芯切换陪伴回放模式。',
    wavePath: 'M4 18q8-6 14 0t14 0 14 0',
    accent: '#a78bfa',
  },
  win: {
    code: 'CLEAR · ED',
    label: '四周收官成功',
    caption: '“前放切片，结尾当ED呀。”',
    wavePath: 'M4 18h6l4-11 4 20 5-18 4 14 4-9 5 4h10',
    accent: '#4ade80',
  },
  lose: {
    code: 'SLEEP · LOW HP',
    label: '关灯休息',
    caption: '“我自己帮自己笑一下。”下周一再调站位。',
    wavePath: 'M4 18h18l2-3 2 5 2-2h18',
    accent: '#f87171',
  },
};

export const DEVICE_ICON_META: Record<
  string,
  { glyph: string; short: string; color: string; svgShape: string }
> = {
  dev_01: {
    glyph: '🎤',
    short: '直连麦',
    color: '#5cc8ff',
    svgShape: '<rect x="10" y="4" width="8" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 13a8 8 0 0 0 16 0M14 21v3M10 24h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  dev_02: {
    glyph: '🔇',
    short: '静音池',
    color: '#f5b971',
    svgShape: '<rect x="4" y="6" width="20" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 11l10 6M19 11l-10 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  dev_03: {
    glyph: '🔋',
    short: '备用电',
    color: '#4ade80',
    svgShape: '<rect x="5" y="8" width="16" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M21 12h2v4h-2M12 11l-2 3h4l-2 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  dev_04: {
    glyph: '📝',
    short: '提词器',
    color: '#fbbf24',
    svgShape: '<rect x="6" y="4" width="16" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 10h8M10 14h8M10 18h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  },
  dev_05: {
    glyph: '🔘',
    short: '罐头笑',
    color: '#38bdf8',
    svgShape: '<circle cx="14" cy="14" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="14" cy="14" r="4" fill="currentColor" opacity="0.7"/>',
  },
  dev_06: {
    glyph: '🎛️',
    short: '混响器',
    color: '#b794f4',
    svgShape: '<circle cx="14" cy="14" r="3" fill="currentColor"/><circle cx="14" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2"/><circle cx="14" cy="14" r="10.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.65"/>',
  },
};

export const BOSS_VISUAL_META: Record<
  string,
  { badge: string; accent: string; dangerTag: string }
> = {
  boss_01: { badge: 'SHIFT-N', accent: '#94a3b8', dangerTag: 'D2/D4 -12% 触发率' },
  boss_02: { badge: 'TEMPO-55%', accent: '#f5b971', dangerTag: 'Day3 <55% 加压 +20%' },
  boss_03: { badge: 'ARMOR-30%', accent: '#60a5fa', dangerTag: '前30%压力 -35% 普伤' },
  boss_04: { badge: 'SEAL-MID', accent: '#f472b6', dangerTag: '每日封中槽派生 +30%伤' },
  boss_05: { badge: 'THORNS-7', accent: '#f87171', dangerTag: '第7次真实触发扣4HP且减半' },
  boss_06: { badge: 'MIRROR-AI', accent: '#c084fc', dangerTag: '每日随机普/稀槽 -25%' },
};

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderAvatarSlot(state: HostAvatarState, subLabel?: string): string {
  const meta = AVATAR_STATES[state];
  return `
    <div class="avatar-slot" data-asset-slot="avatarSlot" data-avatar-state="${state}" style="--slot-accent:${meta.accent}">
      <div class="avatar-glyph" aria-hidden="true">
        <svg viewBox="0 0 50 36" width="50" height="36">
          <rect x="1" y="1" width="48" height="34" rx="6" fill="#0d1018" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5" />
          <path d="${meta.wavePath}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </div>
      <div class="avatar-info">
        <div class="avatar-code">${escapeHtml(meta.code)}</div>
        <div class="avatar-title">${escapeHtml(meta.label)}</div>
        <div class="avatar-caption">${escapeHtml(subLabel || meta.caption)}</div>
      </div>
    </div>
  `;
}

export function renderRouteBadgeSlot(route: string): string {
  const meta = ROUTE_META[route] || ROUTE_META.starter;
  return `<span class="route-badge ${meta.badgeClass}" data-asset-slot="routeBadgeSlot" data-route="${escapeHtml(route)}" style="--route-accent:${meta.accentHex};--route-bg:${meta.bgHex};--route-border:${meta.borderHex}">${meta.glyph} ${escapeHtml(meta.shortLabel)}</span>`;
}

export function renderCardFrameAttrs(params: {
  route: string;
  rarity: string;
  level: number;
  isEndgame?: boolean;
}): string {
  const { route, rarity, level, isEndgame } = params;
  return `data-asset-slot="cardFrameVariant" data-route="${escapeHtml(route)}" data-rarity="${escapeHtml(rarity)}" data-level="${level}" data-endgame="${isEndgame ? '1' : '0'}"`;
}

export function renderDeviceIconSlot(deviceId: string | null): string {
  if (!deviceId) {
    return `
      <span class="device-icon empty" data-asset-slot="deviceIconSlot" data-device-id="none">
        <svg viewBox="0 0 28 28" width="22" height="22" aria-hidden="true">
          <rect x="4" y="4" width="20" height="20" rx="5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2" />
        </svg>
      </span>
    `;
  }
  const meta = DEVICE_ICON_META[deviceId] || { glyph: '🎚️', short: deviceId, color: '#94a3b8', svgShape: '<circle cx="14" cy="14" r="8" fill="none" stroke="currentColor" stroke-width="2"/>' };
  return `
    <span class="device-icon" data-asset-slot="deviceIconSlot" data-device-id="${escapeHtml(deviceId)}" style="color:${meta.color}">
      <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">${meta.svgShape}</svg>
    </span>
  `;
}

export function renderBossBannerSlot(params: {
  bossId: string;
  bossName: string;
  bossDesc: string;
  tagName?: string | null;
  tagDesc?: string | null;
  isCurrentBossWeek?: boolean;
}): string {
  const { bossId, bossName, bossDesc, tagName, tagDesc, isCurrentBossWeek } = params;
  const meta = BOSS_VISUAL_META[bossId] || { badge: 'BOSS', accent: '#f87171', dangerTag: '' };
  return `
    <div class="boss-banner ${isCurrentBossWeek ? 'is-active-boss' : ''}" data-asset-slot="bossBannerSlot" data-boss-id="${escapeHtml(bossId)}" style="--boss-accent:${meta.accent}">
      <div class="boss-banner-top">
        <span class="boss-pill">${escapeHtml(meta.badge)}</span>
        <strong class="boss-name">${escapeHtml(bossName)}</strong>
        ${tagName ? `<span class="tag-pill">🏷️ ${escapeHtml(tagName)}</span>` : ''}
      </div>
      <div class="boss-desc">${escapeHtml(bossDesc)}</div>
      ${tagDesc ? `<div class="boss-tag-desc">词条：${escapeHtml(tagDesc)}</div>` : ''}
    </div>
  `;
}
