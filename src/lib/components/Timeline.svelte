<script lang="ts">
  import { ChevronDown, ChevronUp, Play, Pause, SkipBack, SkipForward, Rewind, FunctionSquare, Clapperboard } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  import type { PlaybackStep, TimelineTrack } from '../workspace/timeline';

  let { tracks, duration, time, playing, playingStep, canAdvance, collapsed,
    toggleCollapsed, seek, play, playClip, playNext }: {
    tracks: TimelineTrack[];
    duration: number;
    time: number;
    playing: boolean;
    playingStep?: string;
    canAdvance: boolean;
    collapsed: boolean;
    toggleCollapsed: () => void;
    seek: (time: number) => void;
    play: (direction: 1 | -1) => void;
    playClip: (step: PlaybackStep) => void;
    playNext: () => void;
  } = $props();

  const ticks = $derived(Array.from({ length: 7 }, (_, i) => duration * i / 6));
  const percent = (value: number) => `${duration ? value / duration * 100 : 0}%`;
  const format = (value: number) => `${value.toFixed(2)}s`;
  let timelineBody = $state<HTMLDivElement>();
  const isCurrent = (step: PlaybackStep) => playingStep ? playingStep === step.id : time >= step.start && time < step.end;
  const activeTrack = $derived(tracks.find(track => track.steps.some(isCurrent))?.id);

  $effect(() => {
    if (!playing || !activeTrack || !timelineBody) return;
    const active = timelineBody.querySelector<HTMLElement>('.track-label.current');
    if (!active) return;

    const viewport = timelineBody.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    const header = timelineBody.querySelector('.track-label-heading')?.getBoundingClientRect().height ?? 0;
    if (row.top < viewport.top + header) timelineBody.scrollTop -= viewport.top + header - row.top;
    else if (row.bottom > viewport.bottom) timelineBody.scrollTop += row.bottom - viewport.bottom;
  });
</script>

<section class="timeline" aria-label="Animation timeline">
  <div class="timeline-header">
    <div class="timeline-heading"><Clapperboard size={16} /> <h2>Timeline</h2></div>
    <div class="transport">
      <IconButton icon={SkipBack} label="Go to start" size={15} onclick={() => seek(0)} disabled={!duration} />
      <IconButton icon={Rewind} label="Play reverse" size={15} onclick={() => play(-1)} disabled={!duration} />
      <button type="button" class="play-button" aria-label={playing ? 'Pause' : 'Play timeline'}
        title={playing ? 'Pause' : 'Play timeline'} onclick={() => play(1)} disabled={!duration}>
        {#if playing}<Pause size={15} fill="currentColor" />{:else}<Play size={15} fill="currentColor" />{/if}
      </button>
      <IconButton icon={SkipForward} label="Play next transformation" size={15} onclick={playNext} disabled={!canAdvance} />
      <span class="timecode">{format(time)} <span>/ {format(duration)}</span></span>
    </div>
    <IconButton icon={collapsed ? ChevronUp : ChevronDown} label={collapsed ? 'Expand timeline' : 'Collapse timeline'}
      onclick={toggleCollapsed} />
  </div>
  {#if !collapsed}
    <div class="timeline-body" bind:this={timelineBody}>
      <div class="track-labels">
        <div class="track-label-heading">Expressions</div>
        {#each tracks as track (track.id)}
          <div class="track-label" class:current={track.id === activeTrack} title={track.name}>
            <FunctionSquare size={14} /><span>{track.name}</span>
          </div>
        {/each}
      </div>
      <div class="tracks">
        <div class="ruler-controls">
          <div class="track-ruler" aria-hidden="true">
            {#each ticks as tick, index}
              <span style:left={`${index / 6 * 100}%`}>{Number(tick.toFixed(1))}s</span>
            {/each}
          </div>
          <input class="scrubber" type="range" aria-label="Scrub timeline" min="0" max={duration || 1} step="any"
            value={time} disabled={!duration} oninput={(event) => seek(Number(event.currentTarget.value))} />
        </div>
        {#each tracks as track (track.id)}
          <div class="track-clips" class:current={track.id === activeTrack} role="group" aria-label={`${track.name} transformations`}>
            {#each track.steps as step (step.id)}
              {@const invalid = step.clips.find(clip => clip.change.verdict.status === 'invalid')}
              {@const warning = step.clips.find(clip => clip.change.verdict.status === 'unverified')}
              {@const change = (invalid ?? warning ?? step.clips[0]).change}
              <button type="button" class="clip clip-{change.verdict.status}" class:current={isCurrent(step)}
                style:left={percent(step.start)} style:width={percent(step.end - step.start)}
                title={`${change.label} · ${change.verdict.reason}`}
                onclick={() => playClip(step)}>{change.label}</button>
            {/each}
          </div>
        {:else}
          <p class="timeline-empty">Add a solution step to the timeline to replay it.</p>
        {/each}
        {#if duration}<div class="playhead" style:left={percent(time)} aria-hidden="true"></div>{/if}
      </div>
    </div>
  {/if}
</section>
