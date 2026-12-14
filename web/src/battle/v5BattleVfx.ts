import { escapeHtml } from '../assets/assetRegistry.ts';
import type { BattleCardDef, BossId } from './battleTypes.ts';
import { renderPixelBottleShieldPipSvg } from './v5PixelChrome.ts';
import {
  CARD_VFX_CATALOG,
  getCardVisualTupleKey,
  renderVfxPropSvg,
  type CardSpecificVfxSpec,
  type ImpactCrestKind,
  type VfxPropId,
  type VfxShowMode,
  type VfxTrajectoryKind,
  type WeaponSvgKind,
} from './v5CardVfxCatalog.ts';

export type {
  CardSpecificVfxSpec,
  ImpactCrestKind,
  VfxPropId,
  VfxShowMode,
  VfxTrajectoryKind,
  WeaponSvgKind,
};

export interface CardVfxProfile {
  cardId: string;
  visualTupleKey: string;
  signatureId: string;
  motifKind: VfxPropId;
  secondaryProp: VfxPropId;
  pattern: WeaponSvgKind;
  impactCrest: ImpactCrestKind;
  trajectory: VfxTrajectoryKind;
  showMode: VfxShowMode;
  calloutTag: string;
  projectileCount: number;
  arcBendPx: number;
  spinDeg: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  hasScreenFlare: boolean;
}

const FALLBACK_SPEC: CardSpecificVfxSpec = {
  primaryProp: 'danmaku_cloud',
  secondaryProp: 'firework_burst',
  weaponSvgKind: 'rapid_rail_stream',
  impactCrestKind: 'starburst_8',
  trajectory: 'high_arc',
  showMode: 'barrage_stream',
  primaryHex: '#67E8F9',
  secondaryHex: '#22D3EE',
  calloutTag: '✦回忆连击',
  projectileCount: 4,
  spinDeg: 180,
  arcBendPx: -28,
  hasScreenFlare: false,
};

export function getCardVfxProfile(card: BattleCardDef): CardVfxProfile {
  const spec = CARD_VFX_CATALOG[card.id] || FALLBACK_SPEC;
  const visualTupleKey = getCardVisualTupleKey(spec);
  return {
    cardId: card.id,
    visualTupleKey,
    signatureId: visualTupleKey,
    motifKind: spec.primaryProp,
    secondaryProp: spec.secondaryProp,
    pattern: spec.weaponSvgKind,
    impactCrest: spec.impactCrestKind,
    trajectory: spec.trajectory,
    showMode: spec.showMode,
    calloutTag: spec.calloutTag,
    projectileCount: spec.projectileCount,
    arcBendPx: spec.arcBendPx,
    spinDeg: spec.spinDeg,
    primaryColor: spec.primaryHex,
    secondaryColor: spec.secondaryHex,
    glowColor: `${spec.primaryHex}CC`,
    hasScreenFlare: spec.hasScreenFlare,
  };
}

export function renderMotifGlyphSvg(motif: VfxPropId, c1: string, c2: string): string {
  return renderVfxPropSvg(motif, c1, c2);
}

/**
 * 10 pre-rendered vector weapon/energy path choreographies & 6 Boss impact crests
 * mapped onto exact S3 viewBox (0 28 390 424):
 * - Wand origin: (135, 340)
 * - Boss center: (290, 174)
 */
