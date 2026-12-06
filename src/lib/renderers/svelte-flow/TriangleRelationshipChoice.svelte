<script lang="ts">
  import { Eraser, ExternalLink } from 'lucide-svelte';
  import IconButton from '../../components/IconButton.svelte';
  import ActionGroup from '../../components/ui/ActionGroup.svelte';
  import InspectorRow from '../../components/inspector/InspectorRow.svelte';
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import {
    relationshipNames,
    triangleRelationships,
    type TriangleSettings,
  } from '../../engine/geometry/triangle-model';

  const {
    settings,
    playing,
    onOpen,
    onClear,
    onChange,
  }: {
    settings: TriangleSettings;
    playing: boolean;
    onOpen: () => void;
    onClear: () => void;
    onChange: (settings: Partial<TriangleSettings>, label: string) => void;
  } = $props();

  const relationships = triangleRelationships.filter((key) => key !== 'classification');

  function explore(written: string) {
    const value = relationships.find((key) => key === written);
    onChange(
      { explore: value || undefined },
      'Explore ' + (value ? relationshipNames[value] : 'triangle'),
    );
  }
</script>

<InspectorRow label="Explore relationship" stacked>
  {#snippet children(id)}
    <div class="relationship-controls">
      <SelectFrame>
        <select
          {id}
          value={settings.explore ?? ''}
          disabled={playing}
          onchange={(event) => explore(event.currentTarget.value)}
        >
          <option value="">None</option>
          {#each relationships as key (key)}
            <option value={key}>{relationshipNames[key]}</option>
          {/each}
        </select>
      </SelectFrame>
      <ActionGroup label="Triangle actions">
        <IconButton
          icon={ExternalLink}
          label="Open relationship in expression tile"
          disabled={playing || !settings.explore || settings.explore === 'classification'}
          onclick={onOpen}
        />
        <IconButton
          icon={Eraser}
          label="Clear explicit measurements"
          disabled={playing}
          onclick={onClear}
        />
      </ActionGroup>
    </div>
  {/snippet}
</InspectorRow>

<style>
  .relationship-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-6);
  }

  .relationship-controls :global(.ui-action-group) {
    gap: var(--space-3);
  }
</style>
