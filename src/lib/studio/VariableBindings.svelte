<script lang="ts">
  import type { InputChange, InputKey } from '../components/ui/callbacks';
  import Input from '../components/ui/Input.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import { evaluationLabel } from '../engine/mathematics/evaluation';
  import { getStudio } from './studio.svelte';
  import SignalLinks from './SignalLinks.svelte';
  const studio = getStudio();
  const selected = $derived(studio.selection.selected);
  const selectedVisual = $derived(studio.presentation.selectedVisual);
  const assignVariable = studio.objects.assignVariable;
</script>

{#if selected?.kind === 'expression' && (selectedVisual?.signal?.variables.length || selectedVisual?.inputs?.length)}
  <InspectorSection title="Variable bindings">
    {#each selectedVisual?.signal?.variables ?? [] as binding (binding.name)}
      {@const fallback = selected.manualBindings?.[binding.name] ?? ''}
      <div class="variable-binding" data-state={binding.state}>
        <div class="binding-heading">
          <strong>{binding.name}</strong>
          <span>{binding.value ? evaluationLabel(binding.value) : '—'}</span>
          <span class="binding-state">{binding.state}</span>
        </div>
        {#if binding.sources.length}
          <p class="input-hint">{binding.sources.join(', ')}</p>
        {/if}
        {#if binding.detail}
          <p class="input-hint">{binding.detail}</p>
        {/if}
        <InspectorRow label="Fallback">
          {#snippet children(id)}
            <Input
              {id}
              class="inspector-control"
              aria-label={'Manual value for ' + binding.name}
              value={fallback}
              placeholder="Unassigned"
              onchange={(event: InputChange) =>
                selected && assignVariable(selected.id, binding.name, event.currentTarget)}
              onkeydown={(event: InputKey) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
            />
          {/snippet}
        </InspectorRow>
      </div>
    {/each}
    <SignalLinks ports={selectedVisual?.inputs} />
  </InspectorSection>
{/if}
