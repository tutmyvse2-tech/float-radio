import { useCallback, useLayoutEffect, useRef } from 'react';
export function wrapCarouselPosition(x: number, span: number, middle = 1) {
  if (!Number.isFinite(span) || span <= 0 || !Number.isFinite(x)) return x;
  const start = span * middle;
  return x >= start && x < start + span ? x : start + ((x - start) % span + span) % span;
}
export function useLoopingCarousel(orderKey: string, middle = 1) {
  const ref = useRef<HTMLDivElement>(null), spanRef = useRef(0);
  const normalize = useCallback(() => {
    const el = ref.current; if (!el || !spanRef.current) return;
    const next = wrapCarouselPosition(el.scrollLeft, spanRef.current, middle);
    if (Math.abs(next - el.scrollLeft) > .5) el.scrollLeft = next;
  }, [middle]);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const measure = () => {
      const a = el.querySelector<HTMLElement>('[data-loop-copy="0"]'), b = el.querySelector<HTMLElement>('[data-loop-copy="1"]');
      if (!a || !b) return;
      const span = b.offsetLeft - a.offsetLeft; if (span <= 0) return;
      const progress = spanRef.current ? el.scrollLeft / spanRef.current - middle : 0;
      spanRef.current = span; el.scrollLeft = wrapCarouselPosition((middle + progress) * span, span, middle);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(el); el.querySelectorAll<HTMLElement>('[data-loop-copy="1"]').forEach(child => observer?.observe(child));
    el.addEventListener('scroll', normalize, { passive: true }); window.addEventListener('resize', measure);
    let alive = true; document.fonts?.ready.then(() => { if (alive) measure(); });
    return () => { alive = false; observer?.disconnect(); el.removeEventListener('scroll', normalize); window.removeEventListener('resize', measure); };
  }, [orderKey, middle, normalize]);
  const scrollBy = useCallback((delta: number) => { if (ref.current) { ref.current.scrollLeft += delta; normalize(); } }, [normalize]);
  return { ref, normalize, scrollBy };
}