function renderArenaWeaponSvgScaffold(): string {
  return `
    <svg class="v5-s3-weapon-svg" viewBox="0 28 390 424" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="v5WeaponGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>

      <!-- 10 Weapon & Energy Path Choreographies -->
      <g class="v5-weapon-g" data-vfx-weapon="rapid_rail_stream" filter="url(#v5WeaponGlow)">
        <path d="M135 340 Q 186 250 288 174" fill="none" stroke="var(--vfx-c1, #67E8F9)" stroke-width="4" stroke-dasharray="18 10" stroke-linecap="round"/>
        <path d="M142 346 Q 214 276 294 180" fill="none" stroke="var(--vfx-c2, #22D3EE)" stroke-width="3" stroke-dasharray="14 10" stroke-linecap="round"/>
        <path d="M128 332 Q 198 228 282 168" fill="none" stroke="#FFFDF8" stroke-width="2.2" stroke-dasharray="10 12" stroke-linecap="round"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="fan_card_barrage" filter="url(#v5WeaponGlow)">
        <path d="M135 340 Q 160 218 286 172" fill="none" stroke="var(--vfx-c1, #67E8F9)" stroke-width="3" stroke-linecap="round"/>
        <path d="M135 340 Q 192 238 290 174" fill="none" stroke="#FFFDF8" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M135 340 Q 225 262 292 178" fill="none" stroke="var(--vfx-c2, #F472B6)" stroke-width="3" stroke-linecap="round"/>
        <path d="M135 340 Q 254 288 296 184" fill="none" stroke="var(--vfx-c1, #67E8F9)" stroke-width="2.2" stroke-dasharray="8 8" stroke-linecap="round"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="helix_echo_ribbons" filter="url(#v5WeaponGlow)">
        <path d="M135 340 C 168 270, 212 315, 224 252 C 236 196, 266 218, 290 174" fill="none" stroke="var(--vfx-c1, #D8B4FE)" stroke-width="4" stroke-linecap="round"/>
        <path d="M135 340 C 190 315, 178 242, 228 248 C 266 254, 248 190, 290 174" fill="none" stroke="var(--vfx-c2, #A855F7)" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="226" cy="250" r="14" fill="none" stroke="#FFFDF8" stroke-width="2" stroke-dasharray="5 4"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="resonance_mandala_arc" filter="url(#v5WeaponGlow)">
        <circle cx="135" cy="340" r="32" fill="none" stroke="var(--vfx-c1, #D8B4FE)" stroke-width="2.5" stroke-dasharray="10 6"/>
        <path d="M150 326 A 140 140 0 0 1 286 176" fill="none" stroke="var(--vfx-c2, #C084FC)" stroke-width="5" stroke-linecap="round"/>
        <path d="M168 312 A 116 116 0 0 1 288 184" fill="none" stroke="#FFFDF8" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="290" cy="174" r="38" fill="none" stroke="var(--vfx-c1, #D8B4FE)" stroke-width="2.6" stroke-dasharray="8 5"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="prism_hyper_lance" filter="url(#v5WeaponGlow)">
        <polygon points="135,340 282,162 298,184" fill="var(--vfx-c1, #FDE047)" fill-opacity="0.72"/>
        <line x1="135" y1="340" x2="290" y2="174" stroke="#FFFDF8" stroke-width="7" stroke-linecap="round"/>
        <line x1="135" y1="340" x2="290" y2="174" stroke="var(--vfx-c2, #F59E0B)" stroke-width="13" stroke-opacity="0.45" stroke-linecap="round"/>
        <polygon points="135,320 145,334 159,340 145,346 135,360 125,346 111,340 125,334" fill="#FFFDF8" stroke="var(--vfx-c1, #FDE047)" stroke-width="1.8"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="orbital_comet_drop" filter="url(#v5WeaponGlow)">
        <path d="M135 340 Q 175 110 290 174" fill="none" stroke="var(--vfx-c2, #FB923C)" stroke-width="4.5" stroke-dasharray="14 6" stroke-linecap="round"/>
        <path d="M250 48 L 290 174" stroke="#FFFDF8" stroke-width="8" stroke-linecap="round"/>
        <path d="M250 48 L 290 174" stroke="var(--vfx-c1, #FDE047)" stroke-width="16" stroke-opacity="0.42" stroke-linecap="round"/>
        <circle cx="290" cy="174" r="24" fill="var(--vfx-c1, #FDE047)" fill-opacity="0.48" stroke="#FFFDF8" stroke-width="2.5"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="zig_volt_lightning" filter="url(#v5WeaponGlow)">
        <polyline points="135,340 162,288 188,302 212,240 242,254 264,198 290,174" fill="none" stroke="var(--vfx-c1, #67E8F9)" stroke-width="7" stroke-opacity="0.55" stroke-linejoin="round"/>
        <polyline points="135,340 162,288 188,302 212,240 242,254 264,198 290,174" fill="none" stroke="#FFFDF8" stroke-width="3" stroke-linejoin="round"/>
        <polyline points="145,336 178,274 205,286 238,224 272,214 290,174" fill="none" stroke="var(--vfx-c2, #FDE047)" stroke-width="2.2" stroke-linejoin="round"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="scissor_x_cleave" filter="url(#v5WeaponGlow)">
        <path d="M135 340 L 290 174" stroke="var(--vfx-c1, #93C5FD)" stroke-width="2.5" stroke-dasharray="10 6"/>
        <path d="M242 132 Q 290 170 338 218" fill="none" stroke="#FFFDF8" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M338 130 Q 290 172 242 216" fill="none" stroke="var(--vfx-c2, #38BDF8)" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M248 136 L 332 212 M332 136 L 248 212" stroke="var(--vfx-c1, #93C5FD)" stroke-width="11" stroke-opacity="0.32" stroke-linecap="round"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="glacial_spear_counter" filter="url(#v5WeaponGlow)">
        <polygon points="135,302 168,320 168,358 135,376 102,358 102,320" fill="var(--vfx-c1, #93C5FD)" fill-opacity="0.22" stroke="#E0F2FE" stroke-width="2.4"/>
        <polygon points="135,340 282,164 304,160 296,184" fill="var(--vfx-c1, #93C5FD)" stroke="#FFFDF8" stroke-width="2.2"/>
        <line x1="145" y1="330" x2="292" y2="172" stroke="#FFFDF8" stroke-width="3.6"/>
      </g>

      <g class="v5-weapon-g" data-vfx-weapon="supernova_crystal_burst" filter="url(#v5WeaponGlow)">
        <line x1="135" y1="340" x2="290" y2="174" stroke="var(--vfx-c1, #FDE047)" stroke-width="3.6"/>
        <polygon points="290,118 304,160 346,174 304,188 290,230 276,188 234,174 276,160" fill="var(--vfx-c1, #FDE047)" fill-opacity="0.45" stroke="#FFFDF8" stroke-width="2"/>
        <circle cx="290" cy="174" r="44" fill="none" stroke="var(--vfx-c2, #F472B6)" stroke-width="2.6" stroke-dasharray="10 6"/>
      </g>

      <!-- 6 Impact Burst Crests at Boss Core (290, 174) -->
      <g class="v5-crest-g" data-vfx-crest="starburst_8" transform="translate(290 174)">
        <polygon points="0,-54 11,-15 48,-36 18,-4 54,0 18,4 48,36 11,15 0,54 -11,15 -48,36 -18,4 -54,0 -18,-4 -48,-36 -11,-15" fill="var(--vfx-c1, #FDE047)" fill-opacity="0.42" stroke="#FFFDF8" stroke-width="2"/>
      </g>
      <g class="v5-crest-g" data-vfx-crest="hex_shatter" transform="translate(290 174)">
        <polygon points="0,-48 42,-24 42,24 0,48 -42,24 -42,-24" fill="var(--vfx-c2, #3B82F6)" fill-opacity="0.28" stroke="var(--vfx-c1, #93C5FD)" stroke-width="2.8"/>
        <line x1="-42" y1="-24" x2="42" y2="24" stroke="#FFFDF8" stroke-width="2"/>
        <line x1="42" y1="-24" x2="-42" y2="24" stroke="#FFFDF8" stroke-width="2"/>
      </g>
      <g class="v5-crest-g" data-vfx-crest="sonic_ripples" transform="translate(290 174)">
        <circle cx="0" cy="0" r="24" fill="none" stroke="#FFFDF8" stroke-width="3"/>
        <circle cx="0" cy="0" r="40" fill="none" stroke="var(--vfx-c1, #67E8F9)" stroke-width="2.6" stroke-dasharray="10 5"/>
        <circle cx="0" cy="0" r="56" fill="none" stroke="var(--vfx-c2, #A855F7)" stroke-width="2" stroke-dasharray="6 6"/>
      </g>
      <g class="v5-crest-g" data-vfx-crest="cross_slash_x" transform="translate(290 174)">
        <line x1="-46" y1="-40" x2="46" y2="40" stroke="#FFFDF8" stroke-width="6" stroke-linecap="round"/>
        <line x1="46" y1="-40" x2="-46" y2="40" stroke="var(--vfx-c1, #FDE047)" stroke-width="6" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="18" fill="var(--vfx-c2, #F472B6)" fill-opacity="0.45"/>
      </g>
      <g class="v5-crest-g" data-vfx-crest="danmaku_firework" transform="translate(290 174)">
        <path d="M0,-50 L0,-24 M35,-35 L18,-18 M50,0 L24,0 M35,35 L18,18 M0,50 L0,24 M-35,35 L-18,18 M-50,0 L-24,0 M-35,-35 L-18,-18" stroke="var(--vfx-c1, #67E8F9)" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="16" fill="none" stroke="#FFFDF8" stroke-width="2.2"/>
      </g>
      <g class="v5-crest-g" data-vfx-crest="crown_nova" transform="translate(290 174)">
        <polygon points="0,-52 16,-16 52,-16 24,8 34,46 0,24 -34,46 -24,8 -52,-16 -16,-16" fill="var(--vfx-c1, #FDE047)" fill-opacity="0.38" stroke="#FFFDF8" stroke-width="2.2"/>
        <circle cx="0" cy="0" r="32" fill="none" stroke="var(--vfx-c2, #F59E0B)" stroke-width="2.5"/>
      </g>
    </svg>
  `;
}

