<script lang="ts">
  import type { ClosePopover, InputChange } from '../../components/ui/callbacks';
  import { ChevronDown, Settings2, GitBranch, Layers3, X, CircleHelp, RotateCcw } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import Button from '../../components/ui/Button.svelte';
  import Checkbox from '../../components/ui/Checkbox.svelte';
  import Popover from '../../components/ui/Popover.svelte';
  import Tooltip from '../../components/ui/Tooltip.svelte';
  import type { PlaybackScope } from '../../workspace/timeline';
  import { getStudio } from '../studio.svelte';
  const { playback } = getStudio();
  const { onPlaybackSettingsChange } = playback;
  const duration = $derived(playback.duration);
  const scope = $derived(playback.scope);
  const rates = [0.5, 1, 1.5, 2, 4];
  function setScope(next: PlaybackScope) {
    if (playback.scope === next) return;
    playback.scope = next;
    onPlaybackSettingsChange(true);
  }
</script>

<Popover id="playback-settings" label="Playback settings" class="playback-settings" floating>
  {#snippet trigger(id, open, toggle)}
    <Button
      class="playback-settings-trigger"
      aria-label="Playback settings"
      aria-expanded={open}
      aria-controls={id}
      onclick={toggle}
    >
      <Settings2 size={15} /><span>Playback settings</span>
      <ChevronDown size={14} class={open ? 'rotated' : ''} />
    </Button>
  {/snippet}
  {#snippet children(close: ClosePopover)}
    <header>
      <Settings2 size={16} />
      <h3>Playback settings</h3>
      <IconButton
        icon={RotateCcw}
        label="Restart playback"
        size={14}
        onclick={() => playback.startPlayback(0, 1)}
        disabled={!duration}
      />
      <IconButton icon={X} label="Close playback settings" size={15} onclick={() => close(true)} />
    </header>
    <div class="playback-field">
      <span>Scope</span>
      <div class="playback-segment" role="group" aria-label="Playback scope">
        <button type="button" aria-pressed={scope === 'branch'} onclick={() => setScope('branch')}>
          <GitBranch size={13} />Active branch
        </button>
        <button type="button" aria-pressed={scope === 'workspace'} onclick={() => setScope('workspace')}>
          <Layers3 size={13} />Whole workspace
        </button>
      </div>
    </div>
    {#if scope === 'workspace'}
      <label class="playback-field"
        >Mode
        <select
          aria-label="Playback mode"
          value={playback.mode}
          onchange={(event) => {
            const requested = event.currentTarget.value;
            if (requested === 'active' || requested === 'sequential' || requested === 'parallel')
              playback.mode = requested;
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
            aria-pressed={playback.speed === rate}
            onclick={() => {
              if (playback.speed === rate) return;
              playback.speed = rate;
              onPlaybackSettingsChange();
            }}>{rate}×</button
          >
        {/each}
      </div>
    </div>
    <div class="playback-check">
      <Checkbox
        class="playback-check"
        checked={playback.explanations}
        onchange={(event: InputChange) => {
          playback.explanations = event.currentTarget.checked;
          onPlaybackSettingsChange();
        }}
      >
        Show explanations
      </Checkbox>
      <Tooltip text="Show the rule and highlight the parts of the expression that change.">
        <CircleHelp size={13} />
      </Tooltip>
    </div>
    <Checkbox class="playback-check" bind:checked={playback.restartOnSettingsChange}>
      Restart playback when settings change
    </Checkbox>
  {/snippet}
</Popover>
