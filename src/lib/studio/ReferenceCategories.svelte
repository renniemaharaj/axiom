<script lang="ts">
  import { tick } from 'svelte';
  import { ChevronRight } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import Button from '../components/ui/Button.svelte';
  import type { ClosePopover } from '../components/ui/callbacks';
  import Dropdown from '../components/ui/Dropdown.svelte';
  import { moveToolbarFocus } from '../components/ui/behavior/toolbar-keys';

  let { categories, category = $bindable('All') }: { categories: readonly string[]; category: string } =
    $props();
  let row = $state<HTMLDivElement>();
  let rowWidth = $state(0);
  let contentWidth = $state(0);

  let clipped = $state<string[]>([]);

  function measure() {
    if (!row) return;
    const bounds = row.getBoundingClientRect();
    clipped = [...row.querySelectorAll('button')].flatMap((button) => {
      const box = button.getBoundingClientRect();
      return box.left < bounds.left - 0.5 || box.right > bounds.right + 0.5
        ? [button.textContent.trim()]
        : [];
    });
  }

  $effect(() => {
    void [rowWidth, contentWidth, row];
    void tick().then(measure);
  });

  function choose(value: string) {
    category = value;
    const button = [...(row?.querySelectorAll('button') ?? [])].find(
      (entry) => entry.textContent.trim() === value,
    );
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
  }
</script>

<div class="reference-categories">
  <div class="reference-category-scroll" bind:this={row} bind:clientWidth={rowWidth} onscroll={measure}>
    <div
      class="reference-category-row"
      bind:offsetWidth={contentWidth}
      role="toolbar"
      tabindex="-1"
      aria-label="Reference categories"
      onkeydown={(event) => moveToolbarFocus(event, event.currentTarget)}
    >
      {#each categories as value (value)}
        <Button
          aria-pressed={category === value}
          data-clipped={clipped.includes(value) || undefined}
          onclick={() => choose(value)}>{value}</Button
        >
      {/each}
    </div>
  </div>
  {#if contentWidth > rowWidth}
    <Dropdown label="More reference categories">
      {#snippet trigger(id, open, toggle)}
        <IconButton
          icon={ChevronRight}
          label="More reference categories"
          controls={id}
          expanded={open}
          onclick={toggle}
        />
      {/snippet}
      {#snippet children(close: ClosePopover)}
        {#each categories as value (value)}
          <Button
            aria-pressed={category === value}
            onclick={() => {
              choose(value);
              close(true);
            }}>{value}</Button
          >
        {/each}
      {/snippet}
    </Dropdown>
  {/if}
</div>
