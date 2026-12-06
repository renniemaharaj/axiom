<script lang="ts">
  import { getStudio } from './studio.svelte';
  import StudioHeader from './StudioHeader.svelte';
  import WorkspacePane from './WorkspacePane.svelte';
  import CanvasPane from './CanvasPane.svelte';
  import InspectorPane from './InspectorPane.svelte';
  import TimelinePane from './TimelinePane.svelte';
  const studio = getStudio();
  const dark = $derived(studio.layout.dark);
  const leftOpen = $derived(studio.layout.leftOpen);
  const rightOpen = $derived(studio.layout.rightOpen);
  const paneSize = studio.layout.paneSize;
</script>

<div class="studio" class:dark>
  <StudioHeader />
  <div
    class="studio-main"
    class:sidebar-hidden={!leftOpen}
    style:--workspace-size={paneSize('workspace')}
    style:--inspector-size={paneSize('inspector')}
    style:--timeline-size={paneSize('timeline')}
    style:--timeline-limit={paneSize('timeline') ? 'none' : undefined}
  >
    {#if leftOpen}
      <WorkspacePane />
    {/if}

    <div class="work-area" class:inspector-hidden={!rightOpen}>
      <CanvasPane />
      {#if rightOpen}<InspectorPane />{/if}
      <TimelinePane />
    </div>
  </div>
</div>
