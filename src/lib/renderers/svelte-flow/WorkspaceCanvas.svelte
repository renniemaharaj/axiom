<script lang="ts">
  import { setContext, untrack } from 'svelte';
  import { Background, SvelteFlow, type Edge } from '@xyflow/svelte';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import MathNode from './MathNode.svelte';
  import ViewportTools from './ViewportTools.svelte';
  import { minimumZoom, symbolSelection, type MathFlowNode } from './types';
  import type { CanvasProps } from './canvas-props';
  import { canConnect, projectEdges, projectNodes } from './flow-projection';
  import { referenceInteraction } from './references/interaction';
  import HelpSpaces from './references/HelpSpaces.svelte';
  const {
    references,
    visuals,
    links,
    focused,
    dimensionSelection,
    symbol,
    dark,
    fitRequest,
    centerRequest,
    playbackFocus,
    presenting,
    onEdit,
    onGeometryEdit,
    onOpenGeometryFormula,
    onGeometryInspect,
    onOpenTriangleRelationship,
    onSelectGeometryDimension,
    onFocus,
    onSymbol,
    onMove,
    onConnect,
    onDelete,
    onMathAction,
    onInspectSubstitution,
    onApplySubstitution,
    onBrowseStep,
    onActivateBranch,
    onRenameBranch,
    onPinState,
    explanations,
    onResizeMath,
    onResizeGeometry,
    onToggleStructure,
  }: CanvasProps = $props();
  let nodes = $state.raw<MathFlowNode[]>([]);
  let edges = $state.raw<Edge[]>([]);
  let pan = $state(false);
  let moving = false;
  setContext(symbolSelection, (id: string, owner: string) => onSymbol(id, owner));
  setContext<MathInteraction>(mathInteraction, {
    action: (...args) => onMathAction(...args),
    inspectSubstitution: (...args) => onInspectSubstitution(...args),
    applySubstitution: (...args) => onApplySubstitution(...args),
    browse: (...args) => onBrowseStep(...args),
    activate: (...args) => onActivateBranch(...args),
    rename: (...args) => onRenameBranch(...args),
    pin: (...args) => onPinState(...args),
    toggleStructure: (...args) => onToggleStructure(...args),
    geometryEdit: (...args) => onGeometryEdit(...args),
    openGeometryFormula: (...args) => onOpenGeometryFormula(...args),
    geometryInspect: (...args) => onGeometryInspect(...args),
    openTriangleRelationship: (...args) => onOpenTriangleRelationship(...args),
    selectGeometryDimension: (...args) => onSelectGeometryDimension(...args),
    resize: (...args) => onResizeMath(...args),
    resizeGeometry: (...args) => onResizeGeometry(...args),
  });
  setContext(
    referenceInteraction,
    untrack(() => references),
  );
  const nodeTypes = { math: MathNode };

  $effect.pre(() => {
    nodes = projectNodes(
      untrack(() => nodes),
      moving,
      pan,
      {
        visuals,
        focused,
        presenting,
        symbol,
        dimensionSelection,
        explanations,
      },
    );
  });
  $effect.pre(() => {
    edges = projectEdges(links, visuals, focused);
  });

  function focusNodes(selection: MathFlowNode[]) {
    const next = selection.map((node) => node.id);
    if (next.length === focused.length && next.every((id) => focused.includes(id))) return;
    onFocus(next);
  }

  function finishDrag() {
    moving = false;
    onMove(nodes.map(({ id, position }) => ({ id, position })));
  }
</script>

<SvelteFlow
  bind:nodes
  bind:edges
  {nodeTypes}
  colorMode={dark ? 'dark' : 'light'}
  minZoom={minimumZoom}
  maxZoom={2.5}
  panOnDrag={pan ? true : [1, 2]}
  selectionOnDrag={!pan}
  multiSelectionKey={['Shift', 'Meta', 'Control']}
  zoomOnDoubleClick={false}
  onnodeclick={({ node, event }) => {
    if (
      event instanceof MouseEvent &&
      event.detail === 2 &&
      node.data.item.kind === 'expression' &&
      !node.data.geometry
    )
      onEdit(node.id);
  }}
  onselectionchange={({ nodes: selection }) => focusNodes(selection)}
  onnodedragstart={() => (moving = true)}
  onnodedragstop={finishDrag}
  onselectiondragstart={() => (moving = true)}
  onselectiondragstop={finishDrag}
  isValidConnection={(connection) => canConnect(connection, visuals, links)}
  onconnect={onConnect}
  ondelete={({ nodes: removed, edges: disconnected }) =>
    onDelete(
      removed.map((node) => node.id),
      disconnected.map((edge) => edge.id),
    )}
>
  <Background gap={20} size={1.05} patternColor="var(--dot)" bgColor="var(--canvas)" />
  <HelpSpaces {visuals} />
  <ViewportTools
    {pan}
    setPan={(value: boolean) => {
      pan = value;
    }}
    {fitRequest}
    {centerRequest}
    {playbackFocus}
  />
</SvelteFlow>
