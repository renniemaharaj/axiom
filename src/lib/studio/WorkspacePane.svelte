<script lang="ts">
  import PanelHeading from '../components/ui/PanelHeading.svelte';
  import GeometryFormula from '../renderers/svelte-flow/GeometryFormula.svelte';
  import { type GeometryFormulaAction } from '../workspace/geometry-formula';
  import { PanelLeftClose } from 'lucide-svelte';
  import PaneResizer from '../components/PaneResizer.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { getStudio } from './studio.svelte';
  import CreationTools from './CreationTools.svelte';
  import WorkspaceObjects from './WorkspaceObjects.svelte';
  const studio = getStudio();
  const panePreview = $derived(studio.layout.panePreview);
  const workspacePane = $derived(studio.layout.workspacePane);
  const finishPaneResize = studio.layout.finishPaneResize;
  const formulaPanel = $derived(studio.formulas.formulaPanel);
  const closeGeometryFormula = studio.formulas.closeGeometryFormula;
  const applyGeometryFormula = studio.formulas.applyGeometryFormula;
  const openGeometryCalculation = studio.formulas.openGeometryCalculation;
</script>

<aside class="library" aria-label="Workspace objects and tools" bind:this={studio.layout.workspacePane}>
  <PanelHeading title="Workspace">
    <IconButton
      icon={PanelLeftClose}
      label="Collapse workspace panel"
      onclick={() => (studio.layout.leftOpen = false)}
    />
  </PanelHeading>
  {#if formulaPanel}
    {@const panel = formulaPanel}
    {@const { id, output: key, side } = panel.target}
    {@const unit = panel.output.measurement?.unit}
    <div class="library-section library-formula" bind:this={studio.formulas.formulaSidebar}>
      {#key id + ':' + key + ':' + side}
        <GeometryFormula
          geometry={panel.geometry}
          output={panel.output}
          {side}
          onAction={(action: GeometryFormulaAction) => applyGeometryFormula(id, key, side, action)}
          onCalculation={(text?: string) =>
            openGeometryCalculation(id, key, text !== undefined && unit ? { text, unit } : undefined)}
          onClose={closeGeometryFormula}
        />
      {/key}
    </div>
  {:else}
    <CreationTools />
  {/if}
  <WorkspaceObjects />
</aside>
<PaneResizer
  pane="workspace"
  target={() => workspacePane}
  onPreview={(size: number) => (panePreview.workspace = size)}
  onFinish={(size?: number) => finishPaneResize('workspace', size)}
/>
