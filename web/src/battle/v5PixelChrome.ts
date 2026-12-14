import { escapeHtml } from '../assets/assetRegistry.ts';
import type { Archetype, CardRarity, CardSkin } from './battleTypes';

export type PixelFrameVariant = 'panel' | 'card' | 'dock' | 'pill' | 'chip';

interface SkinChromePalette {
  outer: string;
  innerBorder: string;
  fillTop: string;
  fillBot: string;
  bevelTop: string;
  bevelBot: string;
  rivet: string;
  accent: string;
  goldPin: string;
}

function getChromePalette(skin: CardSkin): SkinChromePalette {
  if (skin === 'flowers') {
    return {
      outer: '#1A0B1D',
      innerBorder: '#B96B96',
      fillTop: '#2D1430',
      fillBot: '#1E0D22',
      bevelTop: '#F9A8D4',
      bevelBot: '#5B2552',
      rivet: '#FFCE65',
      accent: '#F472B6',
      goldPin: '#FFCE65',
    };
  }
  return {
    outer: '#090C18',
    innerBorder: '#4F77B8',
    fillTop: '#121B35',
    fillBot: '#0B1124',
    bevelTop: '#93C5FD',
    bevelBot: '#1D2C54',
    rivet: '#FFCE65',
    accent: '#60A5FA',
    goldPin: '#FFCE65',
  };
}

/**
 * Stepped crisp pixel panel frame overlay rendered behind text content.
 * Zero blur, zero border-radius curves, zero external images.
 */
export function renderPixelPanelFrameSvg(
  skin: CardSkin,
  variant: PixelFrameVariant = 'panel',
): string {
  const p = getChromePalette(skin);
  const w = variant === 'pill' ? 120 : variant === 'chip' ? 160 : 320;
  const h = variant === 'dock' ? 320 : variant === 'pill' ? 36 : variant === 'card' ? 76 : 64;
  const xMax = w - 2;
  const yMax = h - 2;

  return `<svg class="v5-px-frame-svg v5-px-frame-${variant}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Outer pixel stepped outline (2px corner chamfer) -->
    <polygon points="4,0 ${w - 4},0 ${w - 4},2 ${w - 2},2 ${w - 2},4 ${w},4 ${w},${h - 4} ${w - 2},${h - 4} ${w - 2},${h - 2} ${w - 4},${h - 2} ${w - 4},${h} 4,${h} 4,${h - 2} 2,${h - 2} 2,${h - 4} 0,${h - 4} 0,4 2,4 2,2 4,2" fill="${p.outer}" />
    <!-- Inner border step -->
    <polygon points="4,2 ${w - 4},2 ${w - 4},4 ${xMax},4 ${xMax},${h - 4} ${w - 4},${h - 4} ${w - 4},${yMax} 4,${yMax} 4,${h - 4} 2,${h - 4} 2,4 4,4" fill="${p.innerBorder}" />
    <!-- Interior panel fill -->
    <rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="${p.fillBot}" />
    <rect x="4" y="4" width="${w - 8}" height="${variant === 'dock' ? Math.min(48, Math.floor((h - 8) * 0.25)) : Math.floor((h - 8) * 0.56)}" fill="${p.fillTop}" />
    <!-- Top inner pixel bevel & bottom pixel shadow -->
    <rect x="6" y="4" width="${w - 12}" height="2" fill="${p.bevelTop}" fill-opacity="0.45" />
    <rect x="6" y="${h - 6}" width="${w - 12}" height="2" fill="${p.bevelBot}" />
    <!-- 2x2 pixel corner studs (Library limits gold strictly to corner pins) -->
    <rect x="6" y="6" width="2" height="2" fill="${p.rivet}" />
    <rect x="${w - 8}" y="6" width="2" height="2" fill="${p.rivet}" />
    <rect x="6" y="${h - 8}" width="2" height="2" fill="${p.accent}" fill-opacity="0.7" />
    <rect x="${w - 8}" y="${h - 8}" width="2" height="2" fill="${p.accent}" fill-opacity="0.7" />
  </svg>`;
}

/**
 * Pixel arcade CTA plaque SVG with raised bevel and physical 3px press look.
 */
