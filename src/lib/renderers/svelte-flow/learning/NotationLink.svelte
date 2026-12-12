<script lang="ts">
  import Button from '../../../components/ui/Button.svelte';
  import Popover from '../../../components/ui/Popover.svelte';
  import type { NotationEntry } from '../../../workspace/learning/notation';
  import NotationDetails from './NotationDetails.svelte';
  import './learning.css';

  const {
    entry,
    onNavigate,
    showName = false,
  }: {
    entry: NotationEntry;
    onNavigate?: ((id: string) => void) | undefined;
    showName?: boolean;
  } = $props();
</script>

<span class="learning-notation-link">
  <Popover label={entry.name + ' notation'} class="learning-popover">
    {#snippet trigger(id, open, toggle)}
      <Button
        class="learning-notation-trigger"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={entry.name}
        onclick={toggle}
      >
        <span class="learning-symbol">{entry.symbol}</span>
        {#if showName}<span>{entry.name}</span>{/if}
      </Button>
    {/snippet}
    {#snippet children(close: (restoreFocus?: boolean) => void)}
      <NotationDetails
        {entry}
        onNavigate={onNavigate
          ? (id: string) => {
              close();
              onNavigate?.(id);
            }
          : undefined}
      />
    {/snippet}
  </Popover>
</span>
