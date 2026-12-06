/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
/** Analytics: regional permission/explicit choice required; no user-provided event parameters. */
export const YM_COUNTER_ID = 114808337;

declare global {
  interface Window {
    FloatPrivacy?: { granted: () => boolean; open: () => void };
  }
}
const ALLOWED_GOALS = new Set(['play', 'playback_started', 'playback_30s', 'favorite', 'search', 'share']);

export function trackGoal(name: string, _params?: Record<string, unknown>): void {
  try {
    if (typeof window === 'undefined' || window.FloatPrivacy?.granted() !== true ||
        typeof window.ym !== 'function' || !ALLOWED_GOALS.has(name)) return;
    // Deliberately drop search text, emails, station IDs, stream URLs and other parameters.
    window.ym(YM_COUNTER_ID, 'reachGoal', name);
  } catch {
    // Analytics must never interrupt playback or UI.
  }
}
