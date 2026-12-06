<script lang="ts">
  import { getStudio } from '../studio.svelte';
  import { pixelsPerSecond } from './track-layout';
  let { width, labelWidth = $bindable() }: { width: number; labelWidth: number } = $props();
  const { playback } = getStudio();
  const duration = $derived(playback.duration);
  const time = $derived(playback.time);
  const seek = playback.seek;
  const pixels = pixelsPerSecond;
  const ticks = $derived(Array.from({ length: Math.floor(width / pixels) + 1 }, (_, index) => index));
</script>

<div class="timeline-row timeline-ruler-row">
  <div class="timeline-label" bind:offsetWidth={labelWidth}>Expressions</div>
  <div class="ruler-controls">
    {#if duration}<div
        class="ruler-playhead"
        style:left={time * pixels + 'px'}
        aria-hidden="true"
      ></div>{/if}
    <div class="track-ruler" aria-hidden="true">
      {#each ticks as tick (tick)}
        <span style:left={Math.min(tick * pixels, width - 12) + 'px'}>{tick}s</span>
      {/each}
    </div>
    <input
      class="scrubber"
      type="range"
      aria-label="Scrub timeline"
      min="0"
      max={duration || 1}
      style:width={Math.max(1, duration * pixels) + 'px'}
      step="any"
      value={time}
      disabled={!duration}
      oninput={(event) => seek(Number(event.currentTarget.value))}
    />
  </div>
</div>
