import type { CardSkin } from './battleTypes';

export type PixelFrameVariant = 'panel' | 'card' | 'pill' | 'chip';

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
  const h = variant === 'pill' ? 36 : variant === 'card' ? 76 : 64;
  const xMax = w - 2;
  const yMax = h - 2;

  return `<svg class="v5-px-frame-svg v5-px-frame-${variant}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Outer pixel stepped outline (2px corner chamfer) -->
    <polygon points="4,0 ${w - 4},0 ${w - 4},2 ${w - 2},2 ${w - 2},4 ${w},4 ${w},${h - 4} ${w - 2},${h - 4} ${w - 2},${h - 2} ${w - 4},${h - 2} ${w - 4},${h} 4,${h} 4,${h - 2} 2,${h - 2} 2,${h - 4} 0,${h - 4} 0,4 2,4 2,2 4,2" fill="${p.outer}" />
    <!-- Inner border step -->
    <polygon points="4,2 ${w - 4},2 ${w - 4},4 ${xMax},4 ${xMax},${h - 4} ${w - 4},${h - 4} ${w - 4},${yMax} 4,${yMax} 4,${h - 4} 2,${h - 4} 2,4 4,4" fill="${p.innerBorder}" />
    <!-- Interior panel fill -->
    <rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="${p.fillBot}" />
    <rect x="4" y="4" width="${w - 8}" height="${Math.floor((h - 8) * 0.56)}" fill="${p.fillTop}" />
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
