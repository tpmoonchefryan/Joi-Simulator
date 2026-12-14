import type { BossId, CardSkin } from './battleTypes';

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

/**
 * S1 Dolly-in Library pixel studio header room (360x256, pure SVG).
 * Shares identical blueprint grid, rain night window, shelves, and 8-bit moon with S0.
 */
export function renderS1LibraryHeaderRoomSvg(): string {
  const gridLines: string[] = [];
  for (let x = 24; x < 360; x += 24) {
    gridLines.push(`<rect x="${x}" y="0" width="1" height="256" fill="#18254A" />`);
  }
  for (let y = 24; y < 256; y += 24) {
    gridLines.push(`<rect x="0" y="${y}" width="360" height="1" fill="#18254A" />`);
  }

  const bookPalette = ['#3B82F6', '#60A5FA', '#334155', '#E2E8F0', '#475569', '#818CF8'];
  const shelves: string[] = [];
  [136, 180, 224].forEach((sy, rIdx) => {
    for (let i = 0; i < 7; i += 1) {
      const bxL = 8 + i * 7;
      const bxR = 300 + i * 7;
      const h = 22 + ((i + rIdx) % 3) * 4;
      shelves.push(`<rect x="${bxL}" y="${sy - h}" width="5" height="${h}" fill="${bookPalette[(i + rIdx) % bookPalette.length]}" />`);
      shelves.push(`<rect x="${bxR}" y="${sy - h}" width="5" height="${h}" fill="${bookPalette[(i * 2 + rIdx + 1) % bookPalette.length]}" />`);
    }
    shelves.push(`<rect x="0" y="${sy}" width="64" height="5" fill="#2A1F1D" />`);
    shelves.push(`<rect x="296" y="${sy}" width="64" height="5" fill="#2A1F1D" />`);
  });

  const skyline = [
    { x: 76, w: 20, h: 96 },
    { x: 100, w: 24, h: 122 },
    { x: 232, w: 22, h: 112 },
    { x: 258, w: 20, h: 92 },
  ]
    .map(
      (b) =>
        `<rect x="${b.x}" y="${234 - b.h}" width="${b.w}" height="${b.h}" fill="#0F1833" />` +
        `<rect x="${b.x + 4}" y="${234 - b.h + 10}" width="3" height="4" fill="#60A5FA" fill-opacity="0.7" />` +
        `<rect x="${b.x + 12}" y="${234 - b.h + 22}" width="3" height="4" fill="#FFCE65" fill-opacity="0.75" />`,
    )
    .join('');

  return `<svg class="v5-bg-svg v5-s1-room-svg is-library" viewBox="0 0 360 256" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="360" height="256" fill="#0A1024" />
    ${gridLines.join('')}

    <!-- Panoramic dolly-in night rain window -->
    <rect x="68" y="42" width="224" height="196" fill="#070C1D" />
    <rect x="64" y="38" width="232" height="4" fill="#2A3E70" />
    <rect x="64" y="42" width="4" height="198" fill="#23345F" />
    <rect x="292" y="42" width="4" height="198" fill="#23345F" />
    <rect x="178" y="42" width="4" height="196" fill="#1E2D54" />
    <rect x="68" y="142" width="224" height="4" fill="#1E2D54" />
    ${skyline}

    <!-- Crisp pixel raindrops -->
    <rect x="92" y="64" width="2" height="8" fill="#7DD3FC" fill-opacity="0.32" />
    <rect x="122" y="88" width="2" height="8" fill="#7DD3FC" fill-opacity="0.28" />
    <rect x="242" y="72" width="2" height="8" fill="#7DD3FC" fill-opacity="0.32" />
    <rect x="268" y="102" width="2" height="8" fill="#7DD3FC" fill-opacity="0.28" />

    <!-- Authentic 8-bit crescent moon & single gold star pin completely clear of shelves -->
    <rect x="314" y="66" width="8" height="2" fill="#E0E7FF" />
    <rect x="310" y="68" width="8" height="2" fill="#E0E7FF" />
    <rect x="308" y="70" width="6" height="4" fill="#E0E7FF" />
    <rect x="306" y="74" width="6" height="8" fill="#E0E7FF" />
    <rect x="308" y="82" width="8" height="4" fill="#E0E7FF" />
    <rect x="312" y="86" width="10" height="2" fill="#E0E7FF" />
    <rect x="284" y="78" width="3" height="3" fill="#FFCE65" />

    <!-- Flanking bookshelves starting at y=98 so moon stays completely clear -->
    <rect x="0" y="98" width="64" height="142" fill="#14111B" />
    <rect x="60" y="98" width="4" height="142" fill="#2F2426" />
    <rect x="296" y="98" width="64" height="142" fill="#14111B" />
    <rect x="296" y="98" width="4" height="142" fill="#2F2426" />
    ${shelves.join('')}
  </svg>`;
}

/**
 * S1 Dolly-in Flowers pixel flower loft room (360x256, pure SVG).
 * Shares petal-lattice wall, stepped arch window, sakura sill, and corner fairy swags with S0.
 */
