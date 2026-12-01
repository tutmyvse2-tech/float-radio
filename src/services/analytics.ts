/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const YM_COUNTER_ID = 114808337;

export function trackGoal(name: string, params?: Record<string, unknown>): void {
  try {
    if (typeof window === 'undefined' || typeof window.ym !== 'function') return;
    if (params && Object.keys(params).length > 0) {
      window.ym(YM_COUNTER_ID, 'reachGoal', name, params);
    } else {
      window.ym(YM_COUNTER_ID, 'reachGoal', name);
    }
  } catch {
    // Analytics must never interrupt playback or UI
  }
}
