import { escapeHtml } from '../assets/assetRegistry.ts';
import type { Archetype, CardRarity } from './battleTypes.ts';

interface TcgPalette {
  bg0: string;
  bg1: string;
  bg2: string;
  rim0: string;
  rim1: string;
  rim2: string;
  accent: string;
  innerGlow: string;
}

const TCG_PALETTES: Record<Archetype, TcgPalette> = {
  barrage: {
    bg0: '#152B49',
    bg1: '#0D1A32',
    bg2: '#070D1C',
    rim0: '#FFF7DC',
    rim1: '#67E8F9',
    rim2: '#22D3EE',
    accent: '#67E8F9',
    innerGlow: '#A5F3FC',
  },
  echo: {
    bg0: '#2B1850',
    bg1: '#190E34',
    bg2: '#0D071E',
    rim0: '#FFF7DC',
    rim1: '#C49BFF',
    rim2: '#A855F7',
    accent: '#C49BFF',
    innerGlow: '#DDD6FE',
  },
  amp: {
    bg0: '#3D2519',
    bg1: '#231413',
    bg2: '#120A0D',
    rim0: '#FFF7DC',
    rim1: '#FCD34D',
    rim2: '#F59E0B',
    accent: '#FCD34D',
    innerGlow: '#FEF08A',
  },
  guard: {
    bg0: '#14284E',
    bg1: '#0D1834',
    bg2: '#070E20',
    rim0: '#FFF7DC',
    rim1: '#60A5FA',
    rim2: '#3B82F6',
    accent: '#60A5FA',
    innerGlow: '#BFDBFE',
  },
};

/**
 * Pure-SVG Art-Deco TCG card frame derived from luxury_card_{barrage,echo,amp,guard}.svg (256x352).
 * Renders behind HTML card content so every collectible card keeps authentic chamfered multi-bevel foil borders.
 */
