import type { CardSkin } from './battleTypes';

/**
 * Distinct Library night-study pixel backdrop (360x640, pure SVG, zero external assets).
 * Cool blueprint grid wall, rain night window, flanking tall bookshelves, studio cyan LED strip.
 */
export function renderS0LibraryRoomSvg(): string {
  const gridLines: string[] = [];
  for (let x = 24; x < 360; x += 24) {
    gridLines.push(`<rect x="${x}" y="0" width="1" height="440" fill="#18254A" />`);
  }
  for (let y = 24; y < 440; y += 24) {
    gridLines.push(`<rect x="0" y="${y}" width="360" height="1" fill="#18254A" />`);
  }

  // Individual pixel books on flanking shelves (cool blues, cream, slate, rare brass pin)
  const bookPalette = ['#3B82F6', '#60A5FA', '#334155', '#E2E8F0', '#475569', '#818CF8'];
  const bookSpines: string[] = [];
  const shelfYs = [220, 260, 300, 340];
  shelfYs.forEach((sy, rIdx) => {
    for (let i = 0; i < 8; i += 1) {
      const bxL = 10 + i * 7;
      const bxR = 294 + i * 7;
      const h = 24 + ((i + rIdx) % 3) * 3;
      const colL = bookPalette[(i + rIdx) % bookPalette.length];
      const colR = bookPalette[(i * 2 + rIdx + 1) % bookPalette.length];
      bookSpines.push(`<rect x="${bxL}" y="${sy - h}" width="5" height="${h}" fill="${colL}" />`);
      bookSpines.push(`<rect x="${bxL + 1}" y="${sy - h + 4}" width="3" height="2" fill="#0F172A" />`);
      bookSpines.push(`<rect x="${bxR}" y="${sy - h}" width="5" height="${h}" fill="${colR}" />`);
      bookSpines.push(`<rect x="${bxR + 1}" y="${sy - h + 4}" width="3" height="2" fill="#0F172A" />`);
    }
    bookSpines.push(`<rect x="6" y="${sy}" width="64" height="5" fill="#2A1F1D" />`);
    bookSpines.push(`<rect x="6" y="${sy}" width="64" height="2" fill="#4B3732" />`);
    bookSpines.push(`<rect x="290" y="${sy}" width="64" height="5" fill="#2A1F1D" />`);
    bookSpines.push(`<rect x="290" y="${sy}" width="64" height="2" fill="#4B3732" />`);
  });

  // Pixel city skyline inside panoramic rain window
  const skyline = [
    { x: 84, w: 18, h: 96 },
    { x: 104, w: 22, h: 124 },
    { x: 128, w: 16, h: 86 },
    { x: 214, w: 20, h: 108 },
    { x: 236, w: 24, h: 132 },
    { x: 262, w: 16, h: 92 },
  ]
    .map(
      (b) =>
        `<rect x="${b.x}" y="${366 - b.h}" width="${b.w}" height="${b.h}" fill="#0F1833" />` +
        `<rect x="${b.x + 4}" y="${366 - b.h + 10}" width="3" height="4" fill="#60A5FA" fill-opacity="0.7" />` +
        `<rect x="${b.x + 11}" y="${366 - b.h + 22}" width="3" height="4" fill="#38BDF8" fill-opacity="0.55" />` +
        `<rect x="${b.x + 4}" y="${366 - b.h + 36}" width="3" height="4" fill="#FFCE65" fill-opacity="0.75" />`,
    )
    .join('');

  // Crisp pixel raindrops on the panoramic window
  const raindrops = [
    [94, 152], [116, 186], [134, 160], [220, 174], [244, 150], [268, 198],
    [102, 232], [126, 258], [230, 240], [256, 272],
  ]
    .map(
      ([rx, ry]) =>
        `<rect x="${rx}" y="${ry}" width="2" height="8" fill="#7DD3FC" fill-opacity="0.32" />` +
        `<rect x="${rx - 2}" y="${ry + 6}" width="2" height="6" fill="#7DD3FC" fill-opacity="0.24" />`,
    )
    .join('');

  return `<svg class="v5-s0-room-svg is-library" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Base cool midnight wall -->
    <rect width="360" height="640" fill="#090D1C" />
    <rect x="0" y="0" width="360" height="430" fill="#0D142B" />
    ${gridLines.join('')}

    <!-- Acoustic wall panel + cyan LED desk trim -->
    <rect x="76" y="132" width="208" height="240" fill="#080D1F" />
    <rect x="74" y="130" width="212" height="4" fill="#2A3E70" />
    <rect x="74" y="130" width="4" height="244" fill="#23345F" />
    <rect x="282" y="130" width="4" height="244" fill="#23345F" />
    <!-- Window crossbars -->
    <rect x="178" y="134" width="4" height="236" fill="#1E2D54" />
    <rect x="78" y="254" width="204" height="4" fill="#1E2D54" />
    ${skyline}
    ${raindrops}

    <!-- Window upper starlight & authentic 8-bit pixel crescent moon -->
    <rect x="294" y="60" width="8" height="2" fill="#E0E7FF" />
    <rect x="290" y="62" width="8" height="2" fill="#E0E7FF" />
    <rect x="288" y="64" width="6" height="4" fill="#E0E7FF" />
    <rect x="286" y="68" width="6" height="8" fill="#E0E7FF" />
    <rect x="288" y="76" width="8" height="4" fill="#E0E7FF" />
    <rect x="292" y="80" width="10" height="2" fill="#E0E7FF" />
    <rect x="296" y="78" width="6" height="2" fill="#E0E7FF" />
    <rect x="262" y="76" width="3" height="3" fill="#FFCE65" />
    <rect x="64" y="88" width="2" height="2" fill="#93C5FD" />
    <rect x="316" y="96" width="2" height="2" fill="#93C5FD" />

    <!-- Flanking bookshelves frame -->
    <rect x="0" y="168" width="74" height="210" fill="#14111B" />
    <rect x="70" y="168" width="4" height="210" fill="#2F2426" />
    <rect x="286" y="168" width="74" height="210" fill="#14111B" />
    <rect x="286" y="168" width="4" height="210" fill="#2F2426" />
    ${bookSpines}

    <!-- Hanging mini pixel 22:00 clock on left shelf -->
    <rect x="18" y="176" width="38" height="14" fill="#0B132B" />
    <rect x="19" y="177" width="36" height="12" fill="#162850" />
    <rect x="24" y="181" width="6" height="4" fill="#60A5FA" />
    <rect x="33" y="181" width="2" height="4" fill="#FFCE65" />
    <rect x="38" y="181" width="10" height="4" fill="#60A5FA" />

    <!-- Brass desk lamp pixel beam falling toward studio desk -->
    <polygon points="274,234 328,234 344,376 236,376" fill="#FFCE65" fill-opacity="0.06" />

    <!-- Below desk ambient shadow -->
    <rect x="0" y="408" width="360" height="232" fill="#070A14" />
  </svg>`;
}