export interface S3VfxController {
  playSlotCast: (card: BattleCardDef, slotIdx: number, speedFactor: number) => void;
  playMainAttack: (
    card: BattleCardDef,
    dmg: number,
    highlight: boolean,
    suppressed: boolean,
    speedFactor: number
  ) => void;
  playBarrageVolley: (
    card: BattleCardDef,
    hitsCount: number,
    totalDmg: number,
    fromDev02: boolean,
    speedFactor: number
  ) => void;
  playEchoRetrigger: (
    sourceCard: BattleCardDef,
    targetCard: BattleCardDef,
    targetSlotIdx: number,
    dmg: number,
    isFinisher: boolean,
    speedFactor: number
  ) => void;
  updateShieldOrbit: (shieldsAfter: number, speedFactor: number) => void;
  playGuardAttack: (
    card: BattleCardDef | undefined,
    kind: 'pierce' | 'burst' | 'reflect',
    stacks: number,
    dmg: number,
    speedFactor: number
  ) => void;
  playArmorShatter: (speedFactor: number) => void;
  playBossDisruption: (
    bossId: BossId,
    kind: 'suppress' | 'warning' | 'blocked' | 'hit',
    reflectDmg: number,
    speedFactor: number
  ) => void;
  clearAll: () => void;
}

