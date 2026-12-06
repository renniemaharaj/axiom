<script lang="ts">
  import type { InputChange } from '../../components/ui/callbacks';
  import { ChevronDown } from 'lucide-svelte';
  import Checkbox from '../../components/ui/Checkbox.svelte';
  import TimelineClip from './TimelineClip.svelte';
  import { branchColor, groupDerivationSteps } from '../../workspace/derivations';
  import type { TimelineTrack } from '../../workspace/timeline';
  import { getStudio } from '../studio.svelte';
  import { pixelsPerSecond as pixels } from './track-layout';
  const {
    track,
    lane,
    index,
    width,
    folded,
  }: {
    track: TimelineTrack;
    lane: TimelineTrack['lanes'][number];
    index: number;
    width: number;
    folded: Record<string, boolean>;
  } = $props();
  const { playback, selection: workspaceSelection } = getStudio();
  const selection = $derived(workspaceSelection.mathView);
  const playing = $derived(playback.playing);
  const playingSteps = $derived(playback.activeSteps);
  const scope = $derived(playback.scope);
  const mode = $derived(playback.mode);
  const participants = $derived(playback.participants);
  const onBranch = workspaceSelection.activateMathBranch;
  const branch = $derived(lane.branch);
  const key = $derived(track.id + '/' + branch.id);
  const parent = $derived(track.lanes.findIndex((entry) => entry.branch.id === branch.parent));
  const fork = $derived(
    track.lanes.flatMap((entry) => entry.steps).find((step) => step.state?.id === branch.fork),
  );
  function toggleBranch(id: string, checked: boolean) {
    const chosen = participants[track.id] ?? track.lanes.map((lane) => lane.branch.id);
    playback.participants = {
      ...participants,
      [track.id]: checked ? [...chosen, id] : chosen.filter((branch) => branch !== id),
    };
    playback.onPlaybackSettingsChange(true);
  }
</script>

<div class="timeline-row branch-row" style:--branch-color={branchColor(branch.color)}>
  <div
    class="timeline-label branch-label"
    class:current={selection?.tile === track.id && selection.branch === branch.id}
    class:playing={playing &&
      playingSteps.some((step) => step.objectId === track.id && step.branch === branch.id)}
  >
    <button
      type="button"
      aria-label={'Toggle ' + branch.name + ' lane'}
      aria-expanded={!folded[key]}
      onclick={() => (folded[key] = !folded[key])}
      ><ChevronDown size={13} class={folded[key] ? 'folded' : ''} /></button
    >
    {#if scope === 'workspace' && mode !== 'active'}
      <Checkbox
        aria-label={'Play ' + branch.name}
        checked={participants[track.id]?.includes(branch.id) ?? true}
        onchange={(event: InputChange) => toggleBranch(branch.id, event.currentTarget.checked)}
      />
    {/if}
    <button type="button" class="branch-name" onclick={() => onBranch(track.id, branch.id)}
      >{branch.name}</button
    >
  </div>
  <div class="track-clips" role="group" aria-label={branch.name + ' transformations'}>
    {#if !folded[key]}
      {#if parent >= 0 && lane.steps[0]}
        {@const from = (fork?.end ?? 0) * pixels}
        {@const to = lane.steps[0].start * pixels}
        {@const delta = (index - parent) * 45}
        <svg
          class="timeline-fork"
          {width}
          height={delta + 24}
          style:top={-delta + 'px'}
          aria-hidden="true"
        >
          <path d={`M ${from} 22 V ${delta + 22} H ${to}`} />
          <circle cx={from} cy="22" r="3" />
        </svg>
      {/if}
      {#each groupDerivationSteps(lane.steps, (step) => step.state?.group) as group (group.id)}
        {#if group.label && group.steps[0]}
          <button
            type="button"
            class="trace-toggle"
            aria-expanded={!folded[group.id]}
            style:left={group.steps[0].start * pixels + 'px'}
            onclick={() => (folded[group.id] = !folded[group.id])}
            >{folded[group.id] ? '▸' : '▾'} {group.label} · {group.steps.length}</button
          >
        {/if}
        {#if !folded[group.id]}
          {#each group.steps as step (step.id)}<TimelineClip {step} />{/each}
        {/if}
      {/each}
    {/if}
  </div>
</div>
