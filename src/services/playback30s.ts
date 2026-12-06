/**
 * Count bounded, observed media-time progress for one source, not a wall timer.
 * Pause/buffering retain accumulated time; a source change starts a new session.
 * No audio controls, network, persistence or background polling are used here.
 */
export function observePlayback30s(
  audio: HTMLAudioElement,
  report: () => void,
  isAllowed: () => boolean,
  now: () => number = () => performance.now()
): () => void {
  const threshold = 30;
  const maxGapMs = 5000;
  let source = '';
  let total = 0;
  let reported = false;
  let playing = false;
  let anchor: { media: number; wall: number; rate: number } | null = null;

  const syncSource = () => {
    const next = audio.src || audio.currentSrc;
    if (next !== source) {
      source = next;
      total = 0;
      reported = false;
      playing = false;
      anchor = null;
    }
    return Boolean(source);
  };

  const allowed = () => {
    try { return isAllowed() === true; } catch { return false; }
  };

  const sample = (allowStopped = false) => {
    if (!syncSource()) return;
    if (!allowed()) {
      // Discard pre-consent progress; never reconstruct it after permission.
      total = 0;
      anchor = null;
      return;
    }
    if (reported) return;
    if (!playing || audio.error || audio.seeking || audio.readyState < 3 ||
        (!allowStopped && (audio.paused || audio.ended))) {
      anchor = null;
      return;
    }
    const media = audio.currentTime;
    const wall = now();
    const rate = audio.playbackRate;
    if (!Number.isFinite(media) || !Number.isFinite(wall) ||
        !Number.isFinite(rate) || rate <= 0) {
      anchor = null;
      return;
    }
    const previous = anchor;
    anchor = { media, wall, rate };
    if (!previous) return;
    const gap = wall - previous.wall;
    const progress = media - previous.media;
    // Long background gaps, backwards clocks, seeks and discontinuities do not
    // provide continuous evidence. Re-anchor rather than backfilling the gap.
    if (gap <= 0 || gap > maxGapMs || progress <= 0 || rate !== previous.rate) return;
    const plausible = gap / 1000 * rate;
    if (progress > plausible + 0.25) return;
    total += Math.min(progress, plausible);
    if (total < threshold) return;
    reported = true;
    anchor = null;
    try { report(); } catch {
      // Analytics failure must not affect playback or produce repeat reports.
    }
  };

  const onPlay = () => {
    syncSource();
    playing = false; // A request is not actual playback; wait for `playing`.
    anchor = null;
  };
  const onPlaying = () => {
    syncSource();
    if (audio.paused || audio.ended || audio.error || audio.seeking || audio.readyState < 3) return;
    playing = true;
    sample();
  };
  const onProgress = () => sample();
  const onStop = () => {
    // currentTime at pause/end may include a short valid tail since timeupdate.
    sample(true);
    playing = false;
    anchor = null;
  };
  const onGap = () => {
    syncSource();
    playing = false;
    anchor = null;
  };
  const onSeeked = () => {
    syncSource();
    // Seeking itself never contributes; a fresh `playing` resumes accounting.
    anchor = null;
  };
  const onRateChange = () => { anchor = null; };
  const listeners: [string, () => void][] = [
    ['play', onPlay], ['playing', onPlaying], ['timeupdate', onProgress],
    ['pause', onStop], ['ended', onStop], ['waiting', onGap], ['error', onGap],
    ['emptied', onGap], ['loadstart', onGap], ['seeking', onGap],
    ['seeked', onSeeked], ['ratechange', onRateChange],
    // `stalled` is a network event: buffered audio may still be progressing.
    ['stalled', onProgress]
  ];
  for (const [name, listener] of listeners) audio.addEventListener(name, listener);
  return () => {
    for (const [name, listener] of listeners) audio.removeEventListener(name, listener);
    playing = false;
    anchor = null;
  };
}
