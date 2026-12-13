<script lang="ts">
  import { untrack } from 'svelte';
  import { Layers3, PanelLeftOpen, PanelRightOpen } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import CanvasPane from './CanvasPane.svelte';
  import DocumentPane from './DocumentPane.svelte';
  import WorkspaceTabs from './WorkspaceTabs.svelte';
  import { getStudio } from './studio.svelte';

  const studio = getStudio();
  const { canvases, layout, references } = studio;
  const settings = studio.embed?.settings;
  const showTabs = $derived(!settings || (studio.canEdit && canvases.entries.length > 0));
  const item = $derived(canvases.documentReference);
  const count = $derived(studio.document.project.items.length);

  const documentId = $derived(item?.id);
  $effect(() => {
    const id = documentId;
    const element = layout.presentationElement;
    if (id && element) element.scrollTop = untrack(() => references.explore(id).scrollTop ?? 0);
  });
</script>

<div class="workspace-presentation">
  {#if showTabs}
    <WorkspaceTabs />
  {:else if settings?.interface.toolbar}
    <div class="canvas-heading">
      {#if !layout.leftOpen && settings.interface.left}
        <IconButton
          icon={PanelLeftOpen}
          label="Expand workspace panel"
          onclick={() => (layout.leftOpen = true)}
        />
      {/if}
      <Layers3 size={16} strokeWidth={1.75} />
      <span>Canvas</span>
      <span class="canvas-count">{count} {count === 1 ? 'object' : 'objects'}</span>
      {#if !layout.rightOpen && settings.interface.right}
        <div class="expand-inspector">
          <IconButton
            icon={PanelRightOpen}
            label="Expand inspector"
            onclick={() => (layout.rightOpen = true)}
          />
        </div>
      {/if}
    </div>
  {/if}
  {#key canvases.active}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (The document panel scrolls with the keyboard.) -->
    <div
      class="presentation-panel"
      class:document-scroll={!!item}
      id={showTabs ? 'workspace-presentation' : undefined}
      role={showTabs ? 'tabpanel' : undefined}
      tabindex={item ? 0 : -1}
      aria-labelledby={showTabs ? 'canvas-tab-' + (canvases.active || 'main') : undefined}
      bind:this={layout.presentationElement}
    >
      {#if item}
        {#key item.id}<DocumentPane {item} />{/key}
      {:else}
        <CanvasPane />
      {/if}
    </div>
  {/key}
</div>