export function renderS1FlowersHeaderRoomSvg(): string {
  const lattice: string[] = [];
  for (let y = 24; y < 248; y += 26) {
    for (let x = 14; x < 350; x += 26) {
      const offset = (y / 26) % 2 === 0 ? 0 : 13;
      lattice.push(`<rect x="${x + offset}" y="${y}" width="3" height="3" fill="#3B163C" />`);
      lattice.push(`<rect x="${x + offset + 3}" y="${y + 3}" width="2" height="2" fill="#4E1D4B" />`);
    }
  }

  return `<svg class="v5-bg-svg v5-s1-room-svg is-flowers" viewBox="0 0 360 256" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="360" height="256" fill="#210925" />
    ${lattice.join('')}

    <!-- Dolly-in stepped arch flower window -->
    <rect x="86" y="54" width="188" height="184" fill="#160A24" />
    <rect x="106" y="38" width="148" height="20" fill="#160A24" />
    <rect x="82" y="54" width="4" height="186" fill="#7C3468" />
    <rect x="274" y="54" width="4" height="186" fill="#7C3468" />
    <rect x="106" y="34" width="148" height="4" fill="#9D4B83" />
    <rect x="86" y="140" width="188" height="94" fill="#2D1242" />
    <rect x="86" y="218" width="188" height="18" fill="#4C1D4B" />
    <!-- Blooming sakura boxes on window sill -->
    <rect x="92" y="208" width="22" height="12" fill="#F472B6" />
    <rect x="116" y="210" width="18" height="10" fill="#FBCFE8" />
    <rect x="234" y="208" width="26" height="12" fill="#F472B6" />
    <!-- Drifting petals -->
    <rect x="106" y="96" width="4" height="3" fill="#F9A8D4" />
    <rect x="246" y="114" width="4" height="3" fill="#FBCFE8" />
    <rect x="230" y="78" width="3" height="3" fill="#FFCE65" />

    <!-- Flanking flower shelves -->
    <rect x="6" y="142" width="56" height="5" fill="#5D2446" />
    <rect x="14" y="124" width="12" height="18" fill="#F472B6" />
    <rect x="16" y="116" width="8" height="8" fill="#FBCFE8" />
    <rect x="34" y="130" width="20" height="12" fill="#FFCE65" />
    <rect x="298" y="142" width="56" height="5" fill="#5D2446" />
    <rect x="308" y="124" width="14" height="18" fill="#A855F7" />
    <rect x="328" y="120" width="16" height="22" fill="#FB7185" />
    <rect x="332" y="112" width="8" height="8" fill="#FFCE65" />

    <!-- Corner fairy light swags clear of topbar -->
    <rect x="8" y="48" width="60" height="2" fill="#5D2446" />
    <rect x="292" y="48" width="60" height="2" fill="#5D2446" />
    <rect x="18" y="50" width="5" height="5" fill="#FFCE65" />
    <rect x="44" y="54" width="5" height="5" fill="#F9A8D4" />
    <rect x="336" y="50" width="5" height="5" fill="#FFCE65" />

    <!-- Warm golden 8-bit crescent moon below topbar clearance -->
    <rect x="314" y="72" width="8" height="2" fill="#FFCE65" />
    <rect x="310" y="74" width="8" height="2" fill="#FFCE65" />
    <rect x="308" y="76" width="6" height="4" fill="#FFCE65" />
    <rect x="306" y="80" width="6" height="8" fill="#FFCE65" />
    <rect x="308" y="88" width="8" height="4" fill="#FFCE65" />
    <rect x="312" y="92" width="10" height="2" fill="#FFCE65" />
  </svg>`;
}

