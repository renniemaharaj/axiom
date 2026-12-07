<script lang="ts">
  import { tick } from 'svelte';
  import { BookOpen, Layers3, PanelLeftOpen, PanelRightOpen, Plus, X } from 'lucide-svelte';
  import CanvasOverflow from './CanvasOverflow.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { referenceById } from '../workspace/references/registry';
  import { getStudio } from './studio.svelte';
  import { mainCanvas } from './canvases.svelte';

  const studio = getStudio();
  const { canvases, layout } = studio;
  const settings = studio.embed?.settings.interface;
  let list = $state<HTMLDivElement>();
  let barWidth = $state(0);
  let listWidth = $state(0);
  const tabs = $derived([
    { id: mainCanvas, name: 'Canvas 1' },
    ...canvases.entries.map(({ reference }) => ({
      id: reference,
      name: referenceById(reference)?.title ?? reference,
    })),
  ]);

  async function focusTab(id: string) {
    await tick();
    const tab = [...(list?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])].find(
      (button) => button.dataset.canvas === id,
    );
    tab?.focus();
    tab?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  function select(id: string) {
    if (canvases.active !== id) {
      canvases.switchTo(id);
      studio.document.persist();
    }
    void focusTab(id);
  }

  function close(id: string) {
    canvases.close(id);
    void focusTab(canvases.active);
  }

  function onKey(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'tab') return;
    const key = event.target.dataset.canvas;
    const current = tabs.findIndex(({ id }) => id === key);
    const tab = tabs[current];
    if (!tab) return;
    if (event.key === 'Delete' && tab.id) {
      event.preventDefault();
      close(tab.id);
      return;
    }
    let next: number;
    switch (event.key) {
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = tabs.length - 1;
        break;
      case 'ArrowLeft':
        next = (current + tabs.length - 1) % tabs.length;
        break;
      case 'ArrowRight':
        next = (current + 1) % tabs.length;
        break;
      default:
        return;
    }
    const destination = tabs[next];
    if (destination) {
      event.preventDefault();
      select(destination.id);
    }
  }

  $effect(() => {
    const id = canvases.active;
    void tick().then(() => {
      list
        ?.querySelector(`[data-canvas="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });
  });
</script>

<div class="canvas-heading canvas-tab-bar">
  {#if !layout.leftOpen && (!settings || (settings.left && settings.toolbar))}
    <IconButton
      icon={PanelLeftOpen}
      label="Expand workspace panel"
      onclick={() => (layout.leftOpen = true)}
    />
  {/if}
  <div class="canvas-tab-scroll" bind:clientWidth={barWidth}>
    <div
      class="canvas-tabs"
      role="tablist"
      tabindex="-1"
      aria-label="Canvases"
      bind:this={list}
      bind:offsetWidth={listWidth}
      onkeydown={onKey}
    >
      {#each tabs as tab (tab.id)}
        <div class="canvas-tab" class:active={canvases.active === tab.id} role="presentation">
          <button
            type="button"
            role="tab"
            id={'canvas-tab-' + (tab.id || 'main')}
            aria-controls="studio-canvas"
            aria-selected={canvases.active === tab.id}
            title={tab.name}
            data-canvas={tab.id}
            tabindex={canvases.active === tab.id ? 0 : -1}
            onclick={() => select(tab.id)}
          >
            {#if tab.id}<BookOpen size={16} />{:else}<Layers3 size={17} /><span class="canvas-label"
                >Canvas</span
              >{/if}
            <span class:canvas-main-label={!tab.id}>{tab.name}</span>
          </button>
          {#if tab.id}<IconButton
              icon={X}
              size={13}
              label={'Close ' + tab.name + ' tab'}
              onclick={() => close(tab.id)}
            />{/if}
        </div>
      {/each}
    </div>
  </div>
  <CanvasOverflow overflow={listWidth > barWidth} {tabs} active={canvases.active} {select} />
  {#if studio.canEdit && (!settings || (settings.left && settings.toolbar))}
    <IconButton icon={Plus} label="Browse references" onclick={() => layout.focusReferenceSearch()} />
  {/if}
  {#if !layout.rightOpen && (!settings || (settings.right && settings.toolbar))}
    <div class="expand-inspector">
      <IconButton
        icon={PanelRightOpen}
        label="Expand inspector"
        onclick={() => (layout.rightOpen = true)}
      />
    </div>
  {/if}
</div>
