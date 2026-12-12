<script lang="ts">
  import { Minus, Plus } from 'lucide-svelte';
  import IconButton from '../IconButton.svelte';
  import Input from './Input.svelte';
  import type { InputChange } from './callbacks';

  const {
    label,
    value,
    min,
    max,
    step = 1,
    disabled = false,
    onChange,
    increaseLabel,
    decreaseLabel,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    disabled?: boolean;
    onChange: (value: number) => void;
    increaseLabel?: string;
    decreaseLabel?: string;
  } = $props();
  const id = $props.id();
  const digits = $derived(
    Math.max(String(min).length, String(max).length) +
      (Number.isInteger(step) ? 0 : String(step).length - 1),
  );

  function bounded(n: number) {
    const aligned = min + Math.round((n - min) / step) * step;
    return Math.max(min, Math.min(max, Number(aligned.toPrecision(12))));
  }
  function commit(input: HTMLInputElement) {
    const n = input.valueAsNumber;
    const next = Number.isFinite(n) ? bounded(n) : value;
    input.value = String(next);
    if (next !== value) onChange(next);
  }
</script>

<div class="number-field">
  <label for={id}>{label}</label>
  <div class="stepper" style:--field-digits={digits + 'ch'}>
    <IconButton
      icon={Minus}
      size={14}
      label={decreaseLabel ?? 'Decrease ' + label}
      disabled={disabled || value <= min}
      onclick={() => onChange(bounded(value - step))}
    />
    <Input
      {id}
      type="number"
      {min}
      {max}
      {step}
      {disabled}
      {value}
      onchange={({ currentTarget }: InputChange) => commit(currentTarget)}
    />
    <IconButton
      icon={Plus}
      size={14}
      label={increaseLabel ?? 'Increase ' + label}
      disabled={disabled || value >= max}
      onclick={() => onChange(bounded(value + step))}
    />
  </div>
</div>

<style>
  .number-field {
    display: grid;
    justify-items: start;
    align-content: start;
    gap: var(--space-3);
    font: var(--type-control);
  }
  .stepper {
    display: inline-flex;
    align-items: center;
    padding: var(--space-2);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--bg);
  }
  .stepper :global(.ui-input) {
    width: calc(var(--field-digits) + var(--space-12));
    min-width: 3ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
    padding-inline: var(--space-3);
    height: var(--control-compact);
    border: 0;
    border-radius: var(--radius-xs);
    appearance: textfield;
  }
  .stepper :global(.ui-input::-webkit-inner-spin-button),
  .stepper :global(.ui-input::-webkit-outer-spin-button) {
    appearance: none;
    margin: 0;
  }
  .stepper :global(.icon-button) {
    width: var(--control-compact);
    height: var(--control-compact);
  }
</style>
