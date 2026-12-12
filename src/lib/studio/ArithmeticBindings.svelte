<script lang="ts">
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import { X } from 'lucide-svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import IconButton from '../components/IconButton.svelte';
  import ExpressionNotation from '../renderers/svelte-flow/ExpressionNotation.svelte';
  import { format } from '../engine/mathematics/expression';
  import { vacantInput } from '../workspace/signals';
  import { branchOutput, mainBranch } from '../workspace/derivations';
  import { arithmeticConnectionLabel, type SpatialItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  const { selected }: { selected: SpatialItem } = $props();
  const studio = getStudio();
  const selectedVisual = $derived(studio.presentation.selectedVisual);
  const expressionItems = $derived(studio.selection.expressionItems);
  const setBinding = studio.objects.setBinding;
  const removeObjects = studio.objects.removeObjects;
  const connect = studio.objects.connect;
</script>

<InspectorSection title="Expression signals">
  {#each selectedVisual?.arithmetic?.connections ?? [] as connection (connection.id)}
    <div class="arithmetic-binding" data-state={connection.state}>
      <div class="binding-connection">
        <strong>{connection.source}</strong>
        <IconButton
          icon={X}
          size={13}
          label={'Disconnect ' + arithmeticConnectionLabel(connection) + ' from ' + connection.source}
          onclick={() => {
            if (connection.legacy && selected?.kind === 'spatial') setBinding(selected, '');
            else removeObjects([], [connection.id]);
          }}
        />
      </div>
      {#if connection.expression && (connection.type === 'component' || format(connection.expression) !== connection.source)}
        <div class="arithmetic-source">
          <ExpressionNotation expression={connection.expression} role="detail" fit />
        </div>
      {/if}
      <p class="input-hint">
        {arithmeticConnectionLabel(connection)}{connection.detail ? ' · ' + connection.detail : ''}
      </p>
    </div>
  {/each}
  <InspectorRow stacked label="Add resolved value">
    {#snippet children(id)}
      <SelectFrame>
        <select
          {id}
          onchange={(event) => {
            const source = event.currentTarget.value;
            if (!source || selected?.kind !== 'spatial') return;
            connect({
              source,
              target: selected.id,
              sourceHandle: branchOutput(mainBranch),
              targetHandle: vacantInput(selected),
            });
            event.currentTarget.value = '';
          }}
        >
          <option value="">Choose an expression</option>
          {#each expressionItems as item (item.id)}
            <option
              value={item.id}
              disabled={selectedVisual?.arithmetic?.connections.some(
                (connection) => connection.sourceId === item.id && connection.type === 'value',
              )}>{item.name}</option
            >
          {/each}
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
</InspectorSection>