export function renderPixelArcadeCtaSvg(skin: CardSkin): string {
  const isFlowers = skin === 'flowers';
  const outer = '#120715';
  const rim = isFlowers ? '#FDBA74' : '#93C5FD';
  const leftTop = isFlowers ? '#D9468F' : '#9A2E66';
  const leftBot = isFlowers ? '#9D2561' : '#6A1F4A';
  const rightTop = isFlowers ? '#F59E0B' : '#3B82F6';
  const rightBot = isFlowers ? '#B45309' : '#1D4ED8';
  const divider = isFlowers ? '#FFCE65' : '#BFDBFE';
  const glint = isFlowers ? '#FEF08A' : '#E0F2FE';

  return `<svg class="v5-px-cta-svg" viewBox="0 0 320 68" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Base drop lip -->
    <polygon points="6,4 314,4 314,6 318,6 318,62 314,62 314,66 6,66 6,62 2,62 2,6 6,6" fill="${outer}" />
    <!-- Bright pixel rim -->
    <polygon points="6,2 314,2 314,4 316,4 316,58 314,58 314,60 6,60 6,58 4,58 4,4 6,4" fill="${rim}" />
    <!-- Left main fill -->
    <rect x="6" y="4" width="212" height="28" fill="${leftTop}" />
    <rect x="6" y="32" width="212" height="24" fill="${leftBot}" />
    <!-- Right badge fill -->
    <rect x="220" y="4" width="94" height="28" fill="${rightTop}" />
    <rect x="220" y="32" width="94" height="24" fill="${rightBot}" />
    <!-- Crisp pixel divider & stepped highlights -->
    <rect x="218" y="4" width="2" height="52" fill="${divider}" />
    <rect x="8" y="6" width="206" height="2" fill="${glint}" fill-opacity="0.55" />
    <rect x="222" y="6" width="88" height="2" fill="${glint}" fill-opacity="0.55" />
    <!-- Lower mechanical lip shadow -->
    <rect x="6" y="56" width="308" height="4" fill="${outer}" fill-opacity="0.6" />
    <!-- Tiny corner glints -->
    <rect x="10" y="10" width="2" height="2" fill="#FFCE65" />
    <rect x="306" y="10" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/**
 * Ripening pixel citrus gauge: leaf remains vivid green, stem remains deep brown,
 * while body chroma shifts cleanly across 4 tiers (1..4).
 */
export function renderRipeningOrangeSvg(tier: 1 | 2 | 3 | 4 = 2): string {
  const skinMap: Record<1 | 2 | 3 | 4, { body: string; light: string; shade: string }> = {
    1: { body: '#A3E635', light: '#D9F99D', shade: '#4D7C0F' },
    2: { body: '#FACC15', light: '#FEF08A', shade: '#CA8A04' },
    3: { body: '#FB923C', light: '#FED7AA', shade: '#C2410C' },
    4: { body: '#F97316', light: '#FFEDD5', shade: '#9A3412' },
  };
  const c = skinMap[tier];

  return `<svg class="v5-px-orange-svg" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Brown stem (always brown) -->
    <rect x="8" y="2" width="2" height="3" fill="#78350F" />
    <!-- Vivid green leaf (always green) -->
    <rect x="10" y="1" width="3" height="2" fill="#22C55E" />
    <rect x="11" y="2" width="3" height="2" fill="#4ADE80" />
    <!-- Pixel outline -->
    <rect x="6" y="4" width="6" height="1" fill="#431407" />
    <rect x="4" y="5" width="10" height="1" fill="#431407" />
    <rect x="3" y="6" width="12" height="8" fill="#431407" />
    <rect x="4" y="14" width="10" height="1" fill="#431407" />
    <rect x="6" y="15" width="6" height="1" fill="#431407" />
    <!-- Citrus flesh -->
    <rect x="6" y="5" width="6" height="10" fill="${c.body}" />
    <rect x="4" y="6" width="10" height="8" fill="${c.body}" />
    <!-- Shading & crisp glint -->
    <rect x="11" y="7" width="3" height="6" fill="${c.shade}" />
    <rect x="6" y="13" width="6" height="2" fill="${c.shade}" />
    <rect x="5" y="7" width="2" height="2" fill="${c.light}" />
    <rect x="6" y="6" width="2" height="1" fill="#FFFFFF" fill-opacity="0.8" />
    ${tier === 4 ? '<rect x="2" y="4" width="1" height="1" fill="#FFCE65" /><rect x="15" y="5" width="1" height="1" fill="#FFCE65" />' : ''}
  </svg>`;
}

/**
 * Discrete 12-segment pixel progress bar (HTML cells, zero SVG blur).
 */
export function renderSegmentedPixelBarHtml(
  ratio: number,
  segments = 12,
  skin: CardSkin = 'library',
  tone: 'accent' | 'gold' | 'teal' = 'accent',
): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const activeCount = clamped > 0 ? Math.max(1, Math.round(clamped * segments)) : 0;
  const cells: string[] = [];
  for (let i = 0; i < segments; i += 1) {
    cells.push(
      `<span class="v5-px-seg-cell ${i < activeCount ? 'is-on' : ''}" aria-hidden="true"></span>`,
    );
  }
  return `<div class="v5-px-seg-bar is-${skin} tone-${tone}" role="presentation">${cells.join('')}</div>`;
}

/** Pixel askbox envelope + pin badge icon */
export function renderAskboxPixelIconSvg(skin: CardSkin): string {
  const rim = skin === 'flowers' ? '#F9A8D4' : '#93C5FD';
  const fill = skin === 'flowers' ? '#4C1D4B' : '#1E3A8A';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="14" height="10" fill="#090D16" />
    <rect x="2" y="4" width="12" height="8" fill="${fill}" />
    <rect x="2" y="4" width="12" height="2" fill="${rim}" />
    <rect x="3" y="6" width="2" height="2" fill="#E2E8F0" />
    <rect x="5" y="8" width="6" height="1" fill="#E2E8F0" />
    <rect x="11" y="6" width="2" height="2" fill="#E2E8F0" />
    <rect x="11" y="2" width="3" height="3" fill="#FFCE65" />
  </svg>`;
}

/** Pixel studio mixer sliders icon */
export function renderMixerPixelIconSvg(skin: CardSkin): string {
  const track = skin === 'flowers' ? '#6B2863' : '#253D6E';
  const knob = skin === 'flowers' ? '#F9A8D4' : '#93C5FD';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="2" width="2" height="12" fill="${track}" />
    <rect x="7" y="2" width="2" height="12" fill="${track}" />
    <rect x="11" y="2" width="2" height="12" fill="${track}" />
    <rect x="2" y="4" width="4" height="2" fill="${knob}" />
    <rect x="6" y="9" width="4" height="2" fill="#FFCE65" />
    <rect x="10" y="6" width="4" height="2" fill="${knob}" />
  </svg>`;
}

/** Pixel cassette deck icon for tower progression */
export function renderCassettePixelIconSvg(skin: CardSkin): string {
  const shell = skin === 'flowers' ? '#5A2255' : '#1E3461';
  const label = skin === 'flowers' ? '#F472B6' : '#60A5FA';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="14" height="10" fill="#090D16" />
    <rect x="2" y="4" width="12" height="8" fill="${shell}" />
    <rect x="3" y="5" width="10" height="3" fill="${label}" />
    <rect x="4" y="9" width="2" height="2" fill="#F8FAFC" />
    <rect x="10" y="9" width="2" height="2" fill="#F8FAFC" />
    <rect x="7" y="9" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 16x16 pixel left-arrow icon for back buttons */
export function renderBackArrowPixelIconSvg(skin: CardSkin): string {
  const col = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  const hi = '#FFCE65';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="8" y="2" width="2" height="2" fill="${col}" />
    <rect x="6" y="4" width="2" height="2" fill="${col}" />
    <rect x="4" y="6" width="2" height="4" fill="${hi}" />
    <rect x="6" y="7" width="7" height="2" fill="${col}" />
    <rect x="6" y="10" width="2" height="2" fill="${col}" />
    <rect x="8" y="12" width="2" height="2" fill="${col}" />
  </svg>`;
}

