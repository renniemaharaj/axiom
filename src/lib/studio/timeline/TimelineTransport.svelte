<script lang="ts">
  import {
    Play,
    Pause,
    SkipBack,
    SkipForward,
    Rewind,
    Square,
    StepBack,
    StepForward,
  } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import Button from '../../components/ui/Button.svelte';
  import ActionGroup from '../../components/ui/ActionGroup.svelte';
  import { getStudio } from '../studio.svelte';
  const { playback } = getStudio();
  const { seek, play, previous, stop, playNext } = playback;
  const duration = $derived(playback.duration);
  const time = $derived(playback.time);
  const playing = $derived(playback.playing);
  const canAdvance = $derived(playback.canAdvance);
  const format = (value: number) => value.toFixed(2) + 's';
</script>

<ActionGroup class="transport" label="Playback controls">
  <IconButton
    icon={SkipBack}
    label="Go to start"
    size={15}
    onclick={() => seek(0)}
    disabled={!duration}
  />
  <IconButton
    icon={StepBack}
    label="Previous transformation"
    size={15}
    onclick={previous}
    disabled={time === 0}
  />
  <IconButton
    icon={Rewind}
    label="Play reverse"
    size={15}
    onclick={() => play(-1)}
    disabled={!duration}
  />
  <Button
    class="play-button"
    aria-label={playing ? 'Pause' : 'Play timeline'}
    title={playing ? 'Pause' : 'Play timeline'}
    onclick={() => play(1)}
    disabled={!duration}
  >
    {#if playing}<Pause size={15} fill="currentColor" />{:else}<Play
        size={15}
        fill="currentColor"
      />{/if}
  </Button>
  <IconButton icon={Square} label="Stop playback" size={14} onclick={stop} disabled={!duration} />
  <IconButton
    icon={StepForward}
    label="Play next transformation"
    size={15}
    onclick={playNext}
    disabled={!canAdvance}
  />
  <span class="go-to-end"
    ><IconButton
      icon={SkipForward}
      label="Go to end"
      size={15}
      onclick={() => seek(duration)}
      disabled={!duration}
    /></span
  >
  <span class="timecode">{format(time)} <span>/ {format(duration)}</span></span>
</ActionGroup>
