<script lang="ts">
  import type { InputChange } from '../ui/callbacks';
  import Checkbox from '../ui/Checkbox.svelte';
  const {
    label,
    name,
    checked,
    disabled = false,
    switchControl = false,
    onChange,
  }: {
    label: string;
    name?: string;
    checked: boolean;
    disabled?: boolean;
    switchControl?: boolean;
    onChange: (checked: boolean) => void;
  } = $props();
</script>

<label class="inspector-choice" class:switch-control={switchControl}>
  <Checkbox
    role={switchControl ? 'switch' : undefined}
    aria-label={name}
    {checked}
    {disabled}
    onchange={(event: InputChange) => onChange(event.currentTarget.checked)}
  />
  <span>{label}</span>
</label>

<style>
  .inspector-choice {
    display: flex;
    align-items: center;
    gap: var(--space-7);
    min-height: var(--row-compact);
    padding-block: var(--space-2);
    border-radius: var(--radius-xs);
    color: var(--muted);
    font-size: var(--text-detail);
    font-weight: var(--weight-normal);
    cursor: pointer;
  }

  .inspector-choice:hover {
    background: var(--surface);
  }

  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .inspector-choice :global(input) {
    flex: none;
    width: var(--icon-sm);
    height: var(--icon-sm);
    accent-color: var(--accent-filled);
    cursor: inherit;
  }

  .switch-control {
    justify-content: space-between;
  }

  .switch-control :global(input) {
    appearance: none;
    display: grid;
    align-items: center;
    order: 1;
    width: 27px;
    height: 15px;
    padding-inline: var(--space-2);
    border-radius: var(--radius-pill);
    background: var(--muted);
  }

  .switch-control :global(input::after) {
    content: '';
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: var(--panel);
  }

  .switch-control :global(input:checked) {
    justify-items: end;
    background: var(--accent-filled);
  }

  .switch-control :global(input:checked::after) {
    background: var(--on-accent-filled);
  }
</style>