export function renderLuxuryTcgFrameSvg(
  archetype: Archetype,
  opts?: { rarity?: CardRarity; upgraded?: boolean; uid?: string }
): string {
  const p = TCG_PALETTES[archetype];
  const isUpgraded = Boolean(opts?.upgraded);
  const isHigh = opts?.rarity === 'high';
  const uid = (opts?.uid || `${archetype}_${isUpgraded ? 'u' : 'n'}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const outerRimColor = isUpgraded ? '#FDE047' : p.rim1;
  const foilOp = isHigh || isUpgraded ? '0.22' : '0.13';

  return `<svg class="v5-tcg-frame-svg" viewBox="0 0 256 352" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="tcgBg_${uid}" x1="0" y1="0" x2="0.22" y2="1">
        <stop offset="0%" stop-color="${p.bg0}"/>
        <stop offset="52%" stop-color="${p.bg1}"/>
        <stop offset="100%" stop-color="${p.bg2}"/>
      </linearGradient>
      <linearGradient id="tcgRim_${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFF9E6" stop-opacity="0.96"/>
        <stop offset="30%" stop-color="${outerRimColor}" stop-opacity="0.95"/>
        <stop offset="68%" stop-color="${p.rim2}" stop-opacity="0.78"/>
        <stop offset="100%" stop-color="#FFE8B0" stop-opacity="0.92"/>
      </linearGradient>
      <linearGradient id="tcgFoil_${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="38%" stop-color="${p.innerGlow}" stop-opacity="0"/>
        <stop offset="48%" stop-color="#FFFFFF" stop-opacity="${foilOp}"/>
        <stop offset="55%" stop-color="${p.innerGlow}" stop-opacity="0.11"/>
        <stop offset="65%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="M18 2 L238 2 L254 18 L254 334 L238 350 L18 350 L2 334 L2 18 Z" fill="url(#tcgBg_${uid})" stroke="url(#tcgRim_${uid})" stroke-width="2.2"/>
    <path d="M18 2 L238 2 L254 18 L254 334 L238 350 L18 350 L2 334 L2 18 Z" fill="url(#tcgFoil_${uid})"/>
    <path d="M20 7.5 L236 7.5 L248.5 20 L248.5 332 L236 344.5 L20 344.5 L7.5 332 L7.5 20 Z" fill="none" stroke="${outerRimColor}" stroke-opacity="0.42" stroke-width="1"/>
    <path d="M22 11.5 L234 11.5 L244.5 22 L244.5 330 L234 340.5 L22 340.5 L11.5 330 L11.5 22 Z" fill="none" stroke="#FFF8E2" stroke-opacity="0.2" stroke-width="0.75"/>
    <path d="M24 8.5 H232" stroke="#FFF9E6" stroke-opacity="0.65" stroke-width="1"/>
    <path d="M24 343.5 H232" stroke="${outerRimColor}" stroke-opacity="0.48" stroke-width="0.9"/>
    <path d="M14 28 V14 H28 M242 28 V14 H228 M14 324 V338 H28 M242 324 V338 H228" fill="none" stroke="${outerRimColor}" stroke-width="1.35" stroke-opacity="0.82"/>
    <path d="M2 152 L9 159 L2 166 M2 174 L9 181 L2 188" fill="none" stroke="#FFF4D2" stroke-width="1.3" stroke-opacity="0.86"/>
    <path d="M254 152 L247 159 L254 166 M254 174 L247 181 L254 188" fill="none" stroke="#FFF4D2" stroke-width="1.3" stroke-opacity="0.86"/>
    <path d="M6.5 166.5 L7.4 169.3 L10.2 170 L7.4 170.7 L6.5 173.5 L5.6 170.7 L2.8 170 L5.6 169.3 Z" fill="${outerRimColor}"/>
    <path d="M249.5 166.5 L250.4 169.3 L253.2 170 L250.4 170.7 L249.5 173.5 L248.6 170.7 L245.8 170 L248.6 169.3 Z" fill="${outerRimColor}"/>
  </svg>`;
}

/**
 * Crisp chamfered mini-TCG frame for 3-up / 6-up card slots.
 * Uses class-level static colors (no per-card gradient ID collision) for 120fps zero-layout overhead.
 */
export function renderMiniTcgFrameSvg(
  archetype: Archetype,
  opts?: { rarity?: CardRarity; upgraded?: boolean; active?: boolean }
): string {
  const p = TCG_PALETTES[archetype];
  const isUpgraded = Boolean(opts?.upgraded);
  const isHigh = opts?.rarity === 'high';
  const rim = isUpgraded || opts?.active ? '#FDE047' : p.rim1;
  const sw = isUpgraded || opts?.active ? '2.2' : '1.7';
  const cornerAccent = isHigh ? '#FFE49E' : rim;

  return `<svg class="v5-mini-tcg-svg" viewBox="0 0 120 164" preserveAspectRatio="none" aria-hidden="true">
    <path d="M9 1.5 L111 1.5 L118.5 9 L118.5 155 L111 162.5 L9 162.5 L1.5 155 L1.5 9 Z" fill="${p.bg1}" fill-opacity="0.96" stroke="${rim}" stroke-width="${sw}"/>
    <path d="M10.5 5.5 L109.5 5.5 L114.5 10.5 L114.5 153.5 L109.5 158.5 L10.5 158.5 L5.5 153.5 L5.5 10.5 Z" fill="${p.bg2}" fill-opacity="0.52" stroke="${p.rim2}" stroke-opacity="0.42" stroke-width="0.9"/>
    <path d="M8 16 V8 H16 M112 16 V8 H104 M8 148 V156 H16 M112 148 V156 H104" fill="none" stroke="${cornerAccent}" stroke-width="1.2" stroke-opacity="0.88"/>
    <line x1="18" y1="3.5" x2="102" y2="3.5" stroke="#FFF9E6" stroke-opacity="0.52" stroke-width="0.9"/>
    <line x1="18" y1="160.5" x2="102" y2="160.5" stroke="${rim}" stroke-opacity="0.38" stroke-width="0.8"/>
    <polygon points="1.5,82 4.5,79 4.5,85" fill="${cornerAccent}" fill-opacity="0.8"/>
    <polygon points="118.5,82 115.5,79 115.5,85" fill="${cornerAccent}" fill-opacity="0.8"/>
  </svg>`;
}

/**
 * Faceted octagonal metallic damage medallion matching luxury_card_*.svg.
 */
export function renderOctagonDmgBadgeSvg(
  dmgText: string,
  archetype: Archetype,
  upgraded = false
): string {
  const rim = upgraded ? '#FDE047' : TCG_PALETTES[archetype].rim0;
  const fill = upgraded ? '#4D2B14' : '#261438';
  return `<span class="v5-oct-dmg ${upgraded ? 'is-upgraded' : ''}">
    <svg class="v5-oct-dmg-svg" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M10.5 2 L25.5 2 L34 10.5 L34 25.5 L25.5 34 L10.5 34 L2 25.5 L2 10.5 Z" fill="${fill}" stroke="${rim}" stroke-width="1.8"/>
      <path d="M12 5.5 L24 5.5 L30.5 12 L30.5 24 L24 30.5 L12 30.5 L5.5 24 L5.5 12 Z" fill="none" stroke="${rim}" stroke-opacity="0.45" stroke-width="0.8"/>
    </svg>
    <span class="v5-oct-dmg-val">${escapeHtml(dmgText)}</span>
  </span>`;
}

/**
 * Breaks 6-8+ char titles into balanced multi-segment spans so narrow 6-slot rails
 * never leave a single orphan CJK character dangling on line 2 (e.g. "啥", "遍", "尬").
 */
export function splitBalancedTitleLines(shortName: string): [string] | [string, string] {
  const chars = Array.from(shortName.trim());
  if (chars.length <= 5) {
    return [chars.join('')];
  }
  if (chars.length === 6) {
    return [chars.slice(0, 3).join(''), chars.slice(3).join('')];
  }
  const firstLen = Math.ceil(chars.length / 2);
  const tailLen = chars.length - firstLen;
  if (tailLen < 2) {
    return [chars.slice(0, chars.length - 2).join(''), chars.slice(chars.length - 2).join('')];
  }
  return [chars.slice(0, firstLen).join(''), chars.slice(firstLen).join('')];
}

export function formatBalancedCardTitle(shortName: string): string {
  const parts = splitBalancedTitleLines(shortName);
  if (parts.length === 1) {
    return `<span class="v5-tline">${escapeHtml(parts[0])}</span>`;
  }
  return `<span class="v5-tline">${escapeHtml(parts[0])}</span><span class="v5-tline">${escapeHtml(parts[1])}</span>`;
}
