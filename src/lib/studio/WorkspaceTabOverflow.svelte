<script lang="ts">
  import { ChevronDown } from 'lucide-svelte';
  import type { ClosePopover } from '../components/ui/callbacks';
  import Button from '../components/ui/Button.svelte';
  import IconButton from '../components/IconButton.svelte';
  import Dropdown from '../components/ui/Dropdown.svelte';

  const {
    overflow,
    tabs,
    active,
    select,
  }: {
    overflow: boolean;
    tabs: { id: string; name: string }[];
    active: string;
    select: (id: string) => void;
  } = $props();
</script>

{#if overflow}
  <Dropdown label="More workspace tabs">
    {#snippet trigger(id, open, toggle)}
      <IconButton
        icon={ChevronDown}
        label="More workspace tabs"
        controls={id}
        expanded={open}
        onclick={toggle}
      />
    {/snippet}
    {#snippet children(dismiss: ClosePopover)}
      {#each tabs as tab (tab.id)}
        <Button
          aria-pressed={active === tab.id}
          onclick={() => {
            dismiss();
            select(tab.id);
          }}>{tab.name}</Button
        >
      {/each}
    {/snippet}
  </Dropdown>
{/if}