/** S1 Dolly-in pixel desk surface with grounded prop shadows and leaf citrus */
export function renderS1StudioHeaderDeskSvg(skin: CardSkin): string {
  if (skin === 'flowers') {
    const lace: string[] = [];
    for (let sx = 96; sx < 216; sx += 10) {
      lace.push(`<rect x="${sx}" y="16" width="6" height="2" fill="#F9A8D4" fill-opacity="0.7" />`);
    }
    return `<svg class="v5-desk-svg v5-s1-desk-svg is-flowers" viewBox="0 0 360 48" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="0" y="10" width="360" height="38" fill="#32142E" />
      <rect x="0" y="10" width="360" height="4" fill="#8C4872" />
      <rect x="0" y="14" width="360" height="2" fill="#522147" />
      <!-- Contact shadows under mic & companion -->
      <rect x="26" y="14" width="44" height="4" fill="#1B0819" fill-opacity="0.7" />
      <rect x="272" y="14" width="68" height="4" fill="#1B0819" fill-opacity="0.7" />
      <!-- Sakura lace rim -->
      <rect x="94" y="12" width="124" height="3" fill="#FBCFE8" fill-opacity="0.72" />
      ${lace.join('')}
      <!-- Retro cassette radio left -->
      <rect x="10" y="2" width="30" height="10" fill="#6D2856" />
      <rect x="12" y="3" width="26" height="8" fill="#A63F7A" />
      <rect x="14" y="5" width="9" height="4" fill="#2A0E24" />
      <rect x="15" y="6" width="3" height="2" fill="#FFCE65" />
      <!-- Teacup & ribbon askbox -->
      <rect x="96" y="7" width="14" height="6" fill="#FBCFE8" />
      <rect x="188" y="7" width="24" height="6" fill="#9D174D" />
      <rect x="198" y="7" width="4" height="6" fill="#FFCE65" />
      <!-- Porcelain saucer & pixel leaf citrus -->
      <rect x="224" y="12" width="24" height="3" fill="#FBCFE8" />
      <rect x="234" y="3" width="2" height="2" fill="#78350F" />
      <rect x="236" y="2" width="4" height="2" fill="#22C55E" />
      <rect x="231" y="5" width="10" height="7" fill="#A3E635" />
      <rect x="233" y="6" width="3" height="2" fill="#D9F99D" />
    </svg>`;
  }

  return `<svg class="v5-desk-svg v5-s1-desk-svg is-library" viewBox="0 0 360 48" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="0" y="10" width="360" height="38" fill="#191625" />
    <rect x="0" y="10" width="360" height="4" fill="#463E5C" />
    <rect x="0" y="14" width="360" height="2" fill="#2A243B" />
    <!-- Contact shadows under mic & companion -->
    <rect x="26" y="14" width="44" height="4" fill="#090710" fill-opacity="0.72" />
    <rect x="272" y="14" width="68" height="4" fill="#090710" fill-opacity="0.72" />
    <!-- Brass lamp base left -->
    <rect x="12" y="2" width="12" height="10" fill="#B45309" />
    <rect x="14" y="4" width="8" height="2" fill="#FFCE65" />
    <!-- Low EQ mixer -->
    <rect x="94" y="7" width="36" height="6" fill="#0F172A" />
    <rect x="98" y="9" width="3" height="2" fill="#38BDF8" />
    <rect x="103" y="8" width="3" height="3" fill="#60A5FA" />
    <rect x="108" y="8" width="3" height="3" fill="#FFCE65" />
    <!-- Blue script memo tray -->
    <rect x="188" y="8" width="24" height="5" fill="#1E3A8A" />
    <rect x="206" y="6" width="3" height="3" fill="#FFCE65" />
    <!-- Slate coaster & pixel leaf citrus -->
    <rect x="224" y="12" width="24" height="3" fill="#334155" />
    <rect x="234" y="3" width="2" height="2" fill="#78350F" />
    <rect x="236" y="2" width="4" height="2" fill="#22C55E" />
    <rect x="231" y="5" width="10" height="7" fill="#A3E635" />
    <rect x="233" y="6" width="3" height="2" fill="#D9F99D" />
  </svg>`;
}

export function renderS1StudioHeaderRoomSvg(skin: CardSkin): string {
  return skin === 'flowers' ? renderS1FlowersHeaderRoomSvg() : renderS1LibraryHeaderRoomSvg();
}

interface PixelPedestalPalette {
  shadow: string;
  rim: string;
  ring: string;
  core: string;
  stud: string;
}

/**
 * Stepped pixel horizontal scan-band pedestal (100% pure rect, zero ellipse/blur).
 * Preserves exact battle alignment centers: Enemy (290, 224) and Protagonist (104, 396).
 */
function renderSteppedPixelPedestalSvg(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  cols: PixelPedestalPalette,
): string {
  const parts: string[] = [];
  const step = 2;
  for (let dy = -ry; dy <= ry; dy += step) {
    const t = Math.abs(dy) / Math.max(1, ry);
    const w = Math.max(8, Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t))) * 2);
    const x = Math.round(cx - w * 0.5);
    const y = Math.round(cy + dy);
    parts.push(`<rect x="${x}" y="${y + 3}" width="${w}" height="${step}" fill="${cols.shadow}" fill-opacity="0.88" />`);
  }
  for (let dy = -ry; dy <= ry; dy += step) {
    const t = Math.abs(dy) / Math.max(1, ry);
    const w = Math.max(8, Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t))) * 2);
    const x = Math.round(cx - w * 0.5);
    const y = Math.round(cy + dy);
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${step}" fill="${cols.rim}" />`);
  }
  const innerRx = rx - 4;
  const innerRy = ry - 3;
  for (let dy = -innerRy; dy <= innerRy; dy += step) {
    const t = Math.abs(dy) / Math.max(1, innerRy);
    const w = Math.max(6, Math.round(innerRx * Math.sqrt(Math.max(0, 1 - t * t))) * 2);
    const x = Math.round(cx - w * 0.5);
    const y = Math.round(cy + dy);
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${step}" fill="${cols.ring}" />`);
  }
  const coreRx = rx - 16;
  const coreRy = ry - 7;
  for (let dy = -coreRy; dy <= coreRy; dy += step) {
    const t = Math.abs(dy) / Math.max(1, coreRy);
    const w = Math.max(6, Math.round(coreRx * Math.sqrt(Math.max(0, 1 - t * t))) * 2);
    const x = Math.round(cx - w * 0.5);
    const y = Math.round(cy + dy);
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${step}" fill="${cols.core}" />`);
  }
  // 4 cardinal 3x2 pixel rim studs
  parts.push(`<rect x="${cx - 1}" y="${cy - ry}" width="3" height="2" fill="${cols.stud}" />`);
  parts.push(`<rect x="${cx - 1}" y="${cy + ry - 2}" width="3" height="2" fill="${cols.stud}" />`);
  parts.push(`<rect x="${cx - rx + 2}" y="${cy - 1}" width="3" height="2" fill="${cols.stud}" />`);
  parts.push(`<rect x="${cx + rx - 5}" y="${cy - 1}" width="3" height="2" fill="${cols.stud}" />`);
  return parts.join('');
}

