<script lang="ts">
  import type { Snippet } from 'svelte';
  import { getStudio } from './studio.svelte';
  import ReferenceTarget from './ReferenceTarget.svelte';
  import WorkspacePresentation from './WorkspacePresentation.svelte';

  const {
    header,
    footer,
    workspace,
    inspector,
    timeline,
  }: {
    header?: Snippet;
    footer?: Snippet;
    workspace?: Snippet;
    inspector?: Snippet;
    timeline?: Snippet;
  } = $props();
  const studio = getStudio();
  const settings = studio.embed?.settings;
  const { layout } = studio;
  const transparent = settings?.presentation.background === 'transparent';
</script>

<div class="studio" class:dark={layout.dark} class:embedded={!!settings} class:transparent>
  {@render header?.()}
  <div
    class="studio-main"
    class:sidebar-hidden={!layout.leftOpen}
    style:--workspace-size={layout.paneSize('workspace')}
    style:--inspector-size={layout.paneSize('inspector')}
    style:--timeline-size={layout.paneSize('timeline')}
    style:--timeline-limit={layout.paneSize('timeline') ? 'none' : undefined}
  >
    {#if layout.leftOpen}
      {#if workspace}
        {@render workspace()}
      {:else}
        {#await import('./WorkspacePane.svelte') then { default: WorkspacePane }}
          <WorkspacePane />
        {/await}
      {/if}
    {/if}

    <div class="work-area" class:inspector-hidden={!layout.rightOpen}>
      <WorkspacePresentation />
      {#if layout.rightOpen}
        {#if inspector}
          {@render inspector()}
        {:else}
          {#await import('./InspectorPane.svelte') then { default: InspectorPane }}
            <InspectorPane />
          {/await}
        {/if}
      {/if}
      {#if !studio.canvases.documentReference && (!settings || settings.interface.timeline)}
        {#if timeline}
          {@render timeline()}
        {:else}
          {#await import('./TimelinePane.svelte') then { default: TimelinePane }}
            <TimelinePane />
          {/await}
        {/if}
      {/if}
    </div>
  </div>
  {@render footer?.()}
</div>

{#if studio.references.target}<ReferenceTarget />{/if}
