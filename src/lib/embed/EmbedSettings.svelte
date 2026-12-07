<script lang="ts">
  import Tabs from '../components/ui/Tabs.svelte';
  import Checkbox from '../components/ui/Checkbox.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import EmbedPlaybackSettings from './EmbedPlaybackSettings.svelte';
  import EmbedSizeSettings from './EmbedSizeSettings.svelte';
  import type { EmbedDefinition } from './definition';

  const { definition }: { definition: EmbedDefinition } = $props();
  const settings = $derived(definition.settings);
  const tabs = [
    { id: 'interaction', label: 'Interaction' },
    { id: 'interface', label: 'Interface' },
    { id: 'presentation', label: 'Presentation' },
    { id: 'playback', label: 'Playback' },
  ] as const;
  let selected = $state<(typeof tabs)[number]['id']>('interaction');
  const controls = [
    ['toolbar', 'Workspace toolbar'],
    ['left', 'Workspace panel'],
    ['right', 'Inspector'],
    ['timeline', 'Timeline'],
    ['transport', 'Playback controls'],
    ['help', 'Contextual help'],
    ['open', 'Open in Axiom'],
  ] as const;
</script>

<Tabs label="Embed settings" options={tabs} bind:selected>
  {#snippet children(tab)}
    <div class="embed-settings">
      {#if tab === 'interaction'}
        <InspectorRow label="Workspace interaction">
          {#snippet children(id)}
            <SelectFrame>
              <select {id} bind:value={settings.interaction.mode}>
                <option value="interactive">Interactive</option>
                <option value="read-only">Read-only</option>
              </select>
            </SelectFrame>
          {/snippet}
        </InspectorRow>
        <Checkbox
          class="embed-check"
          bind:checked={settings.interaction.edit}
          disabled={settings.interaction.mode === 'read-only'}
        >
          Allow expression and geometry editing
        </Checkbox>
        <Checkbox
          class="embed-check"
          bind:checked={settings.interaction.move}
          disabled={settings.interaction.mode === 'read-only'}
        >
          Allow tile movement and resizing
        </Checkbox>
        <Checkbox class="embed-check" bind:checked={settings.interaction.navigate}>
          Allow canvas panning and zooming
        </Checkbox>
      {:else if tab === 'interface'}
        {#each controls as [key, label] (key)}
          <Checkbox class="embed-check" bind:checked={settings.interface[key]}>{label}</Checkbox>
        {/each}
      {:else if tab === 'presentation'}
        <EmbedSizeSettings settings={settings.presentation} />
      {:else}
        <EmbedPlaybackSettings workspace={definition.workspace} settings={settings.playback} />
      {/if}
    </div>
  {/snippet}
</Tabs>
