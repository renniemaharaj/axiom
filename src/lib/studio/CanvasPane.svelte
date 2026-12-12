<script lang="ts">
  import type { WorkspaceViewport } from '../workspace/project';
  import Button from '../components/ui/Button.svelte';
  import EmptyState from '../components/ui/EmptyState.svelte';
  import { Layers3, PanelLeftOpen, PanelRightOpen, Plus, Sigma } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import WorkspaceCanvas from '../renderers/svelte-flow/WorkspaceCanvas.svelte';
  import CanvasTabs from './CanvasTabs.svelte';
  import { getStudio } from './studio.svelte';

  const studio = getStudio();
  const settings = studio.embed?.settings;
  const showTabs = $derived(!settings || (studio.canEdit && studio.canvases.entries.length > 0));
  const project = $derived(studio.document.project);
  const selection = $derived(studio.selection.selection);
  const symbol = $derived(studio.selection.symbol);
  const explanations = $derived(studio.playback.explanations);
  const dark = $derived(studio.layout.dark);
  const leftOpen = $derived(studio.layout.leftOpen);
  const dimensionTarget = $derived(studio.geometry.dimensionTarget);
  const rightOpen = $derived(studio.layout.rightOpen);
  const playbackFocus = $derived(studio.playback.playbackFocus);
  const fitRequest = $derived(studio.layout.fitRequest);
  const centerRequest = $derived(studio.layout.centerRequest);
  const presenting = $derived(studio.playback.presenting);
  const visuals = $derived(studio.presentation.visuals);
  const dimensionPanel = $derived(studio.geometry.dimensionPanel);
  const browseMathStep = studio.selection.browseMathStep;
  const runMathAction = studio.derivations.runMathAction;
  const inspectSubstitution = studio.derivations.inspectSubstitution;
  const applySubstitution = studio.derivations.applySubstitution;
  const activateMathBranch = studio.selection.activateMathBranch;
  const renameBranch = studio.selection.renameBranch;
  const pinState = studio.selection.pinState;
  const resizeMath = studio.objects.resizeMath;
  const resizeGeometry = studio.objects.resizeGeometry;
  const toggleStructure = studio.objects.toggleStructure;
  const setFocus = studio.selection.setFocus;
  const focusSymbol = studio.selection.focusSymbol;
  const addExpression = studio.editing.addExpression;
  const applyGeometry = studio.geometry.applyGeometry;
  const selectGeometryDimension = studio.geometry.selectGeometryDimension;
  const openGeometryFormula = studio.formulas.openGeometryFormula;
  const inspectGeometry = studio.geometry.inspectGeometry;
  const moveNodes = studio.objects.moveNodes;
  const removeObjects = studio.objects.removeObjects;
  const connect = studio.objects.connect;
  const editExpression = studio.editing.editExpression;
</script>

<div class="canvas-column">
  {#if showTabs}
    <CanvasTabs />
  {:else if settings?.interface.toolbar}
    <div class="canvas-heading">
      {#if !leftOpen && (!settings || settings.interface.left)}
        <IconButton
          icon={PanelLeftOpen}
          label="Expand workspace panel"
          onclick={() => (studio.layout.leftOpen = true)}
        />
      {/if}
      <Layers3 size={16} strokeWidth={1.75} />
      <span>Canvas</span>
      <span class="canvas-count"
        >{project.items.length} {project.items.length === 1 ? 'object' : 'objects'}</span
      >
      {#if !rightOpen && (!settings || settings.interface.right)}
        <div class="expand-inspector">
          <IconButton
            icon={PanelRightOpen}
            label="Expand inspector"
            onclick={() => (studio.layout.rightOpen = true)}
          />
        </div>
      {/if}
    </div>
  {/if}
  <div
    class="canvas"
    id={showTabs ? 'studio-canvas' : undefined}
    role={showTabs ? 'tabpanel' : undefined}
    tabindex="-1"
    aria-label="Mathematical workspace"
    bind:this={studio.layout.canvasElement}
  >
    {#key studio.canvases.active}
      <WorkspaceCanvas
        {visuals}
        edit={studio.canEdit}
        movable={studio.canMove}
        navigate={settings?.interaction.navigate ?? true}
        showTools={settings?.interface.toolbar ?? true}
        showHelp={settings?.interface.help ?? true}
        transparent={settings?.presentation.background === 'transparent'}
        responsiveFit={settings?.presentation.viewport === 'fit' ||
          (!!settings && !studio.layout.viewportTarget)}
        authoredViewport={studio.layout.viewportTarget}
        padding={settings?.presentation.padding}
        onViewport={(viewport: WorkspaceViewport) => (studio.layout.viewport = viewport)}
        visible={() => studio.playback.visible}
        references={studio.references}
        links={project.links}
        focused={selection}
        dimensionSelection={dimensionPanel ? dimensionTarget : undefined}
        {symbol}
        {dark}
        {fitRequest}
        {centerRequest}
        {playbackFocus}
        {presenting}
        onEdit={editExpression}
        onGeometryEdit={applyGeometry}
        onOpenGeometryFormula={openGeometryFormula}
        onGeometryInspect={inspectGeometry}
        onOpenTriangleRelationship={studio.formulas.openTriangleRelationship}
        onSelectGeometryDimension={selectGeometryDimension}
        onFocus={setFocus}
        onSymbol={focusSymbol}
        onMove={moveNodes}
        onConnect={connect}
        onDelete={removeObjects}
        onMathAction={runMathAction}
        onInspectSubstitution={inspectSubstitution}
        onApplySubstitution={applySubstitution}
        onBrowseStep={browseMathStep}
        onActivateBranch={activateMathBranch}
        onRenameBranch={renameBranch}
        onPinState={pinState}
        {explanations}
        onResizeMath={resizeMath}
        onResizeGeometry={resizeGeometry}
        onToggleStructure={toggleStructure}
      />
    {/key}
    {#if !project.items.length}
      <EmptyState message="Your canvas is empty">
        {#snippet icon()}<Sigma size={29} />{/snippet}
        {#if studio.canEdit}<Button tone="primary" onclick={addExpression}
            ><Plus size={15} /> Add expression</Button
          >{/if}
      </EmptyState>
    {/if}
  </div>
</div>
