<script lang="ts">
  import PanelHeading from '../components/ui/PanelHeading.svelte';
  import GeometryFormulaPanel from './GeometryFormulaPanel.svelte';
  import { PanelLeftClose } from 'lucide-svelte';
  import PaneResizer from '../components/PaneResizer.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { getStudio } from './studio.svelte';
  import MathematicalProgression from './MathematicalProgression.svelte';
  import ReferenceLibrary from './ReferenceLibrary.svelte';
  import WorkspaceObjects from './WorkspaceObjects.svelte';
  const studio = getStudio();
  const panePreview = $derived(studio.layout.panePreview);
  const workspacePane = $derived(studio.layout.workspacePane);
  const finishPaneResize = studio.layout.finishPaneResize;
  const formulaPanel = $derived(studio.formulas.formulaPanel);
</script>

<aside class="library" aria-label="Workspace objects and tools" bind:this={studio.layout.workspacePane}>
  {#if formulaPanel || !studio.canEdit}
    <PanelHeading title="Workspace">
      {#if studio.embed?.settings.interface.toolbar ?? true}
        <IconButton
          icon={PanelLeftClose}
          label="Collapse workspace panel"
          onclick={() => (studio.layout.leftOpen = false)}
        />
      {/if}
    </PanelHeading>
  {/if}
  {#if formulaPanel}
    <GeometryFormulaPanel />
  {:else if studio.canEdit}
    <MathematicalProgression />
    <ReferenceLibrary />
  {/if}
  {#if !studio.canvases.documentReference}<WorkspaceObjects />{/if}
</aside>
<PaneResizer
  pane="workspace"
  target={() => workspacePane}
  onPreview={(size: number) => (panePreview.workspace = size)}
  onFinish={(size?: number) => finishPaneResize('workspace', size)}
/>