const PROTAGONIST_PEDESTAL_SVG = renderSteppedPixelPedestalSvg(104, 396, 70, 18, {
  shadow: '#070510',
  rim: '#F59E0B',
  ring: '#1B1433',
  core: '#2B204A',
  stud: '#FFCE65',
});

function renderBoss1CommuterPlatformSvg(bossId: BossId = 'boss_1'): string {
  // Stepped dawn sky dither strip around y=148..154
  const dither: string[] = [];
  for (let x = 0; x < 390; x += 6) {
    dither.push(`<rect x="${x}" y="148" width="3" height="2" fill="#14284C" />`);
    dither.push(`<rect x="${x + 3}" y="198" width="3" height="2" fill="#18335E" />`);
  }

  // Misty office towers + cool frost windows (clear of top-left Boss HUD y<145 & pedestal)
  const towers = [
    { x: 4, w: 36, h: 120 },
    { x: 44, w: 44, h: 146 },
    { x: 94, w: 34, h: 112 },
    { x: 136, w: 40, h: 132 },
    { x: 192, w: 46, h: 152 },
    { x: 332, w: 42, h: 138 },
  ]
    .map((t) => {
      const topY = 282 - t.h;
      const wins: string[] = [];
      for (let wy = topY + 10; wy < 270; wy += 16) {
        wins.push(`<rect x="${t.x + 7}" y="${wy}" width="4" height="5" fill="#7DD3FC" fill-opacity="0.28" />`);
        if (t.w > 36) {
          wins.push(`<rect x="${t.x + 21}" y="${wy + 6}" width="4" height="5" fill="#38BDF8" fill-opacity="0.22" />`);
        }
      }
      return `<rect x="${t.x}" y="${topY}" width="${t.w}" height="${t.h}" fill="#0E1A33" />
        <rect x="${t.x}" y="${topY}" width="${t.w}" height="2" fill="#233A66" />${wins.join('')}`;
    })
    .join('');

  // Platform canopy pillars (steel beams holding overhead canopy girder)
  const pillars = `
    <rect x="176" y="48" width="8" height="234" fill="#101B34" />
    <rect x="178" y="48" width="2" height="234" fill="#29406B" />
    <rect x="372" y="48" width="10" height="234" fill="#101B34" />
    <rect x="374" y="48" width="2" height="234" fill="#29406B" />
  `;

  // Yellow tactile commuter platform tiles along edge (y=282..290)
  const tactile: string[] = [];
  for (let tx = 0; tx < 390; tx += 14) {
    tactile.push(`<rect x="${tx}" y="282" width="12" height="8" fill="#FACC15" fill-opacity="0.72" />`);
    tactile.push(`<rect x="${tx + 12}" y="282" width="2" height="8" fill="#0B1326" />`);
    tactile.push(`<rect x="${tx + 2}" y="284" width="3" height="2" fill="#A16207" />`);
    tactile.push(`<rect x="${tx + 7}" y="286" width="3" height="2" fill="#A16207" />`);
  }

  // Stone-tile commuter platform floor (y=290..452)
  const mortar: string[] = [];
  [308, 330, 358, 392, 430].forEach((my) => {
    mortar.push(`<rect x="0" y="${my}" width="390" height="2" fill="#1E2F4F" />`);
  });
  for (let col = 0; col < 10; col += 1) {
    const xTop = 18 + col * 40;
    mortar.push(`<rect x="${xTop}" y="290" width="2" height="40" fill="#1B2B48" />`);
    mortar.push(`<rect x="${xTop - 10}" y="332" width="2" height="60" fill="#1E2F4F" />`);
    mortar.push(`<rect x="${xTop - 22}" y="394" width="2" height="58" fill="#24395E" />`);
  }

  // Drifting pixel frost specks
  const frost = [
    [224, 114], [258, 128], [326, 98], [164, 212], [352, 206],
  ]
    .map(([fx, fy]) => `<rect x="${fx}" y="${fy}" width="3" height="3" fill="#BAE6FD" fill-opacity="0.65" />`)
    .join('');

  const enemyPedestal = renderSteppedPixelPedestalSvg(290, 224, 66, 17, {
    shadow: '#050914',
    rim: '#38BDF8',
    ring: '#0C2442',
    core: '#143863',
    stud: '#BAE6FD',
  });

  return `<svg class="v5-s3-arena-svg is-pixel is-${bossId}" viewBox="0 28 390 424" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- Cold 08:00 dawn sky scan bands -->
    <rect x="0" y="28" width="390" height="86" fill="#081022" />
    <rect x="0" y="114" width="390" height="66" fill="#0D1B36" />
    <rect x="0" y="180" width="390" height="102" fill="#14284C" />
    ${dither.join('')}
    ${towers}
    ${pillars}

    <!-- Overhead station canopy girder & hanging pixel 08:00 clock sign (clear below topbar) -->
    <rect x="0" y="28" width="390" height="20" fill="#0B1326" />
    <rect x="0" y="46" width="390" height="3" fill="#29406B" />
    <rect x="206" y="48" width="2" height="66" fill="#38BDF8" fill-opacity="0.7" />
    <rect x="246" y="48" width="2" height="66" fill="#38BDF8" fill-opacity="0.7" />
    <rect x="197" y="114" width="60" height="18" fill="#071120" />
    <rect x="199" y="116" width="56" height="14" fill="#102344" />
    <rect x="205" y="120" width="8" height="6" fill="#7DD3FC" />
    <rect x="215" y="120" width="8" height="6" fill="#7DD3FC" />
    <rect x="225" y="121" width="2" height="4" fill="#FFCE65" />
    <rect x="229" y="120" width="8" height="6" fill="#7DD3FC" />
    <rect x="239" y="120" width="8" height="6" fill="#7DD3FC" />

    ${frost}

    <!-- Commuter concrete platform edge & mortar grid -->
    <rect x="0" y="282" width="390" height="170" fill="#131E35" />
    ${tactile.join('')}
    ${mortar.join('')}

    ${enemyPedestal}
    ${PROTAGONIST_PEDESTAL_SVG}
  </svg>`;
}

