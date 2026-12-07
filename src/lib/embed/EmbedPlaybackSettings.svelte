<script lang="ts">
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import type { InputChange } from '../components/ui/callbacks';
  import Input from '../components/ui/Input.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import Checkbox from '../components/ui/Checkbox.svelte';
  import { solutionBranches } from '../workspace/derivations';
  import type { Project } from '../workspace/project';
  import type { EmbedSettings } from './definition';

  const { workspace, settings }: { workspace: Project; settings: EmbedSettings['playback'] } = $props();
  const branches = $derived(
    workspace.items.flatMap((item) => {
      if (item.kind !== 'expression' || !item.derivation) return [];
      return solutionBranches(item.derivation).map((branch) => ({
        name: item.name + ' / ' + branch.name,
        tile: item.id,
        id: branch.id,
      }));
    }),
  );
</script>

<InspectorRow label="Autoplay">
  {#snippet children(id)}
    <SelectFrame>
      <select {id} bind:value={settings.autoplay}>
        <option value="off">Off</option>
        <option value="initialization">On initialization</option>
        <option value="visible">When visible</option>
      </select>
    </SelectFrame>
  {/snippet}
</InspectorRow>
<Checkbox class="embed-check" bind:checked={settings.loop}>Loop playback</Checkbox>
<InspectorRow label="Playback speed">
  {#snippet children(id)}
    <Input
      {id}
      type="number"
      min={0.1}
      max={5}
      step={0.1}
      value={settings.speed}
      onchange={(event: InputChange) => {
        const value = event.currentTarget.valueAsNumber;
        if (Number.isFinite(value)) settings.speed = Math.max(0.1, Math.min(5, value));
        event.currentTarget.value = String(settings.speed);
      }}
    />
  {/snippet}
</InspectorRow>
<InspectorRow label="Initial position (seconds)">
  {#snippet children(id)}
    <Input
      {id}
      type="number"
      min={0}
      max={86400}
      step={0.1}
      placeholder="Authored position"
      value={settings.initialTime}
      onchange={(event: InputChange) => {
        const value = event.currentTarget.valueAsNumber;
        settings.initialTime = Number.isFinite(value) ? Math.max(0, Math.min(86400, value)) : undefined;
        event.currentTarget.value = settings.initialTime?.toString() ?? '';
      }}
    />
  {/snippet}
</InspectorRow>
{#if branches.length}
  <InspectorRow label="Playback branch">
    {#snippet children(id)}
      <SelectFrame>
        <select
          {id}
          value={branches.findIndex(
            (branch) => branch.tile === settings.branch?.tile && branch.id === settings.branch?.id,
          )}
          onchange={(event) => {
            const branch = branches[Number(event.currentTarget.value)];
            settings.branch = branch ? { tile: branch.tile, id: branch.id } : undefined;
          }}
        >
          <option value={-1}>Authored branches</option>
          {#each branches as branch, index (index)}
            <option value={index}>{branch.name}</option>
          {/each}
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
{/if}
