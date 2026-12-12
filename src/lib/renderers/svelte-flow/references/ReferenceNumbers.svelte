<script lang="ts">
  import { SlidersHorizontal } from 'lucide-svelte';
  import IconButton from '../../../components/IconButton.svelte';
  import Popover from '../../../components/ui/Popover.svelte';
  import SegmentedControl from '../../../components/ui/SegmentedControl.svelte';
  import NumberStepper from '../../../components/ui/NumberStepper.svelte';
  import {
    numericOption,
    type NumberField,
    type ReferenceOptions,
  } from '../../../workspace/references/model';

  const {
    fields,
    presets,
    options,
    onOptions,
  }: {
    fields: NumberField[];
    presets?: readonly number[] | undefined;
    options: ReferenceOptions;
    onOptions: (patch: ReferenceOptions) => void;
  } = $props();

  const active = $derived(
    presets?.find((size) =>
      fields.every((field, index) => numericOption(options, field) === (index % 2 ? size : 1)),
    ),
  );

  function setSize(size: number) {
    onOptions(Object.fromEntries(fields.map((field, index) => [field.key, index % 2 ? size : 1])));
  }
</script>

{#if presets}
  <div class="chart-controls">
    <span>Table size</span>
    <SegmentedControl
      label="Table size"
      options={presets.map((size) => ({ value: size, label: size + ' × ' + size }))}
      value={active}
      onSelect={setSize}
    />
    <Popover label="Custom multiplication ranges" class="dropdown chart-settings">
      {#snippet trigger(id, open, toggle)}
        <IconButton
          icon={SlidersHorizontal}
          label="Custom multiplication ranges"
          controls={id}
          expanded={open}
          onclick={toggle}
        />
      {/snippet}
      {#snippet children()}{@render ranges()}{/snippet}
    </Popover>
  </div>
{:else}
  {@render ranges()}
{/if}

{#snippet ranges()}
  <div class="reference-numbers">
    {#each fields as field (field.key)}
      <NumberStepper
        label={field.label}
        value={numericOption(options, field)}
        min={field.min}
        max={field.max}
        step={field.step ?? 1}
        onChange={(value: number) => onOptions({ [field.key]: value })}
      />
    {/each}
  </div>
{/snippet}