function renderBoss2BedroomSvg(bossId: BossId = 'boss_2'): string {
  // Subtle vertical pixel wallpaper stripes on dark 3AM bedroom wall
  const stripes: string[] = [];
  for (let x = 12; x < 390; x += 22) {
    stripes.push(`<rect x="${x}" y="28" width="2" height="252" fill="#171238" />`);
  }

  // Hardwood floor plank seams (staggered pixel floorboards y=288..452)
  const planks: string[] = [];
  [308, 330, 356, 386, 420].forEach((py, rowIdx) => {
    planks.push(`<rect x="0" y="${py}" width="390" height="2" fill="#1F1942" />`);
    const offset = rowIdx % 2 === 0 ? 18 : 54;
    for (let px = offset; px < 390; px += 76) {
      planks.push(`<rect x="${px}" y="${py - 20}" width="2" height="20" fill="#1B153A" />`);
    }
  });

  const enemyPedestal = renderSteppedPixelPedestalSvg(290, 224, 66, 17, {
    shadow: '#060412',
    rim: '#A78BFA',
    ring: '#1F1445',
    core: '#312063',
    stud: '#DDD6FE',
  });

  return `<svg class="v5-s3-arena-svg is-pixel is-${bossId}" viewBox="0 28 390 424" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- 03:00 AM insomnia bedroom walls -->
    <rect x="0" y="28" width="390" height="110" fill="#08061A" />
    <rect x="0" y="138" width="390" height="82" fill="#110E2C" />
    <rect x="0" y="220" width="390" height="62" fill="#19143E" />
    ${stripes.join('')}

    <!-- Upper-right night bedroom window framing Boss 2 -->
    <rect x="180" y="64" width="188" height="172" fill="#3B2F68" />
    <rect x="186" y="70" width="176" height="158" fill="#060818" />
    <!-- Window divider mullions -->
    <rect x="272" y="70" width="4" height="158" fill="#2A204C" />
    <rect x="186" y="148" width="176" height="4" fill="#2A204C" />
    <!-- Stepped 8-bit crescent moon & stars inside upper-right pane (clear of Boss HUD on 375x667) -->
    <rect x="318" y="88" width="8" height="2" fill="#E9D5FF" />
    <rect x="314" y="90" width="8" height="2" fill="#E9D5FF" />
    <rect x="312" y="92" width="6" height="4" fill="#E9D5FF" />
    <rect x="310" y="96" width="6" height="8" fill="#E9D5FF" />
    <rect x="312" y="104" width="8" height="4" fill="#E9D5FF" />
    <rect x="316" y="108" width="10" height="2" fill="#E9D5FF" />
    <rect x="290" y="96" width="3" height="3" fill="#FFCE65" />
    <rect x="342" y="122" width="2" height="2" fill="#A78BFA" />
    <rect x="238" y="126" width="2" height="2" fill="#C4B5FD" />
    <!-- Pixel window sill -->
    <rect x="176" y="228" width="196" height="8" fill="#4C3B7E" />
    <rect x="176" y="236" width="196" height="3" fill="#1B1336" />

    <!-- Bedside night table silhouette + 03:00 LED alarm clock + mug on left -->
    <rect x="14" y="226" width="118" height="56" fill="#1C1535" />
    <rect x="14" y="224" width="118" height="4" fill="#42336E" />
    <!-- Digital alarm clock showing 03:00 block readout -->
    <rect x="28" y="204" width="44" height="20" fill="#0D0820" />
    <rect x="30" y="206" width="40" height="16" fill="#181038" />
    <rect x="34" y="211" width="6" height="6" fill="#F472B6" />
    <rect x="42" y="211" width="6" height="6" fill="#F472B6" />
    <rect x="50" y="212" width="2" height="4" fill="#FFCE65" />
    <rect x="54" y="211" width="6" height="6" fill="#A78BFA" />
    <rect x="62" y="211" width="6" height="6" fill="#A78BFA" />
    <!-- Ceramic night mug -->
    <rect x="92" y="212" width="14" height="12" fill="#CBD5E1" />
    <rect x="106" y="215" width="4" height="6" fill="#94A3B8" />
    <rect x="94" y="214" width="10" height="3" fill="#F472B6" />

    <!-- Baseboard trim -->
    <rect x="0" y="280" width="390" height="8" fill="#2B1F42" />
    <rect x="0" y="280" width="390" height="2" fill="#523E78" />

    <!-- Dark bedroom hardwood floor + cool moonlight beam band -->
    <rect x="0" y="288" width="390" height="164" fill="#120E28" />
    <polygon points="186,288 362,288 390,378 214,378" fill="#312468" fill-opacity="0.28" />
    ${planks.join('')}

    ${enemyPedestal}
    ${PROTAGONIST_PEDESTAL_SVG}
  </svg>`;
}

