// scrollIntoView also scrolls outer ancestors (including the document), which
// can move the app header off screen. Move only the intended catalog column.
export function scrollWithinContainer(target: HTMLElement | null, behavior: ScrollBehavior = 'smooth'): void {
  const container = target?.closest<HTMLElement>('.station-scroll-container');
  if (!target || !container) return;
  const top = container.scrollTop + target.getBoundingClientRect().top
    - container.getBoundingClientRect().top - container.clientTop;
  container.scrollTo({ top: Math.max(0, top), behavior });
}
