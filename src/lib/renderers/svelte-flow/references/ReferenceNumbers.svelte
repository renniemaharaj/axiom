<script lang="ts">
  import type { InputChange } from '../../../components/ui/callbacks';
  import Input from '../../../components/ui/Input.svelte';
  import {
    numericOption,
    type NumberField,
    type ReferenceOptions,
  } from '../../../workspace/references/model';

  const {
    fields,
    options,
    onOptions,
  }: {
    fields: NumberField[];
    options: ReferenceOptions;
    onOptions: (patch: ReferenceOptions) => void;
  } = $props();

  function change(input: HTMLInputElement, field: NumberField) {
    const value = input.valueAsNumber;
    if (!Number.isFinite(value)) {
      input.value = String(numericOption(options, field));
      return;
    }

    const adjusted = numericOption({ [field.key]: field.step ? value : Math.round(value) }, field);
    input.value = String(adjusted);
    onOptions({ [field.key]: adjusted });
  }
</script>

<div class="reference-numbers">
  {#each fields as field (field.key)}
    <label>
      {field.label}
      <Input
        type="number"
        value={numericOption(options, field)}
        min={field.min}
        max={field.max}
        step={field.step ?? 1}
        onchange={(event: InputChange) => change(event.currentTarget, field)}
      />
    </label>
  {/each}
</div>
