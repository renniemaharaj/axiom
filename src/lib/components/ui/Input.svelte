<script lang="ts" generics="Value extends string | number">
  import type { HTMLInputAttributes } from 'svelte/elements';

  let {
    value = $bindable(),
    type = 'text',
    class: className = '',
    ...attributes
  }: Omit<HTMLInputAttributes, 'value'> & { value?: Value | undefined } = $props();
</script>

<input {type} class={['ui-input', className]} bind:value {...attributes} />
