export function playerWindowLayout(bubble: boolean, screen: { availWidth?: number; availHeight?: number; availLeft?: number; availTop?: number }) {
  const availableWidth = Math.max(180, screen.availWidth || 1280);
  const availableHeight = Math.max(180, screen.availHeight || 900);
  const width = Math.min(bubble ? 260 : 360, availableWidth - 16);
  const height = Math.min(bubble ? 250 : 740, availableHeight - 24);
  return {
    width, height,
    left: Math.round((screen.availLeft || 0) + availableWidth - width - 12),
    top: Math.round((screen.availTop || 0) + 12)
  };
}

/** Browser/OS positioning is best effort. A resize rejection must not skip moveTo. */
export function applyPlayerWindowLayout(target: Pick<Window, 'resizeTo' | 'moveTo'>, layout: ReturnType<typeof playerWindowLayout>) {
  try { target.resizeTo(layout.width, layout.height); } catch { /* OS minimum size */ }
  try { target.moveTo(layout.left, layout.top); } catch { /* native PiP can forbid movement */ }
}

/** In-page bubble has no OS restriction and starts at the top, below the header. */
export function floatingBubblePosition(width: number, height: number, bubbleWidth: number, bubbleHeight: number, headerBottom: number) {
  return {
    x: Math.max(12, width - bubbleWidth - 12),
    y: Math.min(Math.max(16, headerBottom + 12), Math.max(12, height - bubbleHeight - 12))
  };
}
