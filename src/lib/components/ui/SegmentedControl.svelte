<script lang="ts" generics="Value extends string | number">
  import type { Snippet } from 'svelte';
  import Button from './Button.svelte';
  import { moveToolbarFocus } from './behavior/toolbar-keys';

  const {
    label,
    options,
    value,
    onSelect,
    presentation = 'standard',
    graphic,
  }: {
    label: string;
    options: readonly { value: Value; label: string }[];
    value?: Value | undefined;
    onSelect: (value: Value) => void;
    presentation?: 'standard' | 'compact' | 'icons';
    graphic?: Snippet<[Value]>;
  } = $props();
</script>

<div
  class="ui-segmented"
  data-presentation={presentation}
  role="toolbar"
  aria-label={label}
  tabindex="-1"
  onkeydown={(event) => moveToolbarFocus(event, event.currentTarget)}
>
  {#each options as option (option.value)}
    <Button
      aria-label={option.label}
      title={presentation === 'icons' ? option.label : undefined}
      aria-pressed={option.value === value}
      onclick={() => onSelect(option.value)}
    >
      {@render graphic?.(option.value)}
      {#if presentation !== 'icons'}{option.label}{/if}
    </Button>
  {/each}
</div>
