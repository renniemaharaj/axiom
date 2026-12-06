<script lang="ts">
  import {
    ChevronDown,
    ChevronUp,
    Play,
    Pause,
    SkipBack,
    SkipForward,
    Rewind,
    Square,
    Clapperboard,
    Settings2,
    GitBranch,
    Layers3,
    X,
    CircleHelp,
    StepBack,
    StepForward,
    RotateCcw,
  } from 'lucide-svelte';
  import IconButton from './IconButton.svelte';
  import { describeAnimationChange } from '../engine/animation/animation';
  import { branchColor } from '../workspace/derivations';
  import type {
    MathSelection,
    PlaybackMode,
    PlaybackScope,
    PlaybackStep,
    TimelineTrack,
  } from '../workspace/timeline';

  let {
    tracks,
    duration,
    extent,
    time,
    playing,
    playingSteps,
    canAdvance,
    collapsed,
    mode = $bindable(),
    speed = $bindable(),
    explanations = $bindable(),
    scope = $bindable(),
    restartOnSettingsChange = $bindable(),
    selection,
    focused,
    participants,
    toggleCollapsed,
    seek,
    play,
    playClip,
    playNext,
    onPlaybackSettingsChange,
    onParticipants,
    onBranch,
    previous,
    stop,
    restart,
  }: {
    tracks: TimelineTrack[];
    duration: number;
    extent: number;
    time: number;
    playing: boolean;
    playingSteps: PlaybackStep[];
    canAdvance: boolean;
    collapsed: boolean;
    mode: PlaybackMode;
    scope: PlaybackScope;
    restartOnSettingsChange: boolean;
    speed: number;
    explanations: boolean;
    selection?: MathSelection | undefined;
    focused?: string | undefined;
    participants: Record<string, string[]>;
    toggleCollapsed: () => void;
    seek: (time: number) => void;
    play: (direction: 1 | -1) => void;
    playClip: (step: PlaybackStep) => void;
    playNext: () => void;
    previous: () => void;
    stop: () => void;
    restart: () => void;
    onPlaybackSettingsChange: (scheduleChanged?: boolean) => void;
    onParticipants: (id: string, branches: string[]) => void;
    onBranch: (id: string, branch: string) => void;
  } = $props();

  let settingsOpen = $state(false);
  let settingsTrigger = $state<HTMLButtonElement>();
  let settingsPanel = $state<HTMLElement>();
  let settingsPlacement = $state<{
    top?: number | undefined;
    bottom?: number | undefined;
    right: number;
    height: number;
  }>({ right: 10, height: 0 });
  const rates = [0.5, 1, 1.5, 2, 4];

  function positionSettings() {
    const bounds = settingsTrigger?.getBoundingClientRect();
    if (!bounds) return;
    const below = innerHeight - bounds.bottom - 12;
    const height = Math.min(340, innerHeight - 24);
    const fitsBelow = below >= 166;
    settingsPlacement = {
      top: fitsBelow ? bounds.bottom + 7 : undefined,
      bottom: fitsBelow ? undefined : innerHeight - bounds.top + 7,
      right: Math.max(9, innerWidth - bounds.right),
      height: fitsBelow ? below : Math.min(height, bounds.top - 17),
    };
  }

  function closeSettings(restoreFocus = false) {
    settingsOpen = false;
    if (restoreFocus) settingsTrigger?.focus();
  }

  function outsideSettings(event: PointerEvent) {
    if (!settingsOpen || !(event.target instanceof Node)) return;
    if (!settingsPanel?.contains(event.target) && !settingsTrigger?.contains(event.target))
      closeSettings();
  }

  function setScope(next: PlaybackScope) {
    if (scope === next) return;
    scope = next;
    onPlaybackSettingsChange(true);
  }

  $effect(() => {
    if (settingsOpen) positionSettings();
  });

  const folded = $state<Record<string, boolean>>({});
  let viewportWidth = $state(0);
  let labelWidth = $state(148);
  const pixels = 104;
  const width = $derived(Math.ceil(Math.max(6 * pixels, extent * pixels, viewportWidth - labelWidth)));
  const ticks = $derived(Array.from({ length: Math.floor(width / pixels) + 1 }, (_, index) => index));
  const format = (value: number) => `${value.toFixed(2)}s`;
  const active = (step: PlaybackStep) => playingSteps.some((entry) => entry.id === step.id);
  const selected = (step: PlaybackStep) =>
    step.objectId === selection?.tile && step.state?.id === selection?.step;

  function toggleBranch(track: TimelineTrack, id: string, checked: boolean) {
    const chosen = participants[track.id] ?? track.lanes.map((lane) => lane.branch.id);
    onParticipants(track.id, checked ? [...chosen, id] : chosen.filter((branch) => branch !== id));
  }

  function grouped(steps: PlaybackStep[]) {
    const groups: { id: string; label?: string | undefined; steps: PlaybackStep[] }[] = [];
    for (const step of steps) {
      const group = step.state?.group;
      const last = groups.at(-1);
      if (group && last?.id === group.id) last.steps.push(step);
      else groups.push({ id: group?.id ?? step.id, label: group?.label, steps: [step] });
    }
    return groups;
  }