/** Four crisp 14x14 pure-pixel archetype emblems (zero system emojis) */
export function renderRoutePixelGlyphSvg(archetype: Archetype): string {
  if (archetype === 'barrage') {
    return `<svg class="v5-px-route-glyph" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="1" y="2" width="12" height="8" fill="#082F49" />
      <rect x="2" y="3" width="10" height="6" fill="#0E7490" />
      <rect x="2" y="2" width="10" height="1" fill="#67E8F9" />
      <rect x="4" y="5" width="6" height="2" fill="#CFFAFE" />
      <rect x="4" y="10" width="3" height="2" fill="#67E8F9" />
      <rect x="4" y="12" width="2" height="1" fill="#CFFAFE" />
    </svg>`;
  }
  if (archetype === 'echo') {
    return `<svg class="v5-px-route-glyph" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="3" y="2" width="8" height="2" fill="#C49BFF" />
      <rect x="9" y="1" width="2" height="4" fill="#EDE9FE" />
      <rect x="11" y="2" width="1" height="2" fill="#EDE9FE" />
      <rect x="2" y="4" width="2" height="4" fill="#A855F7" />
      <rect x="3" y="10" width="8" height="2" fill="#C49BFF" />
      <rect x="3" y="9" width="2" height="4" fill="#EDE9FE" />
      <rect x="2" y="10" width="1" height="2" fill="#EDE9FE" />
      <rect x="10" y="6" width="2" height="4" fill="#A855F7" />
    </svg>`;
  }
  if (archetype === 'amp') {
    return `<svg class="v5-px-route-glyph" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="3" height="2" fill="#FEF08A" />
      <rect x="5" y="3" width="4" height="2" fill="#FFCE65" />
      <rect x="3" y="5" width="7" height="2" fill="#FBBF24" />
      <rect x="6" y="7" width="5" height="2" fill="#F59E0B" />
      <rect x="5" y="9" width="4" height="2" fill="#FFCE65" />
      <rect x="4" y="11" width="2" height="2" fill="#FEF08A" />
    </svg>`;
  }
  return `<svg class="v5-px-route-glyph" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="10" height="5" fill="#1D4ED8" />
    <rect x="3" y="7" width="8" height="3" fill="#1D4ED8" />
    <rect x="5" y="10" width="4" height="2" fill="#3B82F6" />
    <rect x="6" y="12" width="2" height="1" fill="#93C5FD" />
    <rect x="3" y="2" width="8" height="2" fill="#93C5FD" />
    <rect x="6" y="5" width="2" height="4" fill="#EFF6FF" />
    <rect x="5" y="6" width="4" height="2" fill="#DBEAFE" />
  </svg>`;
}

interface CassettePalette {
  shell: string;
  shellInner: string;
  rim: string;
  labelBg: string;
  labelBand: string;
  reel: string;
  led: string;
}

const CASSETTE_PALETTES: Record<Archetype, CassettePalette> = {
  barrage: {
    shell: '#132844',
    shellInner: '#0A1529',
    rim: '#67E8F9',
    labelBg: '#0E445E',
    labelBand: '#22D3EE',
    reel: '#67E8F9',
    led: '#A5F3FC',
  },
  echo: {
    shell: '#281748',
    shellInner: '#130B27',
    rim: '#C49BFF',
    labelBg: '#472178',
    labelBand: '#A855F7',
    reel: '#C49BFF',
    led: '#EDE9FE',
  },
  amp: {
    shell: '#352212',
    shellInner: '#1A1008',
    rim: '#FBBF24',
    labelBg: '#6B3F12',
    labelBand: '#F59E0B',
    reel: '#FDE047',
    led: '#FFCE65',
  },
  guard: {
    shell: '#14264A',
    shellInner: '#0A1328',
    rim: '#60A5FA',
    labelBg: '#1D3976',
    labelBand: '#3B82F6',
    reel: '#93C5FD',
    led: '#DBEAFE',
  },
};

/**
 * Pure 8-bit pixel cassette tape SVG (136x96, zero SVG <text>, stepped corners).
 * Top label zone hosts HTML archetype label overlay so typography scales cleanly.
 */
export function renderPixelCassetteSvg(
  archetype: Archetype,
  selected: boolean,
  skin: CardSkin,
): string {
  const p = CASSETTE_PALETTES[archetype];
  const outerRim = selected ? '#FFCE65' : p.rim;
  const screw = selected ? '#FFCE65' : '#8A7FB5';
  const bevel = skin === 'flowers' && selected ? '#FFCE65' : '#FFF8E2';

  return `<svg class="v5-cassette-svg v5-px-cassette-svg" viewBox="0 0 136 96" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Stepped pixel body shadow & outline -->
    <polygon points="4,0 132,0 132,2 134,2 134,4 136,4 136,92 134,92 134,94 132,94 132,96 4,96 4,94 2,94 2,92 0,92 0,4 2,4 2,2 4,2" fill="#070914" />
    <!-- Outer crisp pixel rim -->
    <polygon points="4,2 132,2 132,4 134,4 134,92 132,92 132,94 4,94 4,92 2,92 2,4 4,4" fill="${outerRim}" />
    <!-- Main cassette shell -->
    <rect x="4" y="4" width="128" height="88" fill="${p.shell}" />
    <rect x="6" y="6" width="124" height="84" fill="${p.shellInner}" fill-opacity="0.75" />
    <!-- Top rim highlight -->
    <rect x="8" y="4" width="120" height="2" fill="${bevel}" fill-opacity="${selected ? '0.88' : '0.45'}" />

    <!-- Top sticker zone for crisp HTML archetype overlay -->
    <rect x="8" y="8" width="120" height="31" fill="${p.labelBg}" />
    <rect x="8" y="8" width="120" height="2" fill="${p.rim}" fill-opacity="0.72" />
    <rect x="8" y="36" width="120" height="3" fill="${p.labelBand}" />

    <!-- Dark cassette tape viewport -->
    <rect x="10" y="42" width="116" height="30" fill="#060812" />
    <rect x="10" y="42" width="116" height="2" fill="#312E59" />
    <!-- Center tape viewing window -->
    <rect x="48" y="49" width="40" height="15" fill="${p.shell}" />
    <rect x="50" y="51" width="36" height="11" fill="#0C1124" />
    <rect x="52" y="54" width="32" height="2" fill="${p.rim}" fill-opacity="0.5" />
    <rect x="52" y="58" width="22" height="2" fill="${p.labelBand}" fill-opacity="0.4" />

    <!-- Left 8-tooth pixel spinning reel -->
    <g class="v5-cassette-reel is-left" shape-rendering="crispEdges">
      <rect x="24" y="49" width="16" height="16" fill="#0A0D1C" />
      <rect x="26" y="48" width="12" height="2" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="26" y="64" width="12" height="2" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="23" y="51" width="2" height="12" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="39" y="51" width="2" height="12" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="29" y="54" width="6" height="6" fill="#1E293B" />
      <rect x="27" y="52" width="2" height="2" fill="#FFFDF8" />
      <rect x="35" y="52" width="2" height="2" fill="#FFFDF8" />
      <rect x="27" y="60" width="2" height="2" fill="#FFFDF8" />
      <rect x="35" y="60" width="2" height="2" fill="#FFFDF8" />
    </g>

    <!-- Right 8-tooth pixel spinning reel -->
    <g class="v5-cassette-reel is-right" shape-rendering="crispEdges">
      <rect x="96" y="49" width="16" height="16" fill="#0A0D1C" />
      <rect x="98" y="48" width="12" height="2" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="98" y="64" width="12" height="2" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="95" y="51" width="2" height="12" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="111" y="51" width="2" height="12" fill="${selected ? p.reel : '#94A3B8'}" />
      <rect x="101" y="54" width="6" height="6" fill="#1E293B" />
      <rect x="99" y="52" width="2" height="2" fill="#FFFDF8" />
      <rect x="107" y="52" width="2" height="2" fill="#FFFDF8" />
      <rect x="99" y="60" width="2" height="2" fill="#FFFDF8" />
      <rect x="107" y="60" width="2" height="2" fill="#FFFDF8" />
    </g>

    <!-- Bottom magnetic head trapezoid deck & alignment holes -->
    <polygon points="24,76 112,76 116,92 20,92" fill="#191632" />
    <rect x="24" y="76" width="88" height="2" fill="#4C4476" />
    <rect x="34" y="81" width="5" height="5" fill="#070914" />
    <rect x="97" y="81" width="5" height="5" fill="#070914" />
    <rect x="54" y="81" width="28" height="5" fill="${selected ? p.led : p.rim}" fill-opacity="${selected ? '0.92' : '0.42'}" />

    <!-- 4 Pixel screws -->
    <rect x="6" y="6" width="2" height="2" fill="${screw}" />
    <rect x="128" y="6" width="2" height="2" fill="${screw}" />
    <rect x="6" y="88" width="2" height="2" fill="${screw}" />
    <rect x="128" y="88" width="2" height="2" fill="${screw}" />
  </svg>`;
}

