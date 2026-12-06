<script lang="ts">
  import type { InputChange } from '../components/ui/callbacks';
  import Input from '../components/ui/Input.svelte';
  import Button from '../components/ui/Button.svelte';
  import { Sigma } from 'lucide-svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import { type ExpressionItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  const { selected }: { selected: ExpressionItem } = $props();
  const studio = getStudio();
  const project = $derived(studio.document.project);
  const stepDuration = $derived(studio.playback.stepDuration);
  const selectedStep = $derived(studio.selection.selectedStep);
  const offered = $derived(studio.editing.offered);
  const operation = $derived(studio.editing.operation);
  const updateTransition = studio.playback.updateTransition;
  const transform = studio.editing.transform;
  const experiment = studio.editing.experiment;
</script>

<InspectorSection title="Transform">
  <InspectorRow label="Operation" stacked>
    {#snippet children(id)}
      <SelectFrame>
        <select
          {id}
          value={operation}
          onchange={(event) => (studio.editing.operationChoice = event.currentTarget.value)}
        >
          {#each offered as action (action.id)}
            <option value={action.id}>{action.name}</option>
          {/each}
          <option value="Propose rewrite">Propose rewrite</option>
        </select>
      </SelectFrame>
    {/snippet}
  </InspectorRow>
  {#if operation === 'Propose rewrite' || offered.find((action) => action.id === operation)?.parameter}
    <InspectorRow label={operation === 'Propose rewrite' ? 'Proposed expression' : 'Argument'} stacked>
      {#snippet children(id)}
        <Input
          {id}
          class="inspector-control"
          bind:value={studio.editing.argument}
          placeholder={offered.find((action) => action.id === operation)?.parameter ??
            'Enter a replacement'}
        />
      {/snippet}
    </InspectorRow>
  {/if}
  <Button
    tone="primary"
    class="apply-transform"
    onclick={() => (String(operation) === 'Propose rewrite' ? experiment() : transform())}
  >
    <Sigma size={16} /> Apply transformation
  </Button>
  <InspectorSection title="Animation settings" expanded={false} nested>
    {#if selectedStep?.parent}
      <InspectorRow label="Selected clip (s)">
        {#snippet children(id)}
          <Input
            {id}
            class="inspector-control"
            type="number"
            min="0.1"
            max="20"
            step="0.05"
            value={project.transitions?.[selected.id]?.[selectedStep.id]?.duration ?? stepDuration}
            onchange={(event: InputChange) => updateTransition(event.currentTarget.valueAsNumber)}
          />
        {/snippet}
      </InspectorRow>
    {/if}
    <InspectorRow label="New clip (s)">
      {#snippet children(id)}
        <Input
          {id}
          class="inspector-control"
          type="number"
          min="0.1"
          max="20"
          step="0.05"
          value={stepDuration}
          onchange={(event: InputChange) =>
            (studio.playback.stepDuration = Math.min(
              20,
              Math.max(0.1, event.currentTarget.valueAsNumber || 1.25),
            ))}
        />
      {/snippet}
    </InspectorRow>
    <InspectorRow label="Easing">
      {#snippet children(id)}
        <SelectFrame>
          <select {id} bind:value={studio.playback.easing}>
            <option value="ease-in-out">Ease in/out</option>
            <option value="linear">Linear</option>
            <option value="ease-in">Ease in</option>
            <option value="ease-out">Ease out</option>
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
  </InspectorSection>
</InspectorSection>
