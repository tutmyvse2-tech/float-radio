/**
 * Observe native media lifecycle only; never start, pause, reload or seek audio.
 * A native `play` marks a new start/resume. Buffer recovery emits `playing`
 * without a new `play`, so it must not count a second time.
 */
export function observePlaybackStarted(
  audio: HTMLAudioElement,
  report: () => void
): () => void {
  let reported = false;
  let lastSource = '';

  const onPlay = () => {
    reported = false;
  };

  const onPlaying = () => {
    // A fulfilled play() promise/UI status alone is not a playback signal.
    if (audio.paused || audio.ended || audio.error || audio.readyState < 3) return;
    const source = audio.currentSrc || audio.src;
    if (!source) return;
    if (source !== lastSource) {
      lastSource = source;
      reported = false;
    }
    if (reported) return;
    // Consume before reporting, even if analytics is denied/unavailable/fails.
    // Do not replay an old start after a consent change or buffer recovery.
    reported = true;
    try {
      report();
    } catch {
      // Analytics must never interrupt playback or other media event listeners.
    }
  };

  audio.addEventListener('play', onPlay);
  audio.addEventListener('playing', onPlaying);
  return () => {
    audio.removeEventListener('play', onPlay);
    audio.removeEventListener('playing', onPlaying);
  };
}