function renderBoss3AuditoriumSvg(bossId: BossId = 'boss_3'): string {
  // Acoustic vertical wood slats along seminar wall
  const slats: string[] = [];
  for (let sx = 6; sx < 390; sx += 12) {
    slats.push(`<rect x="${sx}" y="176" width="3" height="104" fill="#241934" />`);
  }

  // Stepped checkered tile floor (y=288..452)
  const tiles: string[] = [];
  const rowYs = [288, 308, 332, 362, 398, 440];
  for (let r = 0; r < rowYs.length - 1; r += 1) {
    const y0 = rowYs[r];
    const h = rowYs[r + 1] - y0;
    for (let c = 0; c < 10; c += 1) {
      if ((r + c) % 2 === 0) {
        tiles.push(`<rect x="${c * 39}" y="${y0}" width="39" height="${h}" fill="#1C1535" />`);
      }
    }
    tiles.push(`<rect x="0" y="${y0}" width="390" height="2" fill="#2D2352" />`);
  }

  const enemyPedestal = renderSteppedPixelPedestalSvg(290, 224, 66, 17, {
    shadow: '#08040E',
    rim: '#F59E0B',
    ring: '#2E162B',
    core: '#47203B',
    stud: '#FEF08A',
  });

  return `<svg class="v5-s3-arena-svg is-pixel is-${bossId}" viewBox="0 28 390 424" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
    <!-- THU 14:00 seminar defense hall wall -->
    <rect x="0" y="28" width="390" height="148" fill="#100B20" />
    <rect x="0" y="176" width="390" height="104" fill="#1A1332" />
    ${slats.join('')}

    <!-- Illuminated defense projection whiteboard behind Boss 3 -->
    <rect x="148" y="64" width="224" height="162" fill="#334155" />
    <rect x="154" y="70" width="212" height="148" fill="#131C31" />
    <!-- Top red DDL warning strip inside slide -->
    <rect x="154" y="70" width="212" height="14" fill="#7F1D1D" />
    <rect x="162" y="75" width="44" height="4" fill="#FCA5A5" />
    <rect x="322" y="75" width="36" height="4" fill="#FDE047" />
    <!-- Slide pixel bullet bars & mini review chart -->
    <rect x="164" y="96" width="68" height="4" fill="#93C5FD" fill-opacity="0.55" />
    <rect x="164" y="108" width="54" height="4" fill="#CBD5E1" fill-opacity="0.4" />
    <rect x="164" y="120" width="62" height="4" fill="#CBD5E1" fill-opacity="0.4" />
    <rect x="164" y="138" width="10" height="32" fill="#F59E0B" fill-opacity="0.5" />
    <rect x="178" y="128" width="10" height="42" fill="#F87171" fill-opacity="0.5" />
    <rect x="192" y="146" width="10" height="24" fill="#38BDF8" fill-opacity="0.5" />
    <!-- Projector screen bottom lip -->
    <rect x="144" y="226" width="232" height="6" fill="#475569" />

    <!-- Reference thesis stacks & lectern silhouette on left -->
    <rect x="18" y="198" width="52" height="82" fill="#2A1D3D" />
    <rect x="14" y="194" width="60" height="6" fill="#7C4A3A" />
    <rect x="26" y="184" width="24" height="10" fill="#991B1B" />
    <rect x="28" y="176" width="20" height="8" fill="#B45309" />
    <rect x="80" y="240" width="34" height="40" fill="#1E1433" />
    <rect x="82" y="232" width="30" height="8" fill="#3B82F6" fill-opacity="0.7" />
    <rect x="84" y="224" width="26" height="8" fill="#F59E0B" fill-opacity="0.7" />

    <!-- Walnut podium stage molding -->
    <rect x="0" y="280" width="390" height="8" fill="#4A2C2A" />
    <rect x="0" y="280" width="390" height="2" fill="#7C4A3A" />

    <!-- Checkered seminar auditorium floor -->
    <rect x="0" y="288" width="390" height="164" fill="#151028" />
    ${tiles.join('')}
    <!-- Warm amber aisle studs -->
    <rect x="18" y="294" width="4" height="3" fill="#F59E0B" fill-opacity="0.65" />
    <rect x="366" y="294" width="4" height="3" fill="#F59E0B" fill-opacity="0.65" />

    ${enemyPedestal}
    ${PROTAGONIST_PEDESTAL_SVG}
  </svg>`;
}

