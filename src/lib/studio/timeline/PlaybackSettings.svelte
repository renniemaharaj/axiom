<script lang="ts">
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import SegmentedControl from '../../components/ui/SegmentedControl.svelte';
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
  const rates = [0.5, 1, 1.5, 2, 4].map((value) => ({ value, label: value + '×' }));
  const scopes = [
    { value: 'branch', label: 'Active branch' },
    { value: 'workspace', label: 'Whole workspace' },
  ] as const;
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
      <SegmentedControl
        label="Playback scope"
        presentation="compact"
        options={scopes}
        value={scope}
        onSelect={setScope}
      >
        {#snippet graphic(value)}
          {@const Icon = value === 'branch' ? GitBranch : Layers3}
          <Icon size={13} aria-hidden="true" />
        {/snippet}
      </SegmentedControl>
    </div>
    {#if scope === 'workspace'}
      <label class="playback-field"
        >Mode
        <SelectFrame>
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
        </SelectFrame>
      </label>
    {/if}
    <div class="playback-field">
      <span>Speed</span>
      <SegmentedControl
        label="Playback speed"
        presentation="compact"
        options={rates}
        value={playback.speed}
        onSelect={(rate: number) => {
          if (playback.speed === rate) return;
          playback.speed = rate;
          onPlaybackSettingsChange();
        }}
      />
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