interface TcgPixelPalette {
  bgTop: string;
  bgBot: string;
  rim: string;
  rimDark: string;
  corner: string;
}

const PIXEL_TCG_PALETTES: Record<Archetype, TcgPixelPalette> = {
  barrage: {
    bgTop: '#132848',
    bgBot: '#091224',
    rim: '#67E8F9',
    rimDark: '#164E63',
    corner: '#A5F3FC',
  },
  echo: {
    bgTop: '#29174B',
    bgBot: '#120A24',
    rim: '#C49BFF',
    rimDark: '#581C87',
    corner: '#DDD6FE',
  },
  amp: {
    bgTop: '#362112',
    bgBot: '#160D09',
    rim: '#FBBF24',
    rimDark: '#92400E',
    corner: '#FEF08A',
  },
  guard: {
    bgTop: '#13264D',
    bgBot: '#081126',
    rim: '#60A5FA',
    rimDark: '#1E3A8A',
    corner: '#DBEAFE',
  },
};

/**
 * Pure 8-bit stepped-pixel TCG collectible card frame (168x248).
 * Replaces smooth diagonal strokes with crisp pixelated borders and corner star studs.
 */
export function renderPixelTcgCardFrameSvg(
  archetype: Archetype,
  opts?: { rarity?: CardRarity; upgraded?: boolean; active?: boolean },
): string {
  const p = PIXEL_TCG_PALETTES[archetype];
  const isUpgraded = Boolean(opts?.upgraded);
  const isHigh = opts?.rarity === 'high';
  const rim = isUpgraded || opts?.active ? '#FFCE65' : p.rim;
  const stud = isHigh || isUpgraded ? '#FFCE65' : p.corner;

  return `<svg class="v5-mini-tcg-svg v5-px-tcg-svg" viewBox="0 0 168 248" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Stepped pixel card silhouette -->
    <polygon points="6,0 162,0 162,2 166,2 166,6 168,6 168,242 166,242 166,246 162,246 162,248 6,248 6,246 2,246 2,242 0,242 0,6 2,6 2,2 6,2" fill="#070914" />
    <!-- Outer crisp metal border -->
    <polygon points="6,2 162,2 162,4 166,4 166,242 162,242 162,246 6,246 6,242 2,242 2,4 6,4" fill="${rim}" />
    <!-- Inner shadow bezel & card face -->
    <rect x="4" y="4" width="160" height="240" fill="${p.rimDark}" />
    <rect x="6" y="6" width="156" height="236" fill="${p.bgBot}" />
    <rect x="6" y="6" width="156" height="128" fill="${p.bgTop}" />
    <!-- Top inner glint -->
    <rect x="8" y="6" width="152" height="2" fill="#FFF8E2" fill-opacity="0.48" />
    <rect x="8" y="240" width="152" height="2" fill="#040711" />
    <!-- Corner pixel studs (gold stars on high rarity or upgraded) -->
    <rect x="8" y="8" width="3" height="3" fill="${stud}" />
    <rect x="157" y="8" width="3" height="3" fill="${stud}" />
    <rect x="8" y="237" width="3" height="3" fill="${stud}" />
    <rect x="157" y="237" width="3" height="3" fill="${stud}" />
    <!-- Mid-side TCG notches -->
    <rect x="2" y="120" width="4" height="8" fill="${stud}" />
    <rect x="162" y="120" width="4" height="8" fill="${stud}" />
  </svg>`;
}

/**
 * Stepped pixel octagonal base-damage crest (shape-rendering="crispEdges").
 */
export function renderPixelDmgCrestHtml(
  dmgText: string,
  archetype: Archetype,
  upgraded = false,
): string {
  const rim = upgraded ? '#FFCE65' : PIXEL_TCG_PALETTES[archetype].corner;
  const fill = upgraded ? '#4D2B14' : '#1E1132';
  return `<span class="v5-oct-dmg is-pixel ${upgraded ? 'is-upgraded' : ''}">
    <svg class="v5-oct-dmg-svg" viewBox="0 0 28 28" shape-rendering="crispEdges" aria-hidden="true">
      <polygon points="7,0 21,0 21,2 26,2 26,7 28,7 28,21 26,21 26,26 21,26 21,28 7,28 7,26 2,26 2,21 0,21 0,7 2,7 2,2 7,2" fill="#070914" />
      <polygon points="7,2 21,2 21,4 24,4 24,7 26,7 26,21 24,21 24,24 21,24 21,26 7,26 7,24 4,24 4,21 2,21 2,7 4,7 4,4 7,4" fill="${rim}" />
      <polygon points="8,4 20,4 24,8 24,20 20,24 8,24 4,20 4,8" fill="${fill}" />
      <rect x="8" y="4" width="12" height="2" fill="#FFFDF8" fill-opacity="0.35" />
    </svg>
    <span class="v5-oct-dmg-val">${escapeHtml(dmgText)}</span>
  </span>`;
}

