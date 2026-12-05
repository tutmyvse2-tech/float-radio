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
