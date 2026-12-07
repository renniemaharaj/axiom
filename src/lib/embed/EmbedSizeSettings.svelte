<script lang="ts">
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import type { InputChange } from '../components/ui/callbacks';
  import Input from '../components/ui/Input.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import Checkbox from '../components/ui/Checkbox.svelte';
  import type { EmbedSettings } from './definition';

  const dimensions = ['width', 'height'] as const;
  const { settings }: { settings: EmbedSettings['presentation'] } = $props();
</script>

<InspectorRow label="Theme">
  {#snippet children(id)}
    <SelectFrame>
      <select {id} bind:value={settings.theme}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<InspectorRow label="Canvas background">
  {#snippet children(id)}
    <SelectFrame>
      <select {id} bind:value={settings.background}>
        <option value="standard">Standard</option>
        <option value="transparent">Transparent</option>
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<InspectorRow label="Initial viewport">
  {#snippet children(id)}
    <SelectFrame>
      <select {id} bind:value={settings.viewport}>
        <option value="fit">Fit automatically</option>
        <option value="authored">Preserve authored viewport</option>
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<InspectorRow label="Viewport padding (%)">
  {#snippet children(id)}
    <Input
      {id}
      type="number"
      min={0}
      max={45}
      value={Math.round(settings.padding * 100)}
      onchange={(event: InputChange) =>
        (settings.padding = Math.max(0, Math.min(45, event.currentTarget.valueAsNumber || 0)) / 100)}
    />
  {/snippet}
</InspectorRow>
<Checkbox class="embed-check" bind:checked={settings.responsive}>Responsive iframe</Checkbox>
{#each dimensions as dimension (dimension)}
  <InspectorRow label={dimension === 'width' ? 'Width (px)' : 'Height (px)'}>
    {#snippet children(id)}
      <Input
        {id}
        type="number"
        min={120}
        max={4096}
        value={settings[dimension]}
        onchange={(event: InputChange) => {
          const value = event.currentTarget.valueAsNumber;
          if (Number.isFinite(value))
            settings[dimension] = Math.max(120, Math.min(4096, Math.round(value)));
          event.currentTarget.value = String(settings[dimension]);
        }}
      />
    {/snippet}
  </InspectorRow>
{/each}
