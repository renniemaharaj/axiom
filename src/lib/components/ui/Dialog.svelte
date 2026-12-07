<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    open = $bindable(false),
    title,
    class: className,
    children,
  }: { open?: boolean; title: string; class?: string; children: Snippet<[() => void]> } = $props();
  const titleId = $props.id();
  let dialog = $state<HTMLDialogElement>();

  function close() {
    open = false;
  }

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  });
</script>

<dialog
  class={['ui-dialog', className]}
  bind:this={dialog}
  aria-labelledby={titleId}
  onclose={() => {
    if (!dialog?.open) close();
  }}
>
  <h2 id={titleId}>{title}</h2>
  {@render children(close)}
</dialog>
