export type DragMode = 'rail-1d' | 'grid-2d' | 'offer-to-slot';

export interface DragBindingOptions<TItem> {
  root: HTMLElement;
  sourceSelector: string;
  dropSelector: string;
  mode?: DragMode;
  readSourceData: (el: HTMLElement) => TItem | null;
  readDropData: (el: HTMLElement) => TItem | null;
  getGhostLabel: (el: HTMLElement, data: TItem) => string;
  onTap: (el: HTMLElement, data: TItem) => void;
  onDrop: (source: TItem, target: TItem) => void;
  signal: AbortSignal;
}

interface CachedDropRect<TItem> {
  el: HTMLElement;
  data: TItem;
  index: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  cx: number;
  cy: number;
  width: number;
}

const DRAG_THRESHOLD_PX = 6;
const RAIL_Y_TOLERANCE_PX = 240;
const GRID_MAGNET_RADIUS_PX = 128;
const OFFER_Y_PAD_PX = 42;
const OFFER_X_PAD_PX = 14;

/**
 * Installs a zero-layout-thrash pointer drag controller with 6px tap tolerance,
 * pointer capture, generous directional tolerance, and 1D live sibling slide.
 * All bounding rects are cached ONCE at pointerdown; pointermove mutates only transform/classes.
 */