/** Crisp 16x16 pixel right-arrow icon matching renderBackArrowPixelIconSvg */
export function renderForwardArrowPixelIconSvg(skin: CardSkin): string {
  const col = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  const hi = '#FFCE65';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="6" y="2" width="2" height="2" fill="${col}" />
    <rect x="8" y="4" width="2" height="2" fill="${col}" />
    <rect x="10" y="6" width="2" height="4" fill="${hi}" />
    <rect x="3" y="7" width="7" height="2" fill="${col}" />
    <rect x="8" y="10" width="2" height="2" fill="${col}" />
    <rect x="6" y="12" width="2" height="2" fill="${col}" />
  </svg>`;
}

/** Crisp 16x16 pixel close X icon for modal topbars */
export function renderClosePixelIconSvg(skin: CardSkin): string {
  const col = skin === 'flowers' ? '#FBCFE8' : '#E2E8F0';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="3" width="2" height="2" fill="${col}" />
    <rect x="11" y="3" width="2" height="2" fill="${col}" />
    <rect x="5" y="5" width="2" height="2" fill="${col}" />
    <rect x="9" y="5" width="2" height="2" fill="${col}" />
    <rect x="7" y="7" width="2" height="2" fill="#FFCE65" />
    <rect x="5" y="9" width="2" height="2" fill="${col}" />
    <rect x="9" y="9" width="2" height="2" fill="${col}" />
    <rect x="3" y="11" width="2" height="2" fill="${col}" />
    <rect x="11" y="11" width="2" height="2" fill="${col}" />
  </svg>`;
}

/** Crisp 10x10 icebreak crystal pin (replaces unicode/emoji snowflake) */
export function renderIcePixelPinSvg(): string {
  return `<svg class="v5-px-ice-pin" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="1" width="2" height="8" fill="#7DD3FC" />
    <rect x="1" y="4" width="8" height="2" fill="#7DD3FC" />
    <rect x="2" y="2" width="2" height="2" fill="#38BDF8" />
    <rect x="6" y="2" width="2" height="2" fill="#38BDF8" />
    <rect x="2" y="6" width="2" height="2" fill="#38BDF8" />
    <rect x="6" y="6" width="2" height="2" fill="#38BDF8" />
    <rect x="4" y="4" width="2" height="2" fill="#E0F2FE" />
  </svg>`;
}

/**
 * Full-width unified pixel arcade single-column CTA plaque (no 7:3 vertical seam).
 * Used for Workshop Save Order and Boss Intel Confirm.
 */
