<script lang="ts">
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
  <input
    type="checkbox"
    role={switchControl ? 'switch' : undefined}
    aria-label={name}
    {checked}
    {disabled}
    onchange={(event) => onChange(event.currentTarget.checked)}
  />
  <span>{label}</span>
</label>

<style>
  .inspector-choice {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: var(--pane-row-height);
    padding-block: 2px;
    border-radius: 4px;
    color: var(--muted);
    font-size: var(--pane-text-size);
    font-weight: 400;
    cursor: pointer;
  }

  .inspector-choice:hover {
    background: var(--surface);
  }

  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  input {
    flex: none;
    width: 13px;
    height: 13px;
    accent-color: var(--accent-filled);
    cursor: inherit;
  }

  .switch-control {
    justify-content: space-between;
  }

  .switch-control input {
    appearance: none;
    display: grid;
    align-items: center;
    order: 1;
    width: 27px;
    height: 15px;
    padding-inline: 2px;
    border-radius: 999px;
    background: var(--muted);
  }

  .switch-control input::after {
    content: '';
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: var(--panel);
  }

  .switch-control input:checked {
    justify-items: end;
    background: var(--accent-filled);
  }

  .switch-control input:checked::after {
    background: white;
  }
</style>