export function attachZeroThrashDrag<TItem>(opts: DragBindingOptions<TItem>): () => void {
  const mode: DragMode = opts.mode || 'offer-to-slot';
  let active = false;
  let pointerId: number | null = null;
  let captured = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let dragging = false;
  let sourceEl: HTMLElement | null = null;
  let sourceData: TItem | null = null;
  let sourceIndex = -1;
  let sourceSlotStepPx = 60;
  let railTopBound = 0;
  let railBottomBound = 0;
  let railLeftBound = 0;
  let railRightBound = 0;
  let ghostEl: HTMLElement | null = null;
  let dropRects: Array<CachedDropRect<TItem>> = [];
  let hoveredDropEl: HTMLElement | null = null;
  let currentTargetIndex = -1;
  let rafId: number | null = null;

  const clearSiblingTransforms = () => {
    for (const item of dropRects) {
      item.el.style.transform = '';
      item.el.classList.remove('is-drop-target');
    }
  };

  const cleanupVisuals = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (captured && sourceEl && pointerId !== null) {
      try {
        if (sourceEl.hasPointerCapture(pointerId)) {
          sourceEl.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore synthetic test pointers
      }
    }
    captured = false;
    if (ghostEl) {
      ghostEl.remove();
      ghostEl = null;
    }
    clearSiblingTransforms();
    hoveredDropEl = null;
    if (sourceEl) {
      sourceEl.classList.remove('is-drag-source', 'is-dragging-live');
      sourceEl.style.transform = '';
      sourceEl = null;
    }
    dropRects = [];
    sourceData = null;
    sourceIndex = -1;
    currentTargetIndex = -1;
    dragging = false;
    active = false;
    pointerId = null;
  };

  const findDropAt = (x: number, y: number): CachedDropRect<TItem> | null => {
    if (dropRects.length === 0) return null;

    if (mode === 'rail-1d') {
      const centerY = (railTopBound + railBottomBound) * 0.5;
      if (Math.abs(y - centerY) > RAIL_Y_TOLERANCE_PX) return null;
      const clampedX = Math.max(railLeftBound, Math.min(railRightBound, x));
      let closest = dropRects[0];
      let bestDist = Math.abs(clampedX - closest.cx);
      for (let i = 1; i < dropRects.length; i++) {
        const d = Math.abs(clampedX - dropRects[i].cx);
        if (d < bestDist) {
          bestDist = d;
          closest = dropRects[i];
        }
      }
      return closest;
    }

    if (mode === 'grid-2d') {
      let closest: CachedDropRect<TItem> | null = null;
      let bestDist = Infinity;
      for (const r of dropRects) {
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 10 && y <= r.bottom + 10) {
          return r;
        }
        const d = Math.hypot(x - r.cx, y - r.cy);
        if (d <= GRID_MAGNET_RADIUS_PX && d < bestDist) {
          bestDist = d;
          closest = r;
        }
      }
      return closest;
    }

    // offer-to-slot: exact containment first, then expanded tolerance nearest-center
    for (const r of dropRects) {
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return r;
      }
    }
    let best: CachedDropRect<TItem> | null = null;
    let bestDist = Infinity;
    for (const r of dropRects) {
      if (
        x >= r.left - OFFER_X_PAD_PX &&
        x <= r.right + OFFER_X_PAD_PX &&
        y >= r.top - OFFER_Y_PAD_PX &&
        y <= r.bottom + OFFER_Y_PAD_PX
      ) {
        const d = Math.hypot(x - r.cx, y - r.cy);
        if (d < bestDist) {
          bestDist = d;
          best = r;
        }
      }
    }
    return best;
  };

  const applyFrame = () => {
    rafId = null;
    if (!active || !dragging || !sourceEl) return;

    const dx = lastX - startX;
    const dy = lastY - startY;
    const hit = findDropAt(lastX, lastY);

    if (mode === 'rail-1d') {
      const clampedY = Math.max(-28, Math.min(28, dy * 0.45));
      sourceEl.style.transform = `translate3d(${Math.round(dx)}px, ${Math.round(clampedY)}px, 0) scale(1.06)`;
      const nextTargetIdx = hit ? hit.index : sourceIndex;
      if (nextTargetIdx !== currentTargetIndex) {
        currentTargetIndex = nextTargetIdx;
        for (const item of dropRects) {
          if (item.el === sourceEl) continue;
          let shift = 0;
          if (sourceIndex >= 0 && nextTargetIdx > sourceIndex) {
            if (item.index > sourceIndex && item.index <= nextTargetIdx) {
              shift = -sourceSlotStepPx;
            }
          } else if (sourceIndex >= 0 && nextTargetIdx < sourceIndex) {
            if (item.index >= nextTargetIdx && item.index < sourceIndex) {
              shift = sourceSlotStepPx;
            }
          }
          item.el.style.transform = shift !== 0 ? `translate3d(${Math.round(shift)}px, 0, 0)` : '';
          item.el.classList.toggle('is-drop-target', item.index === nextTargetIdx && nextTargetIdx !== sourceIndex);
        }
      }
      return;
    }

    if (ghostEl) {
      ghostEl.style.transform = `translate3d(${Math.round(lastX - 48)}px, ${Math.round(lastY - 22)}px, 0)`;
    }
    const nextHover = hit ? hit.el : null;
    if (hoveredDropEl !== nextHover) {
      if (hoveredDropEl) hoveredDropEl.classList.remove('is-drop-target');
      if (nextHover) nextHover.classList.add('is-drop-target');
      hoveredDropEl = nextHover;
    }
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 || opts.signal.aborted) return;
    const rawTarget = ev.target as HTMLElement | null;
    if (!rawTarget) return;
    if (rawTarget.closest('[data-v5-action="open-detail"]')) return;
    const src = rawTarget.closest<HTMLElement>(opts.sourceSelector);
    if (!src || !opts.root.contains(src)) return;
    const sData = opts.readSourceData(src);
    if (sData === null) return;

    cleanupVisuals();
    active = true;
    pointerId = ev.pointerId;
    startX = ev.clientX;
    startY = ev.clientY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    sourceEl = src;
    sourceData = sData;

    const targets = opts.root.querySelectorAll<HTMLElement>(opts.dropSelector);
    for (const el of targets) {
      if (typeof el.getAnimations === 'function') {
        for (const anim of el.getAnimations()) {
          const timing = anim.effect?.getTiming?.();
          if (timing && timing.iterations !== Infinity) {
            try {
              anim.finish();
            } catch {
              anim.cancel();
            }
          }
        }
      }
    }
    const cached: Array<CachedDropRect<TItem>> = [];
    let minL = Infinity;
    let maxR = -Infinity;
    let minT = Infinity;
    let maxB = -Infinity;
    let idxCounter = 0;

    for (const el of targets) {
      const data = opts.readDropData(el);
      if (data === null) continue;
      const rect = el.getBoundingClientRect();
      if (el === src) sourceIndex = idxCounter;
      cached.push({
        el,
        data,
        index: idxCounter,
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        cx: rect.left + rect.width * 0.5,
        cy: rect.top + rect.height * 0.5,
        width: rect.width,
      });
      if (rect.left < minL) minL = rect.left;
      if (rect.right > maxR) maxR = rect.right;
      if (rect.top < minT) minT = rect.top;
      if (rect.bottom > maxB) maxB = rect.bottom;
      idxCounter += 1;
    }

    dropRects = cached;
    railLeftBound = minL;
    railRightBound = maxR;
    railTopBound = minT;
    railBottomBound = maxB;
    currentTargetIndex = sourceIndex;

    if (cached.length >= 2) {
      sourceSlotStepPx = Math.max(44, cached[1].cx - cached[0].cx);
    } else if (cached.length === 1) {
      sourceSlotStepPx = Math.max(44, cached[0].width + 5);
    }
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!active || pointerId !== ev.pointerId || !sourceEl || sourceData === null) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (!dragging) {
      const dist = Math.hypot(lastX - startX, lastY - startY);
      if (dist < DRAG_THRESHOLD_PX) return;
      dragging = true;
      try {
        sourceEl.setPointerCapture(ev.pointerId);
        captured = true;
      } catch {
        captured = false;
      }

      if (mode === 'rail-1d') {
        sourceEl.classList.add('is-dragging-live');
      } else {
        sourceEl.classList.add('is-drag-source');
        const g = document.createElement('div');
        g.className = 'v5-drag-ghost';
        g.textContent = opts.getGhostLabel(sourceEl, sourceData);
        g.style.transform = `translate3d(${Math.round(lastX - 48)}px, ${Math.round(lastY - 22)}px, 0)`;
        document.body.appendChild(g);
        ghostEl = g;
      }
    }
    if (rafId === null) {
      rafId = window.requestAnimationFrame(applyFrame);
    }
  };

  const onPointerUp = (ev: PointerEvent) => {
    if (!active || pointerId !== ev.pointerId) return;
    const wasDragging = dragging;
    const capturedEl = sourceEl;
    const capturedSource = sourceData;
    const hit = wasDragging ? findDropAt(ev.clientX, ev.clientY) : null;
    cleanupVisuals();

    if (!capturedEl || capturedSource === null) return;
    if (!wasDragging) {
      opts.onTap(capturedEl, capturedSource);
      return;
    }
    if (hit) {
      opts.onDrop(capturedSource, hit.data);
    }
  };

  const onPointerCancel = (ev: PointerEvent) => {
    if (!active || pointerId !== ev.pointerId) return;
    cleanupVisuals();
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && active) {
      cleanupVisuals();
    }
  };

  opts.root.addEventListener('pointerdown', onPointerDown, { signal: opts.signal });
  window.addEventListener('pointermove', onPointerMove, { signal: opts.signal, passive: true });
  window.addEventListener('pointerup', onPointerUp, { signal: opts.signal });
  window.addEventListener('pointercancel', onPointerCancel, { signal: opts.signal });
  window.addEventListener('keydown', onKeyDown, { signal: opts.signal });

  return cleanupVisuals;
}