/**
 * Distinct Library studio desk & foreground props (360x64 viewBox).
 * Left brass lamp, audio mixer equalizer bar, iced water bottle, blue askbox, coaster slot at right.
 */
export function renderS0LibraryDeskSvg(): string {
  return `<svg class="v5-s0-desk-svg is-library" viewBox="0 0 360 64" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Cool walnut/slate studio desk body -->
    <rect x="0" y="14" width="360" height="50" fill="#191625" />
    <rect x="0" y="14" width="360" height="4" fill="#463E5C" />
    <rect x="0" y="18" width="360" height="2" fill="#2A243B" />
    <rect x="0" y="48" width="360" height="16" fill="#110E19" />
    <!-- Subtle wood grain pixels -->
    <rect x="28" y="26" width="32" height="2" fill="#2B253B" />
    <rect x="164" y="34" width="44" height="2" fill="#2B253B" />

    <!-- Low-profile studio props flanking left/right so Joi stays clean -->
    <!-- Brass study lamp base at far left -->
    <rect x="14" y="12" width="18" height="4" fill="#78350F" />
    <rect x="20" y="4" width="4" height="8" fill="#B45309" />
    <rect x="16" y="1" width="14" height="4" fill="#D97706" />
    <rect x="18" y="4" width="10" height="2" fill="#FFCE65" />

    <!-- Low-profile audio mixer beside mic on left -->
    <rect x="94" y="11" width="38" height="6" fill="#0F172A" />
    <rect x="96" y="12" width="34" height="4" fill="#1E293B" />
    <rect x="99" y="13" width="3" height="2" fill="#38BDF8" />
    <rect x="104" y="12" width="3" height="3" fill="#60A5FA" />
    <rect x="109" y="12" width="3" height="3" fill="#FFCE65" />
    <rect x="114" y="13" width="3" height="2" fill="#60A5FA" />
    <rect x="120" y="13" width="6" height="2" fill="#94A3B8" />

    <!-- Flat blue script memo + ask.vjoi.cn brass tray on right-center (zero vertical obstruction) -->
    <rect x="184" y="12" width="24" height="5" fill="#1E3A8A" />
    <rect x="184" y="12" width="24" height="2" fill="#60A5FA" />
    <rect x="202" y="10" width="3" height="3" fill="#FFCE65" />

    <!-- Coaster slot at exact x=224..250 (center 65.8%) for interactive desktop leaf-orange -->
    <rect x="224" y="15" width="26" height="4" fill="#334155" />
    <rect x="226" y="16" width="22" height="2" fill="#64748B" />
  </svg>`;
}

