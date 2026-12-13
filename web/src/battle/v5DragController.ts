export interface DragBindingOptions<TItem> {
  root: HTMLElement;
  sourceSelector: string;
  dropSelector: string;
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
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const DRAG_THRESHOLD_PX = 6;

/**
 * Installs a zero-layout-thrash pointer drag controller with 6px tap tolerance.
 * All bounding rects are read once at pointerdown; pointermove only schedules a transform-only rAF.
 */
export function attachZeroThrashDrag<TItem>(opts: DragBindingOptions<TItem>): () => void {
  let active = false;
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let dragging = false;
  let sourceEl: HTMLElement | null = null;
  let sourceData: TItem | null = null;
  let ghostEl: HTMLElement | null = null;
  let dropRects: Array<CachedDropRect<TItem>> = [];
  let hoveredDropEl: HTMLElement | null = null;
  let rafId: number | null = null;

  const cleanupVisuals = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (ghostEl) {
      ghostEl.remove();
      ghostEl = null;
    }
    if (hoveredDropEl) {
      hoveredDropEl.classList.remove('is-drop-target');
      hoveredDropEl = null;
    }
    if (sourceEl) {
      sourceEl.classList.remove('is-drag-source');
      sourceEl = null;
    }
    dropRects = [];
    sourceData = null;
    dragging = false;
    active = false;
    pointerId = null;
  };

  const findDropAt = (x: number, y: number): CachedDropRect<TItem> | null => {
    for (const r of dropRects) {
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return r;
      }
    }
    return null;
  };

  const applyFrame = () => {
    rafId = null;
    if (!active || !dragging || !ghostEl) return;
    // GPU-only transform update (Layout = 0)
    ghostEl.style.transform = `translate3d(${Math.round(lastX - 48)}px, ${Math.round(lastY - 22)}px, 0)`;
    const hit = findDropAt(lastX, lastY);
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
    // Do not intercept sibling info / nested controls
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

    // Cache drop rects ONCE on pointerdown so pointermove does 0 layout reads
    const targets = opts.root.querySelectorAll<HTMLElement>(opts.dropSelector);
    const cached: Array<CachedDropRect<TItem>> = [];
    for (const el of targets) {
      const data = opts.readDropData(el);
      if (data === null) continue;
      const rect = el.getBoundingClientRect();
      cached.push({
        el,
        data,
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      });
    }
    dropRects = cached;
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!active || pointerId !== ev.pointerId || !sourceEl || sourceData === null) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (!dragging) {
      const dist = Math.hypot(lastX - startX, lastY - startY);
      if (dist < DRAG_THRESHOLD_PX) return;
      dragging = true;
      sourceEl.classList.add('is-drag-source');
      const g = document.createElement('div');
      g.className = 'v5-drag-ghost';
      g.textContent = opts.getGhostLabel(sourceEl, sourceData);
      g.style.transform = `translate3d(${Math.round(lastX - 48)}px, ${Math.round(lastY - 22)}px, 0)`;
      document.body.appendChild(g);
      ghostEl = g;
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
