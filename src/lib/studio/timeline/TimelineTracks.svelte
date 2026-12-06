<script lang="ts">
  import ScrollArea from '../../components/ui/ScrollArea.svelte';
  import TimelineRuler from './TimelineRuler.svelte';
  import TimelineTrack from './TimelineTrack.svelte';
  import { getStudio } from '../studio.svelte';
  import { pixelsPerSecond as pixels } from './track-layout';
  const { folded }: { folded: Record<string, boolean> } = $props();
  const { playback } = getStudio();
  const tracks = $derived(playback.plan.tracks);
  const extent = $derived(playback.plan.extent);
  const duration = $derived(playback.duration);
  const time = $derived(playback.time);
  let viewportWidth = $state(0);
  let labelWidth = $state(148);
  const width = $derived(Math.ceil(Math.max(6 * pixels, extent * pixels, viewportWidth - labelWidth)));
</script>

<ScrollArea class="timeline-body tree-timeline" bind:clientWidth={viewportWidth}>
  <div class="timeline-grid" style:--track-width={width + 'px'}>
    <TimelineRuler {width} bind:labelWidth />
    {#each tracks as track (track.id)}
      <TimelineTrack {track} {width} {folded} />
    {/each}
    {#if duration}<div
        class="playhead tree-playhead"
        style:left={time * pixels + 'px'}
        aria-hidden="true"
      ></div>{/if}
  </div>
</ScrollArea>
