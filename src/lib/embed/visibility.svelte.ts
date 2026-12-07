import { untrack } from 'svelte';
import type { Studio } from '../studio/studio.svelte';

export function observeEmbed(studio: Studio, element: HTMLElement): () => void {
  const playback = studio.playback;
  const options = studio.embed?.settings.playback;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let intersecting = false;
  let resume: { direction: 1 | -1; boundary?: number | undefined } | undefined;
  let autoplay = options?.autoplay !== 'off';

  function update() {
    const visible = intersecting && !document.hidden;
    if (visible === playback.visible) return;
    playback.visible = visible;

    if (!visible) {
      if (playback.playing) {
        resume = { direction: playback.direction, boundary: playback.playbackBoundary };
        playback.pause();
      }
    } else if (resume) {
      playback.startPlayback(playback.time, resume.direction, resume.boundary);
      resume = undefined;
    } else if (autoplay) {
      autoplay = false;
      if (!motionPreference.matches) playback.play(1);
    }
  }

  if (options?.autoplay === 'initialization' && playback.duration && !motionPreference.matches) {
    resume = { direction: 1 };
    autoplay = false;
    if (!playback.previewing || playback.time >= playback.duration) playback.seek(0);
  }

  const observer = new IntersectionObserver(([entry]) => {
    intersecting = !!entry?.isIntersecting && entry.intersectionRatio > 0;
    untrack(update);
  });
  observer.observe(element);
  document.addEventListener('visibilitychange', update);
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}
