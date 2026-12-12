<script lang="ts">
  import { BookOpen, Layers3, X } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';

  const {
    id,
    name,
    active,
    select,
    close,
  }: {
    id: string;
    name: string;
    active: boolean;
    select: (id: string) => void;
    close: (id: string) => void;
  } = $props();
</script>

<div class="canvas-tab" class:active role="presentation">
  <button
    type="button"
    role="tab"
    id={'canvas-tab-' + (id || 'main')}
    aria-controls="studio-canvas"
    aria-selected={active}
    title={name}
    data-canvas={id}
    tabindex={active ? 0 : -1}
    onclick={() => select(id)}
  >
    {#if id}
      <BookOpen size={16} />
    {:else}
      <Layers3 size={17} />
      <span class="canvas-label">Canvas</span>
    {/if}
    <span class:canvas-main-label={!id}>{name}</span>
  </button>
  {#if id}
    <IconButton icon={X} size={13} label={'Close ' + name + ' tab'} onclick={() => close(id)} />
  {/if}
</div>
