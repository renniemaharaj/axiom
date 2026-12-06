<script lang="ts">
  import type { InputChange } from '../components/ui/callbacks';
  import Input from '../components/ui/Input.svelte';
  import Button from '../components/ui/Button.svelte';
  import InspectorChoice from '../components/inspector/InspectorChoice.svelte';
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import { type SpatialItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  import SignalLinks from './SignalLinks.svelte';
  const { selected }: { selected: SpatialItem } = $props();
  const studio = getStudio();
  const selectedVisual = $derived(studio.presentation.selectedVisual);
  const expressionItems = $derived(studio.selection.expressionItems);
  const halveRectangle = studio.spatial.halveRectangle;
  const updateParameter = studio.spatial.updateParameter;
  const followWrittenDenominator = studio.spatial.followWrittenDenominator;
  const setBinding = studio.objects.setBinding;
  const parameterFields = studio.spatial.parameterFields;
</script>

<div class="inspector-section">
  <h3>Spatial properties</h3>
  <label class="field-title" for="binding">Bound expression</label>
  {#if ['fraction-bar', 'fraction-circle'].includes(selected.spec.kind)}
    <InspectorChoice
      label="Follow written denominator"
      checked={selected.spec.followWrittenDenominator !== false}
      onChange={(checked: boolean) => {
        if (selected?.kind === 'spatial') followWrittenDenominator(selected, checked);
      }}
    />
  {/if}
  <SelectFrame>
    <select
      id="binding"
      value={selected.spec.expressionId ?? ''}
      onchange={(event) => {
        if (selected?.kind === 'spatial') setBinding(selected, event.currentTarget.value);
      }}
    >
      <option value="">Unbound</option>
      {#each expressionItems as item (item.id)}<option value={item.id}>{item.name}</option>{/each}
    </select>
  </SelectFrame>
  <div class="fields-grid">
    {#each parameterFields(selected) as field (field.key)}
      <label
        >{field.name}
        <Input
          type="number"
          step={field.key === 'parts' ? '1' : 'any'}
          min={field.key === 'parts' ? 1 : undefined}
          placeholder={field.fallback === undefined ? 'Auto' : undefined}
          value={selected.spec.parameters[field.key] ?? field.fallback ?? ''}
          onchange={(event: InputChange) => {
            if (selected?.kind !== 'spatial') return;
            const input = event.currentTarget;
            const automatic = field.fallback === undefined && !input.value && !input.validity.badInput;
            updateParameter(selected, field.key, automatic ? undefined : input.valueAsNumber);
          }}
        />
      </label>
    {/each}
  </div>
  {#if selected.spec.kind === 'rectangle' && selected.spec.expressionId}
    <Button
      tone="secondary"
      class="edit-button"
      onclick={() => {
        if (selected?.kind === 'spatial') halveRectangle(selected);
      }}>Halve both dimensions</Button
    >
  {/if}
  <SignalLinks ports={selectedVisual?.inputs} />
  {#if selectedVisual?.error}<p class="input-hint">{selectedVisual.error}</p>{/if}
</div>
