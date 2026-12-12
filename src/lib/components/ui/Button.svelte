<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Tone = 'plain' | 'primary' | 'secondary' | 'text' | 'field';

  let {
    tone = 'plain',
    class: className = '',
    type = 'button',
    element = $bindable(),
    children,
    ...attributes
  }: HTMLButtonAttributes & {
    tone?: Tone;
    element?: HTMLButtonElement | undefined;
    children?: Snippet;
  } = $props();

  const tones = {
    plain: '',
    primary: 'primary-button',
    secondary: 'secondary-button',
    text: 'text-button',
    field: 'field-button',
  };
</script>

<button bind:this={element} {type} class={['ui-button', tones[tone], className]} {...attributes}>
  {@render children?.()}
</button>
