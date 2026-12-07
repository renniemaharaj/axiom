<script lang="ts">
  import Button from '../components/ui/Button.svelte';
  import Dialog from '../components/ui/Dialog.svelte';
  import { getStudio } from './studio.svelte';

  const { references } = getStudio();
  const target = $derived(references.target);
  let open = $state(true);

  $effect(() => {
    if (!open) references.target = undefined;
  });
</script>

{#if target}
  <Dialog bind:open title={'Open ' + target.definition.title} class="reference-target">
    {#snippet children(close)}
      <p>Choose an object on this canvas.</p>
      {#each target.ids as id (id)}
        <Button tone="secondary" onclick={() => references.chooseTarget(target.definition.id, id)}>
          {references.find(id)?.item.name ?? id}
        </Button>
      {/each}
      <Button onclick={close}>Cancel</Button>
    {/snippet}
  </Dialog>
{/if}