</script>

<svelte:window
  onresize={positionSettings}
  onpointerdown={outsideSettings}
  onkeydown={(event: KeyboardEvent) => {
    if (settingsOpen && event.key === 'Escape') {
      event.preventDefault();
      closeSettings(true);
    }
  }}
/>

{#snippet clip(step: PlaybackStep)}
  {#if step.clips[0]}
    {@const change = step.clips[0].change}
    {@const description = describeAnimationChange(change)}
    <button
      type="button"
      class="clip clip-{change.verdict.status}"
      class:current={selected(step)}
      class:playing={active(step)}
      aria-label={change.label}
      aria-current={selected(step) ? 'step' : undefined}
      style:left={step.start * pixels + 'px'}
      style:width={Math.max(8, (step.end - step.start) * pixels - 2) + 'px'}
      title={description.clip + ' · ' + description.text}
      onclick={() => playClip(step)}
    >
      <span>{description.clip}</span>
    </button>
  {/if}
{/snippet}

<section class="timeline" aria-label="Animation timeline">
  <div class="timeline-header">
    <div class="timeline-heading">
      <Clapperboard size={16} />
      <h2>Timeline</h2>
    </div>
    <div class="transport">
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
      <button
        type="button"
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
      </button>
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
    </div>
    <button
      type="button"
      class="playback-settings-trigger"
      bind:this={settingsTrigger}
      aria-label="Playback settings"
      aria-expanded={settingsOpen}
      aria-controls="playback-settings"
      onclick={() => (settingsOpen = !settingsOpen)}
      ><Settings2 size={15} /><span>Playback settings</span><ChevronDown
        size={14}
        class={settingsOpen ? 'rotated' : ''}
      /></button
    >
    {#if settingsOpen}
      <section
        id="playback-settings"
        class="playback-settings"
        aria-label="Playback settings"
        bind:this={settingsPanel}
        style:top={settingsPlacement.top !== undefined ? settingsPlacement.top + 'px' : undefined}
        style:bottom={settingsPlacement.bottom !== undefined
          ? settingsPlacement.bottom + 'px'
          : undefined}
        style:right={settingsPlacement.right + 'px'}
        style:max-height={settingsPlacement.height + 'px'}
      >
        <header>
          <Settings2 size={16} />
          <h3>Playback settings</h3>
          <IconButton
            icon={RotateCcw}
            label="Restart playback"
            size={14}
            onclick={restart}
            disabled={!duration}
          />
          <IconButton
            icon={X}
            label="Close playback settings"
            size={15}
            onclick={() => closeSettings(true)}
          />
        </header>
        <div class="playback-field">
          <span>Scope</span>
          <div class="playback-segment" role="group" aria-label="Playback scope">
            <button type="button" aria-pressed={scope === 'branch'} onclick={() => setScope('branch')}>
              <GitBranch size={13} />Active branch
            </button>
            <button
              type="button"
              aria-pressed={scope === 'workspace'}
              onclick={() => setScope('workspace')}
            >
              <Layers3 size={13} />Whole workspace
            </button>
          </div>
        </div>
        {#if scope === 'workspace'}
          <label class="playback-field"
            >Mode
            <select
              aria-label="Playback mode"
              value={mode}
              onchange={(event) => {
                const requested = event.currentTarget.value;
                if (requested === 'active' || requested === 'sequential' || requested === 'parallel')
                  mode = requested;
                onPlaybackSettingsChange(true);
              }}
            >
              <option value="active">Active branches</option>
              <option value="sequential">Sequential branches</option>
              <option value="parallel">Parallel comparison</option>
            </select>
          </label>
        {/if}
        <div class="playback-field">
          <span>Speed</span>
          <div class="playback-segment playback-rates" role="group" aria-label="Playback speed">
            {#each rates as rate (rate)}
              <button
                type="button"
                aria-pressed={speed === rate}
                onclick={() => {
                  if (speed === rate) return;
                  speed = rate;
                  onPlaybackSettingsChange();
                }}>{rate}×</button
              >
            {/each}
          </div>
        </div>
        <label class="playback-check">
          <input
            type="checkbox"
            checked={explanations}
            onchange={(event) => {
              explanations = event.currentTarget.checked;
              onPlaybackSettingsChange();
            }}
          />
          Show explanations
          <span title="Show the rule and highlight the parts of the expression that change."
            ><CircleHelp size={13} /></span
          >
        </label>
        <label class="playback-check"
          ><input type="checkbox" bind:checked={restartOnSettingsChange} /> Restart playback when settings
          change</label
        >
      </section>
    {/if}
    <IconButton
      icon={collapsed ? ChevronUp : ChevronDown}
      label={collapsed ? 'Expand timeline' : 'Collapse timeline'}
      onclick={toggleCollapsed}
    />
  </div>
  {#if !collapsed}
    <div class="timeline-body tree-timeline" bind:clientWidth={viewportWidth}>
      <div class="timeline-grid" style:--track-width={width + 'px'}>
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
        {#each tracks as track (track.id)}
          <div
            class="timeline-stack"
            data-expression={track.id}
            role="group"
            aria-label={track.name + ' timeline stack'}
          >
            <div class="timeline-row">
              <button
                type="button"
                class="timeline-label stack-label"
                class:current={focused === track.id}
                aria-label={'Toggle ' + track.name + ' timeline stack'}
                aria-expanded={!folded[track.id]}
                onclick={() => (folded[track.id] = !folded[track.id])}
              >
                <ChevronDown size={13} class={folded[track.id] ? 'folded' : ''} />{track.name}
              </button>
              {#if !folded[track.id] && track.steps.length}
                <div class="track-clips" role="group" aria-label={track.name + ' transformations'}>
                  {#each track.steps as step (step.id)}{@render clip(step)}{/each}
                </div>
              {/if}
            </div>
            {#if !folded[track.id]}
              {#each track.lanes as lane, index (lane.branch.id)}
                {@const branch = lane.branch}
                {@const key = track.id + '/' + branch.id}
                {@const parent = track.lanes.findIndex((entry) => entry.branch.id === branch.parent)}
                {@const fork = track.lanes
                  .flatMap((lane) => lane.steps)
                  .find((step) => step.state?.id === branch.fork)}
                <div class="timeline-row branch-row" style:--branch-color={branchColor(branch.color)}>
                  <div
                    class="timeline-label branch-label"
                    class:current={selection?.tile === track.id && selection.branch === branch.id}
                    class:playing={playing &&
                      playingSteps.some(
                        (step) => step.objectId === track.id && step.branch === branch.id,
                      )}
                  >
                    <button
                      type="button"
                      aria-label={'Toggle ' + branch.name + ' lane'}
                      aria-expanded={!folded[key]}
                      onclick={() => (folded[key] = !folded[key])}
                      ><ChevronDown size={13} class={folded[key] ? 'folded' : ''} /></button
                    >
                    {#if scope === 'workspace' && mode !== 'active'}
                      <input
                        type="checkbox"
                        aria-label={'Play ' + branch.name}
                        checked={participants[track.id]?.includes(branch.id) ?? true}
                        onchange={(event) => toggleBranch(track, branch.id, event.currentTarget.checked)}
                      />
                    {/if}
                    <button
                      type="button"
                      class="branch-name"
                      onclick={() => onBranch(track.id, branch.id)}>{branch.name}</button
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
                      {#each grouped(lane.steps) as group (group.id)}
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
                          {#each group.steps as step (step.id)}{@render clip(step)}{/each}
                        {/if}
                      {/each}
                    {/if}
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        {/each}
        {#if duration}<div
            class="playhead tree-playhead"
            style:left={time * pixels + 'px'}
            aria-hidden="true"
          ></div>{/if}
      </div>
    </div>
  {/if}
</section>