export function renderPixelArcadeSingleCtaSvg(skin: CardSkin): string {
  const isFlowers = skin === 'flowers';
  const outer = '#100716';
  const rim = isFlowers ? '#FDBA74' : '#93C5FD';
  const fillTop = isFlowers ? '#D9468F' : '#B8346F';
  const fillBot = isFlowers ? '#9D2561' : '#7D224D';
  const hi = isFlowers ? '#FEF08A' : '#E0F2FE';

  return `<svg class="v5-px-cta-svg v5-px-single-cta-svg" viewBox="0 0 320 56" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <polygon points="6,4 314,4 314,6 318,6 318,50 314,50 314,54 6,54 6,50 2,50 2,6 6,6" fill="${outer}" />
    <polygon points="6,2 314,2 314,4 316,4 316,48 314,48 314,50 6,50 6,48 4,48 4,4 6,4" fill="${rim}" />
    <rect x="6" y="4" width="308" height="22" fill="${fillTop}" />
    <rect x="6" y="26" width="308" height="20" fill="${fillBot}" />
    <rect x="8" y="6" width="304" height="2" fill="${hi}" fill-opacity="0.52" />
    <rect x="6" y="44" width="308" height="4" fill="${outer}" fill-opacity="0.55" />
    <rect x="10" y="9" width="2" height="2" fill="#FFCE65" />
    <rect x="308" y="9" width="2" height="2" fill="#FFCE65" />
    <rect x="10" y="39" width="2" height="2" fill="#FFCE65" />
    <rect x="308" y="39" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/**
 * Workshop centerpiece luxury pixel TCG frame (240x320).
 * Stepped multi-bevel corners, L-bracket studs, and side gem notches.
 */
export function renderPixelMasterTcgFrameSvg(
  archetype: Archetype,
  opts?: { rarity?: CardRarity; upgraded?: boolean },
): string {
  const p = PIXEL_TCG_PALETTES[archetype];
  const isUpgraded = Boolean(opts?.upgraded);
  const isHigh = opts?.rarity === 'high';
  const rim = isUpgraded ? '#FFCE65' : p.rim;
  const stud = isHigh || isUpgraded ? '#FFCE65' : p.corner;

  return `<svg class="v5-tcg-frame-svg v5-px-master-tcg-svg" viewBox="0 0 240 320" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <polygon points="8,0 232,0 232,2 236,2 236,6 240,6 240,314 236,314 236,318 232,318 232,320 8,320 8,318 4,318 4,314 0,314 0,6 4,6 4,2 8,2" fill="#060812" />
    <polygon points="8,2 232,2 232,4 236,4 236,8 238,8 238,312 236,312 236,316 232,316 232,318 8,318 8,316 4,316 4,312 2,312 2,8 4,8 4,4 8,4" fill="${rim}" />
    <rect x="4" y="4" width="232" height="312" fill="${p.rimDark}" />
    <rect x="7" y="7" width="226" height="306" fill="${p.bgBot}" />
    <rect x="7" y="7" width="226" height="164" fill="${p.bgTop}" />
    <rect x="9" y="9" width="222" height="302" fill="none" stroke="${rim}" stroke-opacity="0.32" stroke-width="2" />
    <!-- Top & bottom luxury pixel bars -->
    <rect x="14" y="7" width="212" height="2" fill="#FFF8E2" fill-opacity="0.58" />
    <rect x="14" y="311" width="212" height="2" fill="${rim}" fill-opacity="0.45" />
    <!-- L-bracket pixel filigree corners -->
    <rect x="9" y="9" width="14" height="3" fill="${stud}" />
    <rect x="9" y="9" width="3" height="14" fill="${stud}" />
    <rect x="217" y="9" width="14" height="3" fill="${stud}" />
    <rect x="228" y="9" width="3" height="14" fill="${stud}" />
    <rect x="9" y="308" width="14" height="3" fill="${stud}" />
    <rect x="9" y="297" width="3" height="14" fill="${stud}" />
    <rect x="217" y="308" width="14" height="3" fill="${stud}" />
    <rect x="228" y="297" width="3" height="14" fill="${stud}" />
    <!-- Side jewel notches -->
    <rect x="2" y="152" width="5" height="16" fill="${stud}" />
    <rect x="233" y="152" width="5" height="16" fill="${stud}" />
    <rect x="3" y="156" width="3" height="8" fill="#FFFDF8" />
    <rect x="234" y="156" width="3" height="8" fill="#FFFDF8" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit play triangle icon */
export function renderPlayPixelIconSvg(skin: CardSkin): string {
  const fill = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="2" width="2" height="10" fill="${fill}" />
    <rect x="5" y="3" width="2" height="8" fill="${fill}" />
    <rect x="7" y="4" width="2" height="6" fill="${fill}" />
    <rect x="9" y="5" width="2" height="4" fill="#FFCE65" />
    <rect x="11" y="6" width="1" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit pause bars icon */
export function renderPausePixelIconSvg(skin: CardSkin): string {
  const fill = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="2" width="3" height="10" fill="${fill}" />
    <rect x="3" y="2" width="3" height="2" fill="#FFCE65" />
    <rect x="8" y="2" width="3" height="10" fill="${fill}" />
    <rect x="8" y="2" width="3" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 16x14 stepped 8-bit fast-forward twin triangles + stop bar */
export function renderFastForwardPixelIconSvg(skin: CardSkin): string {
  const fill = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="2" height="8" fill="${fill}" />
    <rect x="3" y="4" width="2" height="6" fill="${fill}" />
    <rect x="5" y="5" width="2" height="4" fill="${fill}" />
    <rect x="7" y="6" width="1" height="2" fill="#FFCE65" />
    <rect x="8" y="3" width="2" height="8" fill="${fill}" />
    <rect x="10" y="4" width="2" height="6" fill="${fill}" />
    <rect x="12" y="5" width="2" height="4" fill="#FFCE65" />
    <rect x="14" y="3" width="1.5" height="8" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x18 8-bit iced water-bottle shield emblem */
export function renderPixelBottleShieldPipSvg(): string {
  return `<svg class="v5-px-shield-pip-svg" viewBox="0 0 14 18" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Pixel dark outline -->
    <rect x="5" y="0" width="4" height="1" fill="#08142C" />
    <rect x="4" y="1" width="6" height="3" fill="#08142C" />
    <rect x="1" y="4" width="12" height="11" fill="#08142C" />
    <rect x="2" y="15" width="10" height="2" fill="#08142C" />
    <rect x="5" y="17" width="4" height="1" fill="#08142C" />
    <!-- Ice bottle cap -->
    <rect x="5" y="1" width="4" height="2" fill="#38BDF8" />
    <rect x="5" y="3" width="4" height="1" fill="#BAE6FD" />
    <!-- Bottle-shield body -->
    <rect x="2" y="4" width="10" height="11" fill="#1D4ED8" />
    <rect x="3" y="5" width="8" height="9" fill="#3B82F6" />
    <rect x="3" y="14" width="8" height="2" fill="#1D4ED8" />
    <rect x="5" y="16" width="4" height="1" fill="#60A5FA" />
    <!-- Liquid frost band & specular highlight -->
    <rect x="3" y="7" width="8" height="5" fill="#60A5FA" />
    <rect x="4" y="5" width="2" height="7" fill="#E0F2FE" />
    <rect x="4" y="13" width="1" height="2" fill="#BAE6FD" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit dual opposing horizontal arrows (swap deck) */
export function renderSwapPixelIconSvg(skin: CardSkin): string {
  const fill = skin === 'flowers' ? '#FCE7F3' : '#DBEAFE';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="4" width="8" height="2" fill="${fill}" />
    <rect x="9" y="2" width="2" height="2" fill="#FFCE65" />
    <rect x="11" y="4" width="2" height="2" fill="#FFCE65" />
    <rect x="9" y="6" width="2" height="1" fill="#FFCE65" />
    <rect x="4" y="8" width="8" height="2" fill="${fill}" />
    <rect x="3" y="7" width="2" height="1" fill="#FFCE65" />
    <rect x="1" y="8" width="2" height="2" fill="#FFCE65" />
    <rect x="3" y="10" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit gilded star-anvil emblem (permanent +8 forge) */
export function renderStarForgePixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="6" y="1" width="2" height="2" fill="#FEF08A" />
    <rect x="4" y="3" width="6" height="2" fill="#FFCE65" />
    <rect x="2" y="4" width="10" height="2" fill="#FBBF24" />
    <rect x="5" y="6" width="4" height="2" fill="#FEF08A" />
    <rect x="2" y="9" width="10" height="2" fill="#B45309" />
    <rect x="4" y="11" width="6" height="2" fill="#78350F" />
    <rect x="3" y="9" width="8" height="1" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 stepped square [i] badge replacing circular info icons */
export function renderInfoPixelPinSvg(skin: CardSkin): string {
  const rim = skin === 'flowers' ? '#F9A8D4' : '#93C5FD';
  const bg = skin === 'flowers' ? '#5D2446' : '#1E3A8A';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="1" width="12" height="12" fill="#090D1C" />
    <rect x="2" y="2" width="10" height="10" fill="${rim}" />
    <rect x="3" y="3" width="8" height="8" fill="${bg}" />
    <rect x="6" y="4" width="2" height="2" fill="#FFCE65" />
    <rect x="6" y="7" width="2" height="3" fill="#F8FAFC" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit clapperboard + play triangle for O6 Bilibili jump link */
export function renderClapperJumpPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="2" width="12" height="10" fill="#050812" />
    <rect x="2" y="3" width="10" height="2" fill="#67E8F9" />
    <rect x="4" y="3" width="2" height="2" fill="#082F49" />
    <rect x="8" y="3" width="2" height="2" fill="#082F49" />
    <rect x="2" y="5" width="10" height="6" fill="#082F49" />
    <rect x="5" y="6" width="2" height="4" fill="#FFCE65" />
    <rect x="7" y="7" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit warning triangle replacing warn emojis */
export function renderWarnPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <polygon points="6,1 8,1 8,3 10,3 10,6 12,6 12,9 13,9 13,13 1,13 1,9 2,9 2,6 4,6 4,3 6,3" fill="#451A03" />
    <polygon points="6,3 8,3 8,5 10,5 10,8 11,8 11,11 3,11 3,8 4,8 4,5 6,5" fill="#F59E0B" />
    <rect x="6" y="4" width="2" height="1" fill="#FEF08A" />
    <rect x="6" y="6" width="2" height="3" fill="#090D16" />
    <rect x="6" y="10" width="2" height="1" fill="#090D16" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit checkmark replacing check emojis */
export function renderCheckPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="7" width="2" height="2" fill="#4ADE80" />
    <rect x="4" y="9" width="2" height="2" fill="#FFCE65" />
    <rect x="6" y="7" width="2" height="2" fill="#4ADE80" />
    <rect x="8" y="5" width="2" height="2" fill="#4ADE80" />
    <rect x="10" y="3" width="2" height="2" fill="#BBF7D0" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit clipboard + brass clip replacing clipboard emoji */
export function renderClipboardPixelIconSvg(skin: CardSkin): string {
  const board = skin === 'flowers' ? '#4A173B' : '#1E293B';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="10" height="11" fill="#070914" />
    <rect x="3" y="3" width="8" height="9" fill="${board}" />
    <rect x="5" y="1" width="4" height="3" fill="#FFCE65" />
    <rect x="4" y="6" width="6" height="1" fill="#E2E8F0" />
    <rect x="4" y="8" width="6" height="1" fill="#E2E8F0" />
    <rect x="4" y="10" width="4" height="1" fill="#94A3B8" />
  </svg>`;
}

/** Crisp 8-bit ask.vjoi.cn envelope flap & wax seal strip for S4 Smart Draft offer cards */
export function renderPixelAskboxEnvelopeHeaderSvg(
  archetype: Archetype,
  isPrimary: boolean,
): string {
  const p = PIXEL_TCG_PALETTES[archetype];
  const seal = isPrimary ? '#FFCE65' : p.corner;
  return `<svg class="v5-s4-env-flap-svg" viewBox="0 0 120 14" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="0" width="120" height="2" fill="${p.rimDark}" />
    <polygon points="0,2 120,2 72,11 48,11" fill="${p.bgTop}" />
    <polygon points="4,2 48,10 72,10 116,2 116,4 72,12 48,12 4,4" fill="${p.rim}" fill-opacity="0.7" />
    <rect x="56" y="7" width="8" height="6" fill="#070914" />
    <rect x="57" y="8" width="6" height="4" fill="${seal}" />
  </svg>`;
}

/** Crisp 14x14 golden 8-bit trophy / tower crest replacing mountain emoji */
export function renderTrophyTowerPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="8" height="2" fill="#050812" />
    <rect x="2" y="2" width="10" height="4" fill="#050812" />
    <rect x="1" y="3" width="2" height="3" fill="#B45309" />
    <rect x="11" y="3" width="2" height="3" fill="#B45309" />
    <rect x="3" y="2" width="8" height="4" fill="#F59E0B" />
    <rect x="4" y="2" width="6" height="2" fill="#FEF08A" />
    <rect x="4" y="6" width="6" height="2" fill="#D97706" />
    <rect x="6" y="8" width="2" height="3" fill="#FFCE65" />
    <rect x="4" y="11" width="6" height="2" fill="#92400E" />
    <rect x="3" y="12" width="8" height="1" fill="#050812" />
  </svg>`;
}

/** Crisp 14x14 stepped 8-bit pixel die replacing dice emoji */
export function renderDicePixelIconSvg(skin: CardSkin): string {
  const rim = skin === 'flowers' ? '#F472B6' : '#60A5FA';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="1" width="12" height="12" fill="#050812" />
    <rect x="2" y="2" width="10" height="10" fill="${rim}" />
    <rect x="3" y="3" width="8" height="8" fill="#1E293B" />
    <rect x="4" y="4" width="2" height="2" fill="#FFFDF8" />
    <rect x="6" y="6" width="2" height="2" fill="#FFCE65" />
    <rect x="8" y="8" width="2" height="2" fill="#FFFDF8" />
  </svg>`;
}

/** Crisp 14x14 stepped cyan pixel rewind arrow replacing return arrow glyph */
export function renderRewindPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="4" width="6" height="4" fill="#082F49" />
    <polygon points="1,5 5,1 6,1 6,4 11,4 13,6 13,11 10,11 10,12 5,12 5,10 10,10 10,7 6,7 6,9 5,9" fill="#082F49" />
    <polygon points="2,5 5,2 5,4 10,4 12,6 12,11 10,11 10,6 5,6 5,8" fill="#67E8F9" />
    <rect x="4" y="3" width="1" height="4" fill="#BAE6FD" />
    <rect x="5" y="10" width="5" height="2" fill="#38BDF8" />
  </svg>`;
}

/** Crisp 14x14 twin overlapping TCG cards replacing playing card emoji */
export function renderCardDeckPixelIconSvg(skin: CardSkin): string {
  const accent = skin === 'flowers' ? '#F472B6' : '#60A5FA';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="1" width="7" height="10" fill="#050812" />
    <rect x="2" y="2" width="5" height="8" fill="#64748B" />
    <rect x="5" y="3" width="8" height="10" fill="#050812" />
    <rect x="6" y="4" width="6" height="8" fill="${accent}" />
    <rect x="7" y="5" width="4" height="6" fill="#0F172A" />
    <rect x="8" y="7" width="2" height="2" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 8-bit broadcast headphones replacing headset emoji */
export function renderHeadsetPixelIconSvg(skin: CardSkin): string {
  const cup = skin === 'flowers' ? '#F472B6' : '#38BDF8';
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="8" height="3" fill="#050812" />
    <rect x="4" y="2" width="6" height="2" fill="#94A3B8" />
    <rect x="2" y="3" width="2" height="5" fill="#94A3B8" />
    <rect x="10" y="3" width="2" height="5" fill="#94A3B8" />
    <rect x="1" y="7" width="4" height="5" fill="#050812" />
    <rect x="9" y="7" width="4" height="5" fill="#050812" />
    <rect x="2" y="8" width="2" height="3" fill="${cup}" />
    <rect x="10" y="8" width="2" height="3" fill="${cup}" />
    <rect x="2" y="9" width="1" height="1" fill="#FFCE65" />
    <rect x="11" y="9" width="1" height="1" fill="#FFCE65" />
    <rect x="4" y="11" width="3" height="2" fill="#64748B" />
  </svg>`;
}

/** Crisp 14x14 horned reality-menace emblem replacing crescent moon emoji */
export function renderBossCrownPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="2" height="4" fill="#A78BFA" />
    <rect x="10" y="1" width="2" height="4" fill="#A78BFA" />
    <rect x="6" y="2" width="2" height="3" fill="#FFCE65" />
    <rect x="2" y="4" width="10" height="8" fill="#050812" />
    <rect x="3" y="5" width="8" height="6" fill="#7C3AED" />
    <rect x="4" y="7" width="6" height="2" fill="#050812" />
    <rect x="6" y="7" width="2" height="2" fill="#FB7185" />
    <rect x="3" y="11" width="8" height="2" fill="#050812" />
  </svg>`;
}

/** Crisp 14x14 8-bit padlock replacing lock emoji */
export function renderLockPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="1" width="6" height="5" fill="#050812" />
    <rect x="5" y="2" width="4" height="4" fill="#94A3B8" />
    <rect x="6" y="3" width="2" height="3" fill="#050812" />
    <rect x="2" y="5" width="10" height="8" fill="#050812" />
    <rect x="3" y="6" width="8" height="6" fill="#475569" />
    <rect x="6" y="8" width="2" height="3" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 open Library tome replacing book emoji */
export function renderBookSkinPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="1" y="2" width="12" height="10" fill="#050812" />
    <rect x="2" y="3" width="10" height="8" fill="#3B82F6" />
    <rect x="3" y="4" width="3" height="6" fill="#FEF3C7" />
    <rect x="8" y="4" width="3" height="6" fill="#FEF3C7" />
    <rect x="6" y="3" width="2" height="8" fill="#1D4ED8" />
    <rect x="9" y="5" width="2" height="4" fill="#FFCE65" />
  </svg>`;
}

/** Crisp 14x14 8-bit pixel sakura blossom replacing cherry blossom emoji */
export function renderSakuraSkinPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="1" width="6" height="12" fill="#831843" />
    <rect x="1" y="4" width="12" height="6" fill="#831843" />
    <rect x="5" y="2" width="4" height="3" fill="#F472B6" />
    <rect x="5" y="9" width="4" height="3" fill="#F472B6" />
    <rect x="2" y="5" width="3" height="4" fill="#FBCFE8" />
    <rect x="9" y="5" width="3" height="4" fill="#FBCFE8" />
    <rect x="6" y="6" width="2" height="2" fill="#FEF08A" />
  </svg>`;
}

/** Crisp 14x14 8-bit artist palette / color swatches replacing palette emoji */
export function renderPalettePixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="2" y="2" width="10" height="10" fill="#050812" />
    <rect x="3" y="3" width="8" height="8" fill="#1E293B" />
    <rect x="4" y="4" width="2" height="2" fill="#60A5FA" />
    <rect x="8" y="4" width="2" height="2" fill="#F472B6" />
    <rect x="4" y="8" width="2" height="2" fill="#FFCE65" />
    <rect x="8" y="8" width="2" height="2" fill="#4ADE80" />
  </svg>`;
}

