<script lang="ts">
  import Button from '../../components/ui/Button.svelte';
  import { ChevronDown } from 'lucide-svelte';
  import TimelineClip from './TimelineClip.svelte';
  import TimelineLane from './TimelineLane.svelte';
  import type { TimelineTrack } from '../../workspace/timeline';
  import { getStudio } from '../studio.svelte';
  const {
    track,
    width,
    folded,
  }: { track: TimelineTrack; width: number; folded: Record<string, boolean> } = $props();
  const { selection } = getStudio();
  const focused = $derived(selection.selection[0]);
</script>

<div
  class="timeline-stack"
  data-expression={track.id}
  role="group"
  aria-label={track.name + ' timeline stack'}
>
  <div class="timeline-row">
    <Button
      class={['timeline-label stack-label', { current: focused === track.id }]}
      aria-label={'Toggle ' + track.name + ' timeline stack'}
      aria-expanded={!folded[track.id]}
      onclick={() => (folded[track.id] = !folded[track.id])}
    >
      <ChevronDown size={13} class={folded[track.id] ? 'folded' : ''} />{track.name}
    </Button>
    {#if !folded[track.id] && track.steps.length}
      <div class="track-clips" role="group" aria-label={track.name + ' transformations'}>
        {#each track.steps as step (step.id)}<TimelineClip {step} />{/each}
      </div>
    {/if}
  </div>
  {#if !folded[track.id]}
    {#each track.lanes as lane, index (lane.branch.id)}
      <TimelineLane {track} {lane} {index} {width} {folded} />
    {/each}
  {/if}
</div>