/**
 * Distinct Flowers attic flower-stage backdrop (360x640, pure SVG, zero external assets).
 * Petal-lattice plum wall, arched loft flower window, fairy light garland, warm golden accents.
 */
export function renderS0FlowersRoomSvg(): string {
  const lattice: string[] = [];
  for (let y = 32; y < 420; y += 28) {
    for (let x = 16; x < 350; x += 28) {
      const offset = (y / 28) % 2 === 0 ? 0 : 14;
      lattice.push(`<rect x="${x + offset}" y="${y}" width="3" height="3" fill="#3B163C" />`);
      lattice.push(`<rect x="${x + offset + 3}" y="${y + 3}" width="2" height="2" fill="#4E1D4B" />`);
    }
  }

  // Fairy light bulbs framed in upper-left and upper-right swags (clear of center title)
  const fairyBulbs = [
    [18, 60, '#FFCE65'], [44, 68, '#F9A8D4'], [68, 76, '#FFCE65'],
    [290, 76, '#FFCE65'], [316, 68, '#F9A8D4'], [340, 60, '#FFCE65'],
  ]
    .map(
      ([bx, by, col]) =>
        `<rect x="${bx}" y="${by}" width="5" height="5" fill="${col}" />` +
        `<rect x="${Number(bx) - 1}" y="${Number(by) + 1}" width="7" height="3" fill="${col}" fill-opacity="0.35" />`,
    )
    .join('');

  // Floating petal shelves on left and right
  const shelves = [
    `<rect x="8" y="214" width="60" height="5" fill="#5D2446" />`,
    `<rect x="14" y="198" width="12" height="16" fill="#F472B6" />`,
    `<rect x="16" y="190" width="8" height="8" fill="#FBCFE8" />`,
    `<rect x="34" y="202" width="22" height="12" fill="#FFCE65" />`,
    `<rect x="38" y="205" width="14" height="5" fill="#7C2D12" />`,
    `<rect x="292" y="214" width="60" height="5" fill="#5D2446" />`,
    `<rect x="302" y="198" width="14" height="16" fill="#A855F7" />`,
    `<rect x="322" y="194" width="16" height="20" fill="#FB7185" />`,
    `<rect x="326" y="186" width="8" height="8" fill="#FFCE65" />`,
  ].join('');

  return `<svg class="v5-s0-room-svg is-flowers" viewBox="0 0 360 640" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Base plum-berry attic wall -->
    <rect width="360" height="640" fill="#17071A" />
    <rect x="0" y="0" width="360" height="430" fill="#230B27" />
    ${lattice.join('')}

    <!-- Arched loft window (completely distinct stepped arch geometry) -->
    <rect x="96" y="114" width="168" height="258" fill="#160A24" />
    <rect x="112" y="96" width="136" height="22" fill="#160A24" />
    <rect x="134" y="84" width="92" height="14" fill="#160A24" />
    <!-- Arch border steps -->
    <rect x="92" y="114" width="4" height="260" fill="#7C3468" />
    <rect x="264" y="114" width="4" height="260" fill="#7C3468" />
    <rect x="134" y="80" width="92" height="4" fill="#9D4B83" />
    <rect x="108" y="94" width="26" height="4" fill="#9D4B83" />
    <rect x="226" y="94" width="26" height="4" fill="#9D4B83" />

    <!-- Twilight sky & sakura sill inside arch window -->
    <rect x="104" y="220" width="152" height="144" fill="#2D1242" />
    <rect x="100" y="346" width="160" height="18" fill="#4C1D4B" />
    <rect x="108" y="336" width="20" height="12" fill="#F472B6" />
    <rect x="132" y="338" width="16" height="10" fill="#FBCFE8" />
    <rect x="218" y="336" width="24" height="12" fill="#F472B6" />
    <!-- Floating sakura petals -->
    <rect x="120" y="176" width="4" height="3" fill="#F9A8D4" />
    <rect x="234" y="198" width="4" height="3" fill="#FBCFE8" />
    <rect x="148" y="218" width="3" height="3" fill="#FFCE65" />

    <!-- Authentic 8-bit warm golden crescent moon -->
    <rect x="294" y="60" width="8" height="2" fill="#FFCE65" />
    <rect x="290" y="62" width="8" height="2" fill="#FFCE65" />
    <rect x="288" y="64" width="6" height="4" fill="#FFCE65" />
    <rect x="286" y="68" width="6" height="8" fill="#FFCE65" />
    <rect x="288" y="76" width="8" height="4" fill="#FFCE65" />
    <rect x="292" y="80" width="10" height="2" fill="#FFCE65" />
    <rect x="296" y="78" width="6" height="2" fill="#FFCE65" />

    <!-- Corner fairy light swags (avoiding center title band) -->
    <rect x="10" y="58" width="68" height="2" fill="#5D2446" />
    <rect x="282" y="58" width="68" height="2" fill="#5D2446" />
    ${fairyBulbs}
    ${shelves}

    <!-- Below desk ambient shadow -->
    <rect x="0" y="408" width="360" height="232" fill="#120514" />
  </svg>`;
}