/** Crisp 14x14 8-bit speaker + sound waves or mute cross replacing speaker emojis */
export function renderSpeakerPixelIconSvg(muted: boolean): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <polygon points="1,5 4,5 7,2 8,2 8,12 7,12 4,9 1,9" fill="#050812" />
    <rect x="2" y="6" width="2" height="2" fill="#94A3B8" />
    <polygon points="4,6 6,4 7,4 7,10 6,10 4,8" fill="#F8FAFC" />
    ${
      muted
        ? `<rect x="9" y="4" width="2" height="2" fill="#FB7185" />
           <rect x="11" y="4" width="2" height="2" fill="#FB7185" />
           <rect x="10" y="6" width="2" height="2" fill="#FFCE65" />
           <rect x="9" y="8" width="2" height="2" fill="#FB7185" />
           <rect x="11" y="8" width="2" height="2" fill="#FB7185" />`
        : `<rect x="9" y="5" width="1" height="4" fill="#67E8F9" />
           <rect x="11" y="3" width="2" height="8" fill="#FFCE65" />
           <rect x="11" y="5" width="1" height="4" fill="#050812" />`
    }
  </svg>`;
}

/** Crisp 14x14 crimson pixel trash bin replacing trash can emoji */
export function renderTrashPixelIconSvg(): string {
  return `<svg class="v5-px-mini-icon" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="5" y="1" width="4" height="2" fill="#050812" />
    <rect x="2" y="3" width="10" height="2" fill="#FB7185" />
    <rect x="3" y="5" width="8" height="8" fill="#050812" />
    <rect x="4" y="6" width="6" height="6" fill="#881337" />
    <rect x="5" y="7" width="1" height="4" fill="#FDA4AF" />
    <rect x="8" y="7" width="1" height="4" fill="#FDA4AF" />
  </svg>`;
}

/** Crisp 16x16 dark-UI pixel GitHub Invertocat badge icon for Settings repo entry */
export function renderGithubPixelIconSvg(skin: CardSkin = 'library'): string {
  const fg = skin === 'flowers' ? '#FFF1F2' : '#F8FAFC';
  const cut = skin === 'flowers' ? '#28102E' : '#0C1932';
  return `<svg class="v5-px-mini-icon v5-px-github-icon" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="4" y="1" width="8" height="14" fill="#050812" />
    <rect x="2" y="2" width="12" height="12" fill="#050812" />
    <rect x="1" y="4" width="14" height="8" fill="#050812" />
    <rect x="5" y="2" width="6" height="12" fill="${fg}" />
    <rect x="3" y="3" width="10" height="10" fill="${fg}" />
    <rect x="2" y="5" width="12" height="6" fill="${fg}" />
    <rect x="4" y="3" width="1" height="2" fill="${cut}" />
    <rect x="11" y="3" width="1" height="2" fill="${cut}" />
    <rect x="5" y="4" width="6" height="1" fill="${cut}" />
    <rect x="3" y="5" width="10" height="4" fill="${cut}" />
    <rect x="4" y="9" width="8" height="1" fill="${cut}" />
    <rect x="6" y="10" width="4" height="4" fill="${cut}" />
    <rect x="3" y="10" width="1" height="2" fill="${cut}" />
    <rect x="4" y="11" width="2" height="2" fill="${cut}" />
  </svg>`;
}
