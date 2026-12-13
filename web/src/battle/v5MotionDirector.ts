export type V5TransitionKind =
  | 'studio_dolly_in'
  | 'cassette_lock_deal'
  | 'workshop_zoom_in'
  | 'workshop_zoom_out'
  | 'reality_shutter_wipe'
  | 'return_2200_onair'
  | 'codex_folio_open'
  | 'home_return';

export interface V5MotionDirector {
  emitButtonBurst: (btn: HTMLElement | null, clientX?: number, clientY?: number) => void;
  playTransition: (kind: V5TransitionKind) => void;
  playSpotlightPulse: (accent: 'gold' | 'flowers' | 'cyan' | 'forge') => void;
  playModalOpen: (modalHost: HTMLElement | null) => void;
  playModalClose: () => void;
  flipReorder: (
    root: ParentNode,
    selector: string,
    getKey: (el: HTMLElement) => string | undefined,
    mutateAndRender: () => void
  ) => void;
  animateSubtreeCards: (
    root: ParentNode,
    selector: string,
    mode: 'deal' | 'flip' | 'slide-left' | 'slide-right'
  ) => void;
}

const TRANSITION_BADGE_MAP: ReadonlyArray<{ kind: V5TransitionKind; label: string; sub: string; cls: string }> = [
  { kind: 'studio_dolly_in', label: '● ON AIR · 22:00', sub: '演播间启程选带', cls: 'is-warm' },
  { kind: 'cassette_lock_deal', label: '✦ 卡带装入完成', sub: '6 槽回忆卡组发牌', cls: 'is-cyan' },
  { kind: 'workshop_zoom_in', label: '✎ 专属排阵工坊', sub: 'TCG 精致检视 · 排序调优', cls: 'is-gold' },
  { kind: 'workshop_zoom_out', label: '✓ 阵型已同步', sub: '返回 22:00 备播大厅', cls: 'is-cyan' },
  { kind: 'reality_shutter_wipe', label: '22:00 LIVE ✦ 迎战现实', sub: '带着回忆能量跨入今日挑战', cls: 'is-rose' },
  { kind: 'return_2200_onair', label: '✦ 回到 22:00 演播间', sub: 'ON AIR · 总结与回忆补给', cls: 'is-warm' },
  { kind: 'codex_folio_open', label: '✦ 两年直播档案图鉴', sub: '186 张回忆原话全收录', cls: 'is-lav' },
  { kind: 'home_return', label: '☾ 22:00 演播间主控台', sub: '随时整装再次开播', cls: 'is-warm' },
];

export function renderFxOverlayMarkup(): string {
  const bursts = Array.from({ length: 6 })
    .map(
      (_, i) => `
      <span class="v5-fx-burst" data-fx-burst="${i}">
        <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
          <circle class="v5-fx-ring" cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2.2"/>
          <polygon class="v5-fx-star" points="24,4 27,20 44,24 27,28 24,44 21,28 4,24 21,20" fill="none" stroke="currentColor" stroke-width="1.3"/>
        </svg>
      </span>`
    )
    .join('');

  const badges = TRANSITION_BADGE_MAP.map(
    (b) => `
      <div class="v5-trans-badge ${b.cls}" data-trans-badge="${b.kind}">
        <strong>${b.label}</strong>
        <span>${b.sub}</span>
      </div>`
  ).join('');

  return `
    <div class="v5-fx-overlay" data-v5-fx-overlay aria-hidden="true">
      ${bursts}
      <div class="v5-fx-spotlight" data-fx-spotlight></div>
      <div class="v5-trans-blade is-top" data-fx-blade-top></div>
      <div class="v5-trans-blade is-bot" data-fx-blade-bot></div>
      <div class="v5-trans-sweep" data-fx-sweep></div>
      <div class="v5-trans-center-rail" data-fx-rail></div>
      <div class="v5-trans-badge-slot">${badges}</div>
      <div class="v5-modal-exit-ghost" data-fx-modal-ghost></div>
    </div>
  `;
}