/**
 * Distinct Flowers studio desk & foreground props (360x64 viewBox).
 * Lace desk runner, retro cassette radio, steaming teacup, water bottle, pink ribbon askbox, porcelain saucer.
 */
export function renderS0FlowersDeskSvg(): string {
  // Subtle rose-lace trim along top edge only (keeps lower dock header dark & readable)
  const scallops: string[] = [];
  for (let sx = 98; sx < 218; sx += 10) {
    scallops.push(`<rect x="${sx}" y="18" width="6" height="2" fill="#F9A8D4" fill-opacity="0.7" />`);
  }

  return `<svg class="v5-s0-desk-svg is-flowers" viewBox="0 0 360 64" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Warm rosewood desk -->
    <rect x="0" y="14" width="360" height="50" fill="#32142E" />
    <rect x="0" y="14" width="360" height="4" fill="#8C4872" />
    <rect x="0" y="18" width="360" height="2" fill="#522147" />
    <rect x="0" y="48" width="360" height="16" fill="#210B1E" />

    <!-- Subtle top-rim sakura lace trim -->
    <rect x="96" y="15" width="124" height="3" fill="#FBCFE8" fill-opacity="0.75" />
    ${scallops.join('')}

    <!-- Retro pink & gold cassette radio on far left -->
    <rect x="12" y="5" width="32" height="12" fill="#6D2856" />
    <rect x="14" y="6" width="28" height="10" fill="#A63F7A" />
    <rect x="16" y="8" width="11" height="5" fill="#2A0E24" />
    <rect x="18" y="9" width="3" height="3" fill="#FFCE65" />
    <rect x="22" y="9" width="3" height="3" fill="#FFCE65" />
    <rect x="29" y="8" width="10" height="5" fill="#4A173B" />

    <!-- Low teacup with gentle pixel steam beside mic on left -->
    <rect x="98" y="11" width="14" height="6" fill="#FBCFE8" />
    <rect x="112" y="13" width="3" height="3" fill="#F472B6" />
    <rect x="96" y="16" width="18" height="2" fill="#FCE7F3" />
    <rect x="102" y="6" width="2" height="3" fill="#FDF2F8" fill-opacity="0.6" />
    <rect x="106" y="4" width="2" height="3" fill="#FDF2F8" fill-opacity="0.45" />

    <!-- Low flat ribbon-tied ask.vjoi.cn box on right-center (clear of Joi silhouette) -->
    <rect x="186" y="11" width="26" height="6" fill="#9D174D" />
    <rect x="186" y="11" width="26" height="2" fill="#F472B6" />
    <rect x="197" y="11" width="4" height="6" fill="#FFCE65" />
    <rect x="193" y="9" width="12" height="2" fill="#FFCE65" />

    <!-- Pastel porcelain saucer at exact x=224..250 (center 65.8%) for interactive citrus -->
    <rect x="224" y="15" width="26" height="4" fill="#FBCFE8" />
    <rect x="226" y="16" width="22" height="2" fill="#F472B6" />
  </svg>`;
}

export function renderS0StudioRoomSvg(skin: CardSkin): string {
  return skin === 'flowers' ? renderS0FlowersRoomSvg() : renderS0LibraryRoomSvg();
}

export function renderS0StudioDeskSvg(skin: CardSkin): string {
  return skin === 'flowers' ? renderS0FlowersDeskSvg() : renderS0LibraryDeskSvg();
}