export function createS3VfxController(
  vfxLayer: HTMLElement | null,
  getReducedMotion: () => boolean,
  getCardArtUrlFn: (cardId: string) => string
): S3VfxController {
  if (!vfxLayer) {
    const noop = () => {};
    return {
      playSlotCast: noop,
      playMainAttack: noop,
      playBarrageVolley: noop,
      playEchoRetrigger: noop,
      updateShieldOrbit: noop,
      playGuardAttack: noop,
      playArmorShatter: noop,
      playBossDisruption: noop,
      clearAll: noop,
    };
  }

  vfxLayer.innerHTML = `
    <div class="v5-vfx-stage-flare" data-vfx-flare></div>
    ${renderArenaWeaponSvgScaffold()}
    <div class="v5-vfx-cast-holo" data-vfx-holo>
      <div class="v5-vfx-holo-callout" data-vfx-holo-callout></div>
      <img class="v5-pixel-svg v5-vfx-holo-art" data-vfx-holo-img src="" alt="" decoding="async" />
      <div class="v5-vfx-holo-meta">
        <span class="v5-vfx-holo-motif" data-vfx-holo-motif></span>
        <span class="v5-vfx-holo-name" data-vfx-holo-name></span>
      </div>
      <div class="v5-vfx-holo-effect" data-vfx-holo-effect></div>
    </div>
    <div class="v5-vfx-construct" data-vfx-construct data-mode="">
      <div class="v5-vfx-construct-aura" aria-hidden="true"></div>
      <div class="v5-vfx-construct-frame">
        <span class="v5-vfx-construct-prop" data-vfx-construct-prop></span>
        <span class="v5-vfx-construct-subprop" data-vfx-construct-subprop></span>
      </div>
      <div class="v5-vfx-construct-tag" data-vfx-construct-tag></div>
    </div>
    <div class="v5-vfx-shield-orbit" data-vfx-shields>
      ${[0, 1, 2, 3, 4].map((i) => `<span class="v5-vfx-shield-pip p${i}" data-shield-pip="${i}">${renderPixelBottleShieldPipSvg()}</span>`).join('')}
    </div>
    <div class="v5-vfx-echo-tether" data-vfx-echo-tether></div>
    <div class="v5-vfx-boss-wave" data-vfx-boss-wave></div>
    ${Array.from({ length: 7 })
      .map(
        (_, i) => `
      <div class="v5-vfx-proj" data-vfx-proj="${i}">
        <span class="v5-vfx-proj-icon" data-proj-icon></span>
        <span class="v5-vfx-proj-dm" data-proj-dm></span>
      </div>`
      )
      .join('')}
    <div class="v5-vfx-impact-core" data-vfx-impact>
      <span class="v5-vfx-ring r1" data-vfx-ring1></span>
      <span class="v5-vfx-ring r2" data-vfx-ring2></span>
      ${Array.from({ length: 6 })
        .map((_, i) => `<span class="v5-vfx-spark s${i}" data-vfx-spark="${i}"></span>`)
        .join('')}
    </div>
    <div class="v5-s3-dmg-pill" data-s3-dmg-pill></div>
  `;

  const flareEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-flare]');
  const holoEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo]');
  const holoImg = vfxLayer.querySelector<HTMLImageElement>('[data-vfx-holo-img]');
  const holoCallout = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-callout]');
  const holoMotif = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-motif]');
  const holoName = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-name]');
  const holoEffect = vfxLayer.querySelector<HTMLElement>('[data-vfx-holo-effect]');
  const constructEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-construct]');
  const constructProp = vfxLayer.querySelector<HTMLElement>('[data-vfx-construct-prop]');
  const constructSubprop = vfxLayer.querySelector<HTMLElement>('[data-vfx-construct-subprop]');
  const constructTag = vfxLayer.querySelector<HTMLElement>('[data-vfx-construct-tag]');
  const echoTetherEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-echo-tether]');
  const bossWaveEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-boss-wave]');
  const impactEl = vfxLayer.querySelector<HTMLElement>('[data-vfx-impact]');
  const ring1El = vfxLayer.querySelector<HTMLElement>('[data-vfx-ring1]');
  const ring2El = vfxLayer.querySelector<HTMLElement>('[data-vfx-ring2]');
  const sparkEls = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-vfx-spark]'));
  const shieldPips = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-shield-pip]'));
  const weaponEls = new Map<string, Element>(
    Array.from(vfxLayer.querySelectorAll('[data-vfx-weapon]')).map((el) => [
      el.getAttribute('data-vfx-weapon') || '',
      el,
    ])
  );
  const crestEls = new Map<string, Element>(
    Array.from(vfxLayer.querySelectorAll('[data-vfx-crest]')).map((el) => [
      el.getAttribute('data-vfx-crest') || '',
      el,
    ])
  );
  const projPool = Array.from(vfxLayer.querySelectorAll<HTMLElement>('[data-vfx-proj]')).map((el) => ({
    root: el,
    icon: el.querySelector<HTMLElement>('[data-proj-icon]'),
    dm: el.querySelector<HTMLElement>('[data-proj-dm]'),
  }));

  const activeAnimations = new Set<Animation>();

  const trackAnim = (el: Element | null, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation | null => {
    if (!el || typeof (el as HTMLElement).animate !== 'function') return null;
    if (getReducedMotion()) {
      (el as HTMLElement).style.opacity = '0';
      return null;
    }
    try {
      const anim = (el as HTMLElement).animate(keyframes, { ...options, fill: 'none' });
      activeAnimations.add(anim);
      anim.finished
        .catch(() => {})
        .finally(() => {
          activeAnimations.delete(anim);
        });
      return anim;
    } catch {
      return null;
    }
  };

  const triggerWeaponChoreography = (
    kind: WeaponSvgKind,
    scaleIntensity: number,
    speedFactor: number
  ) => {
    if (getReducedMotion()) return;
    const wg = weaponEls.get(kind);
    const dur = Math.max(320, Math.round(720 * speedFactor));
    if (wg) {
      trackAnim(
        wg,
        [
          { transform: 'scale(0.86)', opacity: 0.96 },
          { transform: `scale(${scaleIntensity.toFixed(2)})`, opacity: 1, offset: 0.45 },
          { transform: 'scale(1.03)', opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    }
  };

  const triggerImpactBurst = (
    profile: CardVfxProfile,
    scaleMul: number,
    speedFactor: number,
    delayMs = 0
  ) => {
    if (!impactEl || getReducedMotion()) return;
    impactEl.style.setProperty('--vfx-c1', profile.primaryColor);
    impactEl.style.setProperty('--vfx-c2', profile.secondaryColor);
    const dur = Math.max(320, Math.round(720 * speedFactor));

    const crest = crestEls.get(profile.impactCrest);
    if (crest) {
      trackAnim(
        crest,
        [
          { transform: 'translate(290px, 174px) scale(0.32) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(290px, 174px) scale(${(1.2 * scaleMul).toFixed(2)}) rotate(${Math.round(profile.spinDeg * 0.25)}deg)`,
            opacity: 0.94,
            offset: 0.45,
          },
          {
            transform: `translate(290px, 174px) scale(${(1.5 * scaleMul).toFixed(2)}) rotate(${Math.round(profile.spinDeg * 0.5)}deg)`,
            opacity: 0,
          },
        ],
        { duration: dur, delay: delayMs, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    }

    trackAnim(
      ring1El,
      [
        { transform: 'translate3d(-50%, -50%, 0) scale(0.28)', opacity: 0.96 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.28 * scaleMul).toFixed(2)})`, opacity: 0.68, offset: 0.55 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.78 * scaleMul).toFixed(2)})`, opacity: 0 },
      ],
      { duration: dur, delay: delayMs, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );

    trackAnim(
      ring2El,
      [
        { transform: 'translate3d(-50%, -50%, 0) scale(0.2) rotate(0deg)', opacity: 0.9 },
        { transform: `translate3d(-50%, -50%, 0) scale(${(1.48 * scaleMul).toFixed(2)}) rotate(${Math.round(profile.spinDeg * 0.4)}deg)`, opacity: 0 },
      ],
      { duration: Math.round(dur * 1.1), delay: delayMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );

    const primarySvg = renderVfxPropSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    const secondarySvg = renderVfxPropSvg(profile.secondaryProp, profile.secondaryColor, profile.primaryColor);
    sparkEls.forEach((sp, idx) => {
      sp.innerHTML = idx % 2 === 0 ? primarySvg : secondarySvg;
      const angle = ((Math.PI * 2) / sparkEls.length) * idx + (profile.spinDeg * 0.01);
      const radius = (40 + (idx % 2) * 20) * scaleMul;
      const tx = Math.round(Math.cos(angle) * radius);
      const ty = Math.round(Math.sin(angle) * radius);
      trackAnim(
        sp,
        [
          { transform: 'translate3d(0, 0, 0) scale(0.6) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${tx}px, ${ty}px, 0) scale(1.25) rotate(${Math.round(profile.spinDeg * 0.6)}deg)`, opacity: 0 },
        ],
        { duration: Math.round(dur * 1.04), delay: delayMs, easing: 'cubic-bezier(0.18, 0.9, 0.32, 1)' }
      );
    });
  };

  const triggerCardConstruct = (
    profile: CardVfxProfile,
    card: BattleCardDef,
    modeOverride: VfxShowMode | null,
    speedFactor: number
  ) => {
    if (!constructEl || getReducedMotion()) return;
    const mode = modeOverride || profile.showMode;
    constructEl.dataset.mode = mode;
    constructEl.style.setProperty('--vfx-c1', profile.primaryColor);
    constructEl.style.setProperty('--vfx-c2', profile.secondaryColor);
    if (constructProp) {
      constructProp.innerHTML = renderVfxPropSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    }
    if (constructSubprop) {
      constructSubprop.innerHTML = renderVfxPropSvg(profile.secondaryProp, profile.secondaryColor, profile.primaryColor);
    }
    if (constructTag) {
      constructTag.textContent =
        mode === 'amp_empower'
          ? `▲ ${card.effectShort}`
          : mode === 'guard_aegis'
            ? `◆ ${card.effectShort}`
            : mode === 'echo_rewind'
              ? `↺ ${card.effectShort}`
              : mode === 'signature_drop'
                ? `★ ${profile.calloutTag} · 特攻`
                : `▸ ${profile.calloutTag}`;
    }

    const holoEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
    if (mode === 'signature_drop') {
      const dur = Math.max(400, Math.round(840 * speedFactor));
      trackAnim(
        constructEl,
        [
          { transform: 'translate3d(-6px, 12px, 0) scale(0.74)', opacity: 0.98, easing: holoEase },
          { transform: 'translate3d(16px, -14px, 0) scale(1.12)', opacity: 1, offset: 0.38, easing: holoEase },
          { transform: 'translate3d(96px, -22px, 0) scale(1.24)', opacity: 1, offset: 0.68, easing: 'ease-in' },
          { transform: 'translate3d(114px, -28px, 0) scale(1.34)', opacity: 0 },
        ],
        { duration: dur, easing: 'linear' }
      );
    } else if (mode === 'amp_empower') {
      const dur = Math.max(360, Math.round(780 * speedFactor));
      trackAnim(
        constructEl,
        [
          { transform: 'translate3d(0px, 18px, 0) scale(0.76)', opacity: 0.96, easing: holoEase },
          { transform: 'translate3d(0px, -10px, 0) scale(1.04)', opacity: 1, offset: 0.18, easing: 'linear' },
          { transform: 'translate3d(0px, -14px, 0) scale(1.04)', opacity: 1, offset: 0.78, easing: holoEase },
          { transform: 'translate3d(0px, -24px, 0) scale(1.08)', opacity: 0 },
        ],
        { duration: dur, easing: 'linear' }
      );
    } else if (mode === 'guard_aegis') {
      const dur = Math.max(360, Math.round(780 * speedFactor));
      trackAnim(
        constructEl,
        [
          { transform: 'translate3d(-8px, 8px, 0) scale(0.68)', opacity: 0.96, easing: holoEase },
          { transform: 'translate3d(0px, 0px, 0) scale(1.04)', opacity: 1, offset: 0.16, easing: 'linear' },
          { transform: 'translate3d(0px, 0px, 0) scale(1.04)', opacity: 1, offset: 0.80, easing: holoEase },
          { transform: 'translate3d(6px, -4px, 0) scale(1.10)', opacity: 0 },
        ],
        { duration: dur, easing: 'linear' }
      );
    } else if (mode === 'echo_rewind') {
      const dur = Math.max(360, Math.round(780 * speedFactor));
      trackAnim(
        constructEl,
        [
          { transform: 'translate3d(-12px, 10px, 0) scale(0.72)', opacity: 0.96, easing: holoEase },
          { transform: 'translate3d(0px, 0px, 0) scale(1.03)', opacity: 1, offset: 0.16, easing: 'linear' },
          { transform: 'translate3d(12px, -10px, 0) scale(1.03)', opacity: 1, offset: 0.78, easing: holoEase },
          { transform: 'translate3d(38px, -28px, 0) scale(0.95)', opacity: 0 },
        ],
        { duration: dur, easing: 'linear' }
      );
    } else {
      const dur = Math.max(320, Math.round(680 * speedFactor));
      trackAnim(
        constructEl,
        [
          { transform: 'translate3d(-6px, 8px, 0) scale(0.78)', opacity: 0.94, easing: holoEase },
          { transform: 'translate3d(0px, 0px, 0) scale(1.02)', opacity: 1, offset: 0.20, easing: 'linear' },
          { transform: 'translate3d(0px, 0px, 0) scale(1.00)', opacity: 0.96, offset: 0.76, easing: holoEase },
          { transform: 'translate3d(8px, -8px, 0) scale(0.92)', opacity: 0 },
        ],
        { duration: dur, easing: 'linear' }
      );
    }
  };

  const launchProjectiles = (
    profile: CardVfxProfile,
    card: BattleCardDef | undefined,
    count: number,
    speedFactor: number,
    withDanmakuText: boolean
  ) => {
    if (getReducedMotion()) return;
    const primarySvg = renderVfxPropSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
    const secondarySvg = renderVfxPropSvg(profile.secondaryProp, profile.secondaryColor, profile.primaryColor);
    const total = Math.max(2, Math.min(projPool.length, count));
    const baseDur = Math.max(320, Math.round(680 * speedFactor));

    for (let j = total; j < projPool.length; j++) {
      const idleSlot = projPool[j];
      if (idleSlot?.dm) {
        idleSlot.dm.textContent = '';
        idleSlot.dm.style.display = 'none';
      }
    }
    for (let i = 0; i < total; i++) {
      const slot = projPool[i];
      if (!slot) continue;
      slot.root.style.setProperty('--vfx-c1', profile.primaryColor);
      slot.root.style.setProperty('--vfx-c2', profile.secondaryColor);
      // Pair first & second card visual SVGs across volley slots
      if (slot.icon) slot.icon.innerHTML = i % 2 === 0 ? primarySvg : secondarySvg;
      if (slot.dm) {
        const dm = withDanmakuText && card?.danmaku?.[i % 3]?.text ? card.danmaku[i % 3].text : '';
        slot.dm.textContent = dm.length > 9 ? `${dm.slice(0, 8)}…` : dm;
        slot.dm.style.display = dm ? 'inline-block' : 'none';
      }

      const spread = (i - (total - 1) / 2) * 18;
      const bendY =
        profile.trajectory === 'high_arc'
          ? -62 + spread * 0.48
          : profile.trajectory === 'low_skimmer'
            ? 24 + spread * 0.42
            : profile.trajectory === 'twin_helix'
              ? (i % 2 === 0 ? -46 : 38) + spread * 0.32
              : profile.trajectory === 'zig_bolt'
                ? (i % 2 === 0 ? -40 : 32)
                : profile.arcBendPx + spread;
      const midX = 82 + spread * 0.6;
      const endX = 152 + (i % 2 === 0 ? -8 : 8);
      const endY = -148 + (i % 3 - 1) * 9;
      const stagger = Math.round(i * 44 * speedFactor);

      // Keep root upright so barrage chat-stream tags stay horizontal; spin ONLY the icon svg!
      trackAnim(
        slot.root,
        [
          { transform: 'translate3d(0px, 0px, 0) scale(0.62)', opacity: 0.96 },
          {
            transform: `translate3d(${Math.round(midX)}px, ${Math.round(-76 + bendY)}px, 0) scale(1.18)`,
            opacity: 1,
            offset: 0.52,
          },
          {
            transform: `translate3d(${endX}px, ${endY}px, 0) scale(0.92)`,
            opacity: 0,
          },
        ],
        {
          duration: baseDur,
          delay: stagger,
          easing: 'cubic-bezier(0.2, 0.86, 0.35, 1)',
        }
      );

      if (slot.icon) {
        trackAnim(
          slot.icon,
          [
            { transform: 'rotate(0deg)' },
            { transform: `rotate(${profile.spinDeg}deg)` },
          ],
          {
            duration: baseDur,
            delay: stagger,
            easing: 'cubic-bezier(0.2, 0.86, 0.35, 1)',
          }
        );
      }
    }
  };

  const applyProfileVars = (card: BattleCardDef): CardVfxProfile => {
    const profile = getCardVfxProfile(card);
    vfxLayer.dataset.v5CardVfx = profile.signatureId;
    vfxLayer.dataset.v5Weapon = profile.pattern;
    vfxLayer.dataset.v5ShowMode = profile.showMode;
    vfxLayer.style.setProperty('--vfx-c1', profile.primaryColor);
    vfxLayer.style.setProperty('--vfx-c2', profile.secondaryColor);
    return profile;
  };

  return {
    playSlotCast(card, slotIdx, speedFactor) {
      const profile = applyProfileVars(card);
      if (holoImg) holoImg.src = getCardArtUrlFn(card.id);
      if (holoCallout) holoCallout.textContent = `#${slotIdx + 1} ${profile.calloutTag}`;
      if (holoMotif) holoMotif.innerHTML = renderVfxPropSvg(profile.motifKind, profile.primaryColor, profile.secondaryColor);
      if (holoName) holoName.textContent = card.shortName;
      if (holoEffect) holoEffect.textContent = card.effectShort;

      if (!getReducedMotion() && holoEl) {
        const dur = Math.max(420, Math.round(1320 * speedFactor));
        const holoEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
        trackAnim(
          holoEl,
          [
            { transform: 'translate3d(-12px, 14px, 0) scale(0.84)', opacity: 0, easing: holoEase },
            { transform: 'translate3d(0px, 0px, 0) scale(1)', opacity: 1, offset: 0.12, easing: 'linear' },
            { transform: 'translate3d(0px, 0px, 0) scale(1)', opacity: 1, offset: 0.85, easing: holoEase },
            { transform: 'translate3d(6px, -10px, 0) scale(0.94)', opacity: 0 },
          ],
          { duration: dur, easing: 'linear' }
        );
      }
    },

    playMainAttack(card, dmg, highlight, suppressed, speedFactor) {
      const profile = applyProfileVars(card);
      const lCode =
        highlight || card.rarity === 'high'
          ? `l2-${card.id}`
          : `l1-${card.archetype}`;
      vfxLayer.dataset.v5Vfx = lCode;

      if (getReducedMotion()) return;

      const scaleInt = highlight || dmg >= 80 ? 1.12 : suppressed ? 0.92 : 1.02;
      triggerWeaponChoreography(profile.pattern, scaleInt, speedFactor);
      triggerCardConstruct(profile, card, null, speedFactor);

      if (highlight || profile.hasScreenFlare) {
        trackAnim(
          flareEl,
          [
            { opacity: 0 },
            { opacity: 0.56, offset: 0.25 },
            { opacity: 0 },
          ],
          { duration: Math.round(480 * speedFactor), easing: 'ease-out' }
        );
      }

      const withDanmakuText = profile.showMode === 'barrage_stream';
      const count = withDanmakuText
        ? Math.min(5, profile.projectileCount)
        : profile.showMode === 'signature_drop'
          ? 3
          : 2;
      launchProjectiles(profile, card, count, speedFactor, withDanmakuText);
      triggerImpactBurst(
        profile,
        highlight ? 1.38 : suppressed ? 0.8 : 1.08,
        speedFactor,
        profile.showMode === 'signature_drop' ? Math.round(140 * speedFactor) : 0
      );
    },

    playBarrageVolley(card, hitsCount, _totalDmg, fromDev02, speedFactor) {
      const profile = applyProfileVars(card);
      vfxLayer.dataset.v5Vfx = fromDev02 ? 'l2-dev_02' : 'l1-barrage';
      vfxLayer.dataset.v5ShowMode = 'barrage_stream';
      triggerWeaponChoreography(fromDev02 ? 'fan_card_barrage' : profile.pattern, fromDev02 ? 1.12 : 1.04, speedFactor);
      triggerCardConstruct(profile, card, 'barrage_stream', speedFactor);
      launchProjectiles(profile, card, Math.max(3, Math.min(7, hitsCount + 2)), speedFactor, true);
      triggerImpactBurst(profile, fromDev02 ? 1.24 : 1.08, speedFactor);
    },

    playEchoRetrigger(sourceCard, targetCard, targetSlotIdx, _dmg, isFinisher, speedFactor) {
      const srcProfile = getCardVfxProfile(sourceCard);
      const tgtProfile = applyProfileVars(targetCard);
      vfxLayer.dataset.v5Vfx = isFinisher ? 'l2-story_15' : 'l1-echo';
      vfxLayer.dataset.v5CardVfx = `${tgtProfile.visualTupleKey}-echo-${targetSlotIdx}`;
      vfxLayer.dataset.v5ShowMode = isFinisher ? 'signature_drop' : 'echo_rewind';

      if (!getReducedMotion() && echoTetherEl) {
        echoTetherEl.style.setProperty('--vfx-c1', tgtProfile.primaryColor);
        echoTetherEl.style.setProperty('--vfx-c2', srcProfile.primaryColor);
        const dur = Math.max(260, Math.round(520 * speedFactor));
        trackAnim(
          echoTetherEl,
          [
            { transform: 'translate3d(0, 18px, 0) scale(0.45) rotate(-18deg)', opacity: 0.96 },
            { transform: 'translate3d(42px, -48px, 0) scale(1.15) rotate(8deg)', opacity: 1, offset: 0.55 },
            { transform: 'translate3d(118px, -138px, 0) scale(0.9) rotate(24deg)', opacity: 0 },
          ],
          { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }

      triggerWeaponChoreography(isFinisher ? 'resonance_mandala_arc' : tgtProfile.pattern, isFinisher ? 1.15 : 1.02, speedFactor);
      triggerCardConstruct(tgtProfile, targetCard, 'echo_rewind', speedFactor);
      launchProjectiles(tgtProfile, targetCard, isFinisher ? 4 : 3, speedFactor, false);
      triggerImpactBurst(srcProfile, isFinisher ? 1.38 : 1.12, speedFactor);
    },

    updateShieldOrbit(shieldsAfter) {
      const clamped = Math.max(0, Math.min(5, shieldsAfter));
      shieldPips.forEach((pip, idx) => {
        pip.classList.toggle('is-active', idx < clamped);
      });
    },

    playGuardAttack(card, kind, stacks, _dmg, speedFactor) {
      const profile = card ? applyProfileVars(card) : null;
      vfxLayer.dataset.v5Vfx =
        kind === 'burst' ? 'l2-story_20' : kind === 'reflect' ? 'l2-story_19' : 'l1-guard';

      if (profile && card) {
        const mode: VfxShowMode = kind === 'burst' ? 'signature_drop' : 'guard_aegis';
        vfxLayer.dataset.v5ShowMode = mode;
        triggerWeaponChoreography(
          kind === 'burst' ? 'supernova_crystal_burst' : profile.pattern,
          kind === 'burst' ? 1.14 : 1.04,
          speedFactor
        );
        triggerCardConstruct(profile, card, mode, speedFactor);
        launchProjectiles(
          profile,
          card,
          kind === 'burst' ? Math.max(3, Math.min(5, stacks + 2)) : 3,
          speedFactor,
          false
        );
        triggerImpactBurst(profile, kind === 'burst' ? 1.38 : 1.1, speedFactor);
      }
    },

    playArmorShatter(speedFactor) {
      vfxLayer.dataset.v5Vfx = 'l2-armor-shatter';
      if (getReducedMotion()) return;
      const dur = Math.max(180, Math.round(360 * speedFactor));
      triggerWeaponChoreography('scissor_x_cleave', 1.18, speedFactor);
      trackAnim(
        flareEl,
        [
          { opacity: 0 },
          { opacity: 0.68, offset: 0.3 },
          { opacity: 0 },
        ],
        { duration: dur, easing: 'ease-out' }
      );
      trackAnim(
        ring1El,
        [
          { transform: 'translate3d(-50%, -50%, 0) scale(0.3)', opacity: 1 },
          { transform: 'translate3d(-50%, -50%, 0) scale(2.1)', opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    },

    playBossDisruption(bossId, kind, _reflectDmg, speedFactor) {
      vfxLayer.dataset.v5BossVfx = `${bossId}-${kind}`;
      if (!bossWaveEl || getReducedMotion()) return;
      const BOSS_WAVE_COLORS: Record<BossId, string> = {
        boss_1: '#7DD3FC',
        boss_2: '#C084FC',
        boss_3: '#F59E0B',
        boss_4: '#FBBF24',
        boss_5: '#38BDF8',
        boss_6: '#F43F5E',
        boss_7: '#FB923C',
        boss_8: '#34D399',
        boss_9: '#A78BFA',
        boss_10: '#EC4899',
        boss_11: '#818CF8',
        boss_12: '#F59E0B',
      };
      const color = BOSS_WAVE_COLORS[bossId];
      bossWaveEl.style.setProperty('--boss-wave-color', color);
      const dur = Math.max(160, Math.round(310 * speedFactor));
      const endStop = kind === 'blocked' ? 'translate3d(-112px, 108px, 0) scale(0.75)' : 'translate3d(-168px, 162px, 0) scale(1.25)';

      trackAnim(
        bossWaveEl,
        [
          { transform: 'translate3d(0, 0, 0) scale(0.45)', opacity: 0.96 },
          { transform: endStop, opacity: 0 },
        ],
        { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );

      if (kind === 'blocked') {
        triggerWeaponChoreography('glacial_spear_counter', 1.06, speedFactor);
      }
    },

    clearAll() {
      for (const anim of activeAnimations) {
        try {
          anim.cancel();
        } catch {
          // ignore
        }
      }
      activeAnimations.clear();
      shieldPips.forEach((p) => p.classList.remove('is-active'));
      vfxLayer.dataset.v5Vfx = '';
      vfxLayer.dataset.v5CardVfx = '';
      vfxLayer.dataset.v5ShowMode = '';
      vfxLayer.dataset.v5Weapon = '';
      vfxLayer.dataset.v5BossVfx = '';
    },
  };
}

export function getCardDisplayLabelForVfx(card: BattleCardDef): string {
  const profile = getCardVfxProfile(card);
  return escapeHtml(`${card.shortName} · ${profile.calloutTag}`);
}
