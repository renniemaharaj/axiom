<script lang="ts">
  import { describeAnimationChange } from '../../engine/animation/animation';
  import type { PlaybackStep } from '../../workspace/timeline';
  import { getStudio } from '../studio.svelte';
  import { pixelsPerSecond } from './track-layout';
  const { step }: { step: PlaybackStep } = $props();
  const { playback, selection: workspaceSelection } = getStudio();
  const active = $derived(playback.activeSteps.some((entry) => entry.id === step.id));
  const selection = $derived(workspaceSelection.mathView);
  const selected = $derived(step.objectId === selection?.tile && step.state?.id === selection?.step);
  const playClip = playback.playClip;
</script>

{#if step.clips[0]}
  {@const change = step.clips[0].change}
  {@const description = describeAnimationChange(change)}
  <button
    type="button"
    class="clip clip-{change.verdict.status}"
    class:current={selected}
    class:playing={active}
    aria-label={change.label}
    aria-current={selected ? 'step' : undefined}
    style:left={step.start * pixelsPerSecond + 'px'}
    style:width={Math.max(8, (step.end - step.start) * pixelsPerSecond - 2) + 'px'}
    title={description.clip + ' · ' + description.text}
    onclick={() => playClip(step)}
  >
    <span>{description.clip}</span>
  </button>
{/if}