function getAccentHexForButton(btn: HTMLElement | null): string {
  if (!btn) return '#FDE047';
  const route = btn.dataset.route || btn.closest<HTMLElement>('[data-route]')?.dataset.route;
  if (route === 'barrage') return '#67E8F9';
  if (route === 'echo') return '#C49BFF';
  if (route === 'amp') return '#FCD34D';
  if (route === 'guard') return '#60A5FA';
  if (
    btn.classList.contains('v5-cta-chamfer-hero') ||
    btn.classList.contains('v5-cta-primary') ||
    btn.classList.contains('v5-px-cta-btn')
  ) {
    return '#FDA4AF';
  }
  return '#FFE6A8';
}

export function createV5MotionDirector(
  shell: HTMLElement,
  getReducedMotion: () => boolean
): V5MotionDirector {
  const overlay = shell.querySelector<HTMLElement>('[data-v5-fx-overlay]');
  const bursts = overlay ? Array.from(overlay.querySelectorAll<HTMLElement>('[data-fx-burst]')) : [];
  const spotlight = overlay?.querySelector<HTMLElement>('[data-fx-spotlight]') || null;
  const bladeTop = overlay?.querySelector<HTMLElement>('[data-fx-blade-top]') || null;
  const bladeBot = overlay?.querySelector<HTMLElement>('[data-fx-blade-bot]') || null;
  const sweep = overlay?.querySelector<HTMLElement>('[data-fx-sweep]') || null;
  const rail = overlay?.querySelector<HTMLElement>('[data-fx-rail]') || null;
  const modalGhost = overlay?.querySelector<HTMLElement>('[data-fx-modal-ghost]') || null;
  const badgeMap = new Map<string, HTMLElement>();
  overlay?.querySelectorAll<HTMLElement>('[data-trans-badge]').forEach((el) => {
    const k = el.dataset.transBadge;
    if (k) badgeMap.set(k, el);
  });

  let burstIdx = 0;
  let clickSeq = 0;

  const isReduced = () => {
    if (getReducedMotion()) return true;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
    return false;
  };

  const runAnim = (el: HTMLElement | null, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    if (!el || typeof el.animate !== 'function' || isReduced()) return null;
    try {
      return el.animate(frames, { ...opts, fill: 'none' });
    } catch {
      return null;
    }
  };

  return {
    emitButtonBurst(btn, clientX, clientY) {
      if (!overlay) return;
      clickSeq += 1;
      overlay.dataset.v5ClickSeq = String(clickSeq);
      if (isReduced()) return;

      // 1. Live spring recoil on the button element itself (if still mounted)
      if (btn && btn.isConnected) {
        runAnim(
          btn,
          [
            { transform: 'scale3d(0.95, 0.95, 1)' },
            { transform: 'scale3d(1.025, 1.025, 1)', offset: 0.45 },
            { transform: 'scale3d(1, 1, 1)' },
          ],
          { duration: 210, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }

      // 2. Pooled compositor starlight ripple in .v5-fx-overlay (persists cleanly across stageHost re-renders!)
      const poolEl = bursts[burstIdx % bursts.length];
      burstIdx += 1;
      if (!poolEl) return;

      const shellRect = shell.getBoundingClientRect();
      let x = shellRect.width * 0.5;
      let y = shellRect.height * 0.5;
      if (typeof clientX === 'number' && typeof clientY === 'number' && (clientX > 0 || clientY > 0)) {
        x = clientX - shellRect.left;
        y = clientY - shellRect.top;
      } else if (btn) {
        const br = btn.getBoundingClientRect();
        if (br.width > 0 && br.height > 0) {
          x = br.left + br.width * 0.5 - shellRect.left;
          y = br.top + br.height * 0.5 - shellRect.top;
        }
      }
      poolEl.style.color = getAccentHexForButton(btn);
      const rx = Math.round(x - 24);
      const ry = Math.round(y - 24);
      runAnim(
        poolEl,
        [
          { transform: `translate3d(${rx}px, ${ry}px, 0) scale(0.32) rotate(0deg)`, opacity: 0.95 },
          { transform: `translate3d(${rx}px, ${ry}px, 0) scale(1.18) rotate(36deg)`, opacity: 0.65, offset: 0.48 },
          { transform: `translate3d(${rx}px, ${ry}px, 0) scale(1.68) rotate(72deg)`, opacity: 0 },
        ],
        { duration: 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    },

    playTransition(kind) {
      if (!overlay) return;
      overlay.dataset.v5LastTrans = kind;
      // Cancel any in-flight transition animations so rapid navigations never stack stale badges
      [bladeTop, bladeBot, sweep, rail, ...badgeMap.values()].forEach((el) => {
        el?.getAnimations?.().forEach((a) => {
          try {
            a.cancel();
          } catch {
            // ignore
          }
        });
      });
      if (isReduced()) return;

      const badge = badgeMap.get(kind);
      if (kind === 'reality_shutter_wipe' || kind === 'return_2200_onair') {
        const dur = 960;
        const gateEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
        if (badge) {
          runAnim(
            badge,
            [
              { transform: 'translate3d(0, 0, 0) scale(0.86)', opacity: 0, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 0.1, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(1.04)', opacity: 1, offset: 0.22, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 0.3, easing: 'linear' },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 0.74, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(0.95)', opacity: 0 },
            ],
            { duration: dur, easing: 'linear' }
          );
        }
        runAnim(
          rail,
          [
            { transform: 'scaleX(0.15)', opacity: 0, easing: gateEase },
            { transform: 'scaleX(1)', opacity: 1, offset: 0.2, easing: 'linear' },
            { transform: 'scaleX(1)', opacity: 1, offset: 0.74, easing: gateEase },
            { transform: 'scaleX(0.3)', opacity: 0 },
          ],
          { duration: dur, easing: 'linear' }
        );
        runAnim(
          bladeTop,
          [
            { transform: 'translate3d(0, -102%, 0)', opacity: 1, easing: 'linear' },
            { transform: 'translate3d(0, -102%, 0)', opacity: 1, offset: 0.04, easing: gateEase },
            { transform: 'translate3d(0, 0%, 0)', opacity: 1, offset: 0.21, easing: 'linear' },
            { transform: 'translate3d(0, 0%, 0)', opacity: 1, offset: 0.74, easing: gateEase },
            { transform: 'translate3d(0, -104%, 0)', opacity: 0.96 },
          ],
          { duration: dur, easing: 'linear' }
        );
        runAnim(
          bladeBot,
          [
            { transform: 'translate3d(0, 102%, 0)', opacity: 1, easing: 'linear' },
            { transform: 'translate3d(0, 102%, 0)', opacity: 1, offset: 0.04, easing: gateEase },
            { transform: 'translate3d(0, 0%, 0)', opacity: 1, offset: 0.21, easing: 'linear' },
            { transform: 'translate3d(0, 0%, 0)', opacity: 1, offset: 0.74, easing: gateEase },
            { transform: 'translate3d(0, 104%, 0)', opacity: 0.96 },
          ],
          { duration: dur, easing: 'linear' }
        );
      } else {
        const dur = 640;
        const gateEase = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const reverse = kind === 'workshop_zoom_out' || kind === 'home_return';
        runAnim(
          sweep,
          [
            { transform: `translate3d(${reverse ? '120%' : '-120%'}, 0, 0) skewX(-16deg)`, opacity: 0, easing: gateEase },
            { transform: 'translate3d(0%, 0, 0) skewX(-16deg)', opacity: 0.72, offset: 0.42, easing: gateEase },
            { transform: `translate3d(${reverse ? '-120%' : '120%'}, 0, 0) skewX(-16deg)`, opacity: 0 },
          ],
          { duration: 600, easing: 'linear' }
        );
        runAnim(
          rail,
          [
            { transform: 'scaleX(0.2)', opacity: 0, easing: gateEase },
            { transform: 'scaleX(1)', opacity: 0.85, offset: 0.24, easing: 'linear' },
            { transform: 'scaleX(1)', opacity: 0.85, offset: 0.72, easing: gateEase },
            { transform: 'scaleX(0.3)', opacity: 0 },
          ],
          { duration: dur, easing: 'linear' }
        );
        if (badge) {
          runAnim(
            badge,
            [
              { transform: 'translate3d(0, 0, 0) scale(0.86)', opacity: 0, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 0.16, easing: 'linear' },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1, offset: 0.74, easing: gateEase },
              { transform: 'translate3d(0, 0, 0) scale(0.95)', opacity: 0 },
            ],
            { duration: dur, easing: 'linear' }
          );
        }
      }
    },

    playSpotlightPulse(accent) {
      if (!spotlight || isReduced()) return;
      spotlight.dataset.accent = accent;
      runAnim(
        spotlight,
        [
          { transform: 'translate3d(0, 0, 0) scale(0.88)', opacity: 0 },
          { transform: 'translate3d(0, 0, 0) scale(1.04)', opacity: 0.65, offset: 0.3 },
          { transform: 'translate3d(0, 0, 0) scale(1.12)', opacity: 0 },
        ],
        { duration: 320, easing: 'ease-out' }
      );
    },

    playModalOpen(modalHost) {
      if (!modalHost || isReduced()) return;
      const backdrop = modalHost.querySelector<HTMLElement>('.battle-sheet-backdrop');
      const sheet = modalHost.querySelector<HTMLElement>('.battle-sheet, .battle-sheet-stack');
      runAnim(backdrop, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
      runAnim(
        sheet,
        [
          { transform: 'translate3d(0, 18px, 0) scale(0.96)', opacity: 0 },
          { transform: 'translate3d(0, -2px, 0) scale(1.01)', opacity: 1, offset: 0.7 },
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
        ],
        { duration: 210, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    },

    playModalClose() {
      if (!modalGhost || isReduced()) return;
      runAnim(
        modalGhost,
        [
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 0.55 },
          { transform: 'translate3d(0, 16px, 0) scale(0.94)', opacity: 0 },
        ],
        { duration: 170, easing: 'cubic-bezier(0.4, 0, 0.8, 1)' }
      );
    },

    flipReorder(root, selector, getKey, mutateAndRender) {
      const beforeRects = new Map<string, DOMRect>();
      if (!isReduced()) {
        root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
          const k = getKey(el);
          if (k) beforeRects.set(k, el.getBoundingClientRect());
        });
      }
      mutateAndRender();
      if (isReduced() || beforeRects.size === 0) return;
      root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        const k = getKey(el);
        if (!k) return;
        const prev = beforeRects.get(k);
        if (!prev) return;
        const next = el.getBoundingClientRect();
        const dx = Math.round(prev.left - next.left);
        const dy = Math.round(prev.top - next.top);
        if (dx !== 0 || dy !== 0) {
          runAnim(
            el,
            [{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      });
    },

    animateSubtreeCards(root, selector, mode) {
      if (isReduced()) return;
      const els = Array.from(root.querySelectorAll<HTMLElement>(selector));
      els.forEach((el, idx) => {
        const delay = Math.min(idx, 8) * 24;
        if (mode === 'flip') {
          runAnim(
            el,
            [
              { transform: 'perspective(540px) rotateY(-18deg) translate3d(0, 10px, 0) scale(0.95)', opacity: 0.35 },
              { transform: 'perspective(540px) rotateY(0deg) translate3d(0, 0, 0) scale(1)', opacity: 1 },
            ],
            { duration: 250, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        } else if (mode === 'slide-left' || mode === 'slide-right') {
          const sx = mode === 'slide-left' ? 32 : -32;
          runAnim(
            el,
            [
              { transform: `translate3d(${sx}px, 0, 0) scale(0.96)`, opacity: 0.35 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            ],
            { duration: 220, delay: Math.min(idx, 6) * 18, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        } else {
          runAnim(
            el,
            [
              { transform: 'translate3d(0, 12px, 0) scale(0.95)', opacity: 0.35 },
              { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            ],
            { duration: 220, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      });
    },
  };
}