export interface SwipeCarouselOptions {
  root: HTMLElement;
  carouselSelector: string;
  stageSelector: string;
  onStep: (delta: -1 | 1) => void;
  onTapHero: () => void;
  signal: AbortSignal;
}

/**
 * Enables live 120fps horizontal pointer/touch swiping across S2 Workshop hero card carousel.
 * Dragging horizontally translates the card stage in real time and commits prev/next step on release.
 */
export function attachHorizontalSwipeCarousel(opts: SwipeCarouselOptions): () => void {
  let tracking = false;
  let swiping = false;
  let pointerId: number | null = null;
  let capturedEl: HTMLElement | null = null;
  let stageEl: HTMLElement | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let startTime = 0;
  let rafId: number | null = null;

  const reset = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (capturedEl && pointerId !== null) {
      try {
        if (capturedEl.hasPointerCapture(pointerId)) {
          capturedEl.releasePointerCapture(pointerId);
        }
      } catch {
        // ignore
      }
    }
    if (stageEl) {
      stageEl.style.transition = '';
      stageEl.style.transform = '';
      stageEl.classList.remove('is-swiping');
    }
    tracking = false;
    swiping = false;
    pointerId = null;
    capturedEl = null;
    stageEl = null;
  };

  const drawFrame = () => {
    rafId = null;
    if (!tracking || !swiping || !stageEl) return;
    const dx = Math.max(-140, Math.min(140, lastX - startX));
    const tilt = (dx * 0.045).toFixed(2);
    stageEl.style.transform = `translate3d(${Math.round(dx * 0.9)}px, 0, 0) rotate(${tilt}deg)`;
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 || opts.signal.aborted) return;
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(
        '.v5-ws-arrow, [data-v5-action="open-detail"], [data-v5-action="workshop-focus-idx"]'
      )
    ) {
      return;
    }
    const carousel = target.closest<HTMLElement>(opts.carouselSelector);
    if (!carousel || !opts.root.contains(carousel)) return;
    const stage = carousel.querySelector<HTMLElement>(opts.stageSelector);
    if (!stage) return;

    reset();
    tracking = true;
    pointerId = ev.pointerId;
    capturedEl = carousel;
    stageEl = stage;
    startX = ev.clientX;
    startY = ev.clientY;
    lastX = ev.clientX;
    startTime = performance.now();
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!tracking || pointerId !== ev.pointerId || !stageEl) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    lastX = ev.clientX;

    if (!swiping) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        reset();
        return;
      }
      swiping = true;
      stageEl.classList.add('is-swiping');
      if (capturedEl) {
        try {
          capturedEl.setPointerCapture(ev.pointerId);
        } catch {
          // ignore
        }
      }
    }

    if (rafId === null) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  const onPointerUp = (ev: PointerEvent) => {
    if (!tracking || pointerId !== ev.pointerId) return;
    const dx = ev.clientX - startX;
    const elapsed = Math.max(16, performance.now() - startTime);
    const vx = dx / elapsed;
    const wasSwiping = swiping;
    const targetStage = stageEl;
    const hitHero = (ev.target as HTMLElement | null)?.closest('.v5-luxury-hero-card');
    reset();

    if (!wasSwiping) {
      if (hitHero) {
        opts.onTapHero();
      }
      return;
    }

    if (dx <= -36 || vx <= -0.26) {
      opts.onStep(1);
    } else if (dx >= 36 || vx >= 0.26) {
      opts.onStep(-1);
    } else if (targetStage && typeof targetStage.animate === 'function') {
      targetStage.animate(
        [{ transform: `translate3d(${Math.round(dx * 0.7)}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
  };

  const onPointerCancel = (ev: PointerEvent) => {
    if (!tracking || pointerId !== ev.pointerId) return;
    reset();
  };

  opts.root.addEventListener('pointerdown', onPointerDown, { signal: opts.signal });
  window.addEventListener('pointermove', onPointerMove, { signal: opts.signal, passive: true });
  window.addEventListener('pointerup', onPointerUp, { signal: opts.signal });
  window.addEventListener('pointercancel', onPointerCancel, { signal: opts.signal });

  return reset;
}