/**
 * Render 3 distinct pure-pixel reality battlegrounds for S3 across all 12 bosses (zero ellipse, zero blur).
 */
export function renderS3PixelRealityArenaSvg(bossId: BossId): string {
  if (bossId === 'boss_2' || bossId === 'boss_6' || bossId === 'boss_9' || bossId === 'boss_11') {
    return renderBoss2BedroomSvg(bossId);
  }
  if (
    bossId === 'boss_3' ||
    bossId === 'boss_7' ||
    bossId === 'boss_8' ||
    bossId === 'boss_10' ||
    bossId === 'boss_12'
  ) {
    return renderBoss3AuditoriumSvg(bossId);
  }
  return renderBoss1CommuterPlatformSvg(bossId);
}

/**
 * Dual-skin 22:00 Return-to-Studio Askbox pixel header room for S4 (360x156, zero ellipse/blur).
 * Preserves window, moon, bookshelves/flower loft, continuous desk, grounded contact shadows & ask.vjoi.cn inbox tray.
 */
export function renderS4ReturnStudioRoomSvg(skin: CardSkin): string {
  if (skin === 'flowers') {
    const lattice: string[] = [];
    for (let y = 16; y < 126; y += 22) {
      for (let x = 14; x < 350; x += 26) {
        const off = ((y / 22) % 2) * 13;
        lattice.push(`<rect x="${x + off}" y="${y}" width="3" height="3" fill="#3B163C" />`);
      }
    }
    const lace: string[] = [];
    for (let sx = 128; sx < 248; sx += 10) {
      lace.push(`<rect x="${sx}" y="131" width="6" height="2" fill="#F9A8D4" fill-opacity="0.72" />`);
    }
    return `<svg class="v5-hdr-bg-svg v5-s4-room-svg is-flowers" viewBox="0 0 360 156" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="360" height="156" fill="#210925" />
      ${lattice.join('')}
      <!-- Stepped attic flower window -->
      <rect x="84" y="30" width="192" height="96" fill="#160A24" />
      <rect x="104" y="20" width="152" height="14" fill="#160A24" />
      <rect x="80" y="30" width="4" height="96" fill="#7C3468" />
      <rect x="276" y="30" width="4" height="96" fill="#7C3468" />
      <rect x="104" y="18" width="152" height="3" fill="#9D4B83" />
      <rect x="84" y="88" width="192" height="38" fill="#2D1242" />
      <!-- Sakura planters & drifting petals -->
      <rect x="90" y="114" width="24" height="10" fill="#F472B6" />
      <rect x="116" y="116" width="16" height="8" fill="#FBCFE8" />
      <rect x="242" y="114" width="24" height="10" fill="#F472B6" />
      <rect x="128" y="54" width="3" height="3" fill="#F9A8D4" />
      <rect x="218" y="64" width="3" height="3" fill="#FBCFE8" />
      <!-- Warm golden 8-bit moon -->
      <rect x="252" y="34" width="8" height="2" fill="#FFCE65" />
      <rect x="248" y="36" width="8" height="2" fill="#FFCE65" />
      <rect x="246" y="38" width="6" height="4" fill="#FFCE65" />
      <rect x="244" y="42" width="6" height="6" fill="#FFCE65" />
      <rect x="246" y="48" width="8" height="3" fill="#FFCE65" />
      <rect x="250" y="51" width="10" height="2" fill="#FFCE65" />
      <!-- Flanking flower shelves & fairy lights -->
      <rect x="6" y="76" width="54" height="4" fill="#5D2446" />
      <rect x="14" y="62" width="12" height="14" fill="#F472B6" />
      <rect x="34" y="66" width="18" height="10" fill="#FFCE65" />
      <rect x="300" y="76" width="54" height="4" fill="#5D2446" />
      <rect x="308" y="62" width="14" height="14" fill="#A855F7" />
      <rect x="328" y="58" width="14" height="18" fill="#FB7185" />
      <rect x="18" y="32" width="4" height="4" fill="#FFCE65" />
      <rect x="44" y="36" width="4" height="4" fill="#F9A8D4" />
      <rect x="336" y="32" width="4" height="4" fill="#FFCE65" />
      <!-- Continuous rosewood studio desk -->
      <rect x="0" y="124" width="360" height="32" fill="#32142E" />
      <rect x="0" y="124" width="360" height="4" fill="#8C4872" />
      <rect x="0" y="128" width="360" height="2" fill="#522147" />
      <rect x="128" y="127" width="120" height="3" fill="#FBCFE8" fill-opacity="0.72" />
      ${lace.join('')}
      <!-- Grounded contact shadows under Zhouxin (left) and Mic+Joi (right) -->
      <rect x="12" y="128" width="66" height="4" fill="#1B0819" fill-opacity="0.72" />
      <rect x="252" y="128" width="96" height="4" fill="#1B0819" fill-opacity="0.72" />
      <!-- Pink-and-gold ask.vjoi.cn pixel askbox mail tray -->
      <rect x="86" y="118" width="32" height="8" fill="#9D174D" />
      <rect x="86" y="118" width="32" height="2" fill="#F472B6" />
      <rect x="100" y="118" width="4" height="8" fill="#FFCE65" />
      <rect x="94" y="115" width="16" height="3" fill="#FFCE65" />
      <rect x="89" y="121" width="8" height="2" fill="#FCE7F3" />
    </svg>`;
  }

  const gridLines: string[] = [];
  for (let x = 24; x < 360; x += 24) {
    gridLines.push(`<rect x="${x}" y="0" width="1" height="124" fill="#18254A" />`);
  }
  for (let y = 24; y < 124; y += 24) {
    gridLines.push(`<rect x="0" y="${y}" width="360" height="1" fill="#18254A" />`);
  }
  const bookCols = ['#3B82F6', '#60A5FA', '#334155', '#E2E8F0', '#475569'];
  const books: string[] = [];
  [78, 114].forEach((sy, rIdx) => {
    for (let i = 0; i < 6; i += 1) {
      const h = 16 + ((i + rIdx) % 3) * 3;
      books.push(`<rect x="${8 + i * 7}" y="${sy - h}" width="5" height="${h}" fill="${bookCols[(i + rIdx) % bookCols.length]}" />`);
      books.push(`<rect x="${304 + i * 7}" y="${sy - h}" width="5" height="${h}" fill="${bookCols[(i * 2 + rIdx) % bookCols.length]}" />`);
    }
    books.push(`<rect x="4" y="${sy}" width="56" height="4" fill="#2A1F1D" />`);
    books.push(`<rect x="298" y="${sy}" width="58" height="4" fill="#2A1F1D" />`);
  });

  return `<svg class="v5-hdr-bg-svg v5-s4-room-svg is-library" viewBox="0 0 360 156" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="360" height="156" fill="#0A1024" />
    ${gridLines.join('')}
    <!-- Night rain studio window -->
    <rect x="68" y="28" width="224" height="98" fill="#070C1D" />
    <rect x="64" y="25" width="232" height="3" fill="#2A3E70" />
    <rect x="64" y="28" width="4" height="98" fill="#23345F" />
    <rect x="292" y="28" width="4" height="98" fill="#23345F" />
    <rect x="178" y="28" width="3" height="98" fill="#1E2D54" />
    <rect x="68" y="78" width="224" height="3" fill="#1E2D54" />
    <!-- Skyline & pixel rain -->
    <rect x="82" y="72" width="18" height="54" fill="#0F1833" />
    <rect x="104" y="58" width="22" height="68" fill="#0F1833" />
    <rect x="110" y="68" width="3" height="4" fill="#60A5FA" fill-opacity="0.7" />
    <rect x="230" y="64" width="22" height="62" fill="#0F1833" />
    <rect x="256" y="74" width="18" height="52" fill="#0F1833" />
    <rect x="238" y="74" width="3" height="4" fill="#FFCE65" fill-opacity="0.72" />
    <rect x="94" y="42" width="2" height="6" fill="#7DD3FC" fill-opacity="0.32" />
    <rect x="218" y="46" width="2" height="6" fill="#7DD3FC" fill-opacity="0.32" />
    <!-- 8-bit crescent moon & starlight -->
    <rect x="270" y="42" width="6" height="2" fill="#E0E7FF" />
    <rect x="266" y="44" width="6" height="2" fill="#E0E7FF" />
    <rect x="264" y="46" width="4" height="6" fill="#E0E7FF" />
    <rect x="266" y="52" width="6" height="2" fill="#E0E7FF" />
    <rect x="270" y="54" width="8" height="2" fill="#E0E7FF" />
    <rect x="248" y="44" width="3" height="3" fill="#FFCE65" />
    <!-- Flanking bookshelves -->
    <rect x="0" y="48" width="62" height="78" fill="#14111B" />
    <rect x="298" y="48" width="62" height="78" fill="#14111B" />
    ${books.join('')}
    <!-- Continuous walnut desk -->
    <rect x="0" y="124" width="360" height="32" fill="#191625" />
    <rect x="0" y="124" width="360" height="4" fill="#463E5C" />
    <rect x="0" y="128" width="360" height="2" fill="#2A243B" />
    <!-- Grounded contact shadows under Zhouxin (left) and Mic+Joi (right) -->
    <rect x="12" y="128" width="66" height="4" fill="#090710" fill-opacity="0.75" />
    <rect x="252" y="128" width="96" height="4" fill="#090710" fill-opacity="0.75" />
    <!-- Blue-and-brass ask.vjoi.cn letter inbox tray -->
    <rect x="86" y="118" width="32" height="8" fill="#1E3A8A" />
    <rect x="86" y="118" width="32" height="2" fill="#60A5FA" />
    <rect x="90" y="121" width="12" height="2" fill="#E2E8F0" />
    <rect x="108" y="116" width="5" height="4" fill="#FFCE65" />
  </svg>`;
}
