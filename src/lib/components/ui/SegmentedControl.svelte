<script lang="ts" generics="Value extends string | number">
  import Button from './Button.svelte';
  import { moveToolbarFocus } from './behavior/toolbar-keys';

  const {
    label,
    options,
    value,
    onSelect,
  }: {
    label: string;
    options: readonly { value: Value; label: string }[];
    value?: Value | undefined;
    onSelect: (value: Value) => void;
  } = $props();
</script>

<div
  class="ui-segmented"
  role="toolbar"
  aria-label={label}
  tabindex="-1"
  onkeydown={(event) => moveToolbarFocus(event, event.currentTarget)}
>
  {#each options as option (option.value)}
    <Button aria-pressed={option.value === value} onclick={() => onSelect(option.value)}>
      {option.label}
    </Button>
  {/each}
</div>
