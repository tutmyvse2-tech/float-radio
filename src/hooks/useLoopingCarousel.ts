import { useCallback, useLayoutEffect, useRef } from 'react';
export function wrapCarouselPosition(x: number, span: number, middle = 1) {
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(x)) return x;
  const start = span * middle;
  return x >= start && x < start + span ? x : start + ((x - start) % span + span) % span;
}
/** Copies form a continuous strip. Wrapping must be instant, never a smooth rewind.
 * Include conditional visibility/window/language in orderKey so late-mounted refs attach. */
export function useLoopingCarousel(orderKey: string, middle = 1, captureWheel = false) {
  const ref = useRef<HTMLDivElement>(null), spanRef = useRef(0);
  const jump = useCallback((left: number) => {
    const el = ref.current; if (el) el.scrollTo({ left, behavior: 'instant' });
  }, []);
  const normalize = useCallback(() => {
    const el = ref.current; if (!el || !spanRef.current) return;
    const next = wrapCarouselPosition(el.scrollLeft, spanRef.current, middle);
    if (Math.abs(next - el.scrollLeft) > .5) jump(next);
  }, [middle, jump]);
  const scrollBy = useCallback((delta: number) => {
    const el = ref.current; if (!el || !Number.isFinite(delta)) return;
    // Wrap BEFORE assignment, so even a large trackpad/arrow delta cannot hit a physical edge.
    jump(wrapCarouselPosition(el.scrollLeft + delta, spanRef.current, middle));
  }, [middle, jump]);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const ownerWindow = el.ownerDocument.defaultView || window;
    const measure = () => {
      const a = el.querySelector<HTMLElement>('[data-loop-copy="0"]'), b = el.querySelector<HTMLElement>('[data-loop-copy="1"]');
      if (!a || !b) return;
      const span = b.offsetLeft - a.offsetLeft; if (span <= 0) return;
      const progress = spanRef.current ? el.scrollLeft / spanRef.current - middle : 0;
      spanRef.current = span; jump(wrapCarouselPosition((middle + progress) * span, span, middle));
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(el); el.querySelectorAll<HTMLElement>('[data-loop-copy="1"]').forEach(child => observer?.observe(child));
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // Preserve browser pinch/zoom.
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!raw) return;
      event.preventDefault();
      scrollBy(raw * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientWidth : 1));
    };
    if (captureWheel) el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('scroll', normalize, { passive: true }); ownerWindow.addEventListener('resize', measure);
    let alive = true; el.ownerDocument.fonts?.ready.then(() => { if (alive) measure(); });
    return () => { alive = false; observer?.disconnect(); el.removeEventListener('scroll', normalize); el.removeEventListener('wheel', wheel); ownerWindow.removeEventListener('resize', measure); };
  }, [orderKey, middle, captureWheel, normalize, scrollBy, jump]);
  return { ref, normalize, scrollBy };
}
