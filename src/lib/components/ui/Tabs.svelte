<script lang="ts" generics="Id extends string">
  import type { Snippet } from 'svelte';
  import { moveToolbarFocus } from './behavior/toolbar-keys';

  let {
    label,
    options,
    selected = $bindable(),
    children,
  }: {
    label: string;
    options: readonly { id: Id; label: string }[];
    selected: Id;
    children: Snippet<[Id]>;
  } = $props();

  const id = $props.id();
</script>

<div
  class="ui-tabs"
  role="tablist"
  tabindex="-1"
  aria-label={label}
  onkeydown={(event) => {
    moveToolbarFocus(event, event.currentTarget);
    if (!(document.activeElement instanceof HTMLButtonElement)) return;
    if (event.defaultPrevented && event.currentTarget.contains(document.activeElement)) {
      document.activeElement.click();
    }
  }}
>
  {#each options as option (option.id)}
    <button
      type="button"
      id={id + '-' + option.id}
      role="tab"
      aria-controls={id + '-panel-' + option.id}
      aria-selected={selected === option.id}
      tabindex={selected === option.id ? 0 : -1}
      onclick={() => (selected = option.id)}>{option.label}</button
    >
  {/each}
</div>

{#each options as option (option.id)}
  <div
    id={id + '-panel-' + option.id}
    role="tabpanel"
    aria-labelledby={id + '-' + option.id}
    hidden={selected !== option.id}
    tabindex={selected === option.id ? 0 : -1}
  >
    {#if selected === option.id}{@render children(option.id)}{/if}
  </div>
{/each}
