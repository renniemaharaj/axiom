<script lang="ts">
  import type { ClosePopover } from './callbacks';
  import type { Snippet } from 'svelte';
  import Popover from './Popover.svelte';
  import { moveToolbarFocus } from './behavior/toolbar-keys';

  const {
    label,
    trigger,
    children: actions,
  }: {
    label: string;
    trigger: Snippet<[string, boolean, (event: MouseEvent) => void]>;
    children: Snippet<[(restoreFocus?: boolean) => void]>;
  } = $props();
</script>

<div class="menu-anchor">
  <Popover {label} {trigger} class="dropdown">
    {#snippet children(close: ClosePopover)}
      <div
        role="toolbar"
        tabindex="-1"
        aria-label={label}
        onkeydown={(event) => moveToolbarFocus(event, event.currentTarget, 'vertical')}
      >
        {@render actions(close)}
      </div>
    {/snippet}
  </Popover>
</div>
