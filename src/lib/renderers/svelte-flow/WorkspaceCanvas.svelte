<script lang="ts">
  import type { WorkspaceViewport } from '../../workspace/project';
  import { setContext, untrack } from 'svelte';
  import { Background, SvelteFlow, type Edge } from '@xyflow/svelte';
  import { mathInteraction } from './mathInteraction';
  import MathNode from './MathNode.svelte';
  import CanvasViewport from './CanvasViewport.svelte';
  import { canvasCommands } from './canvas-commands';
  import { canvasAccess } from './canvas-access';
  import { minimumZoom, symbolSelection, type MathFlowNode } from './types';
  import type { CanvasProps } from './canvas-props';
  import { canConnect, projectEdges, projectNodes } from './flow-projection';
  import { referenceInteraction } from './references/interaction';
  import LinkedReferenceLines from './references/LinkedReferenceLines.svelte';
  import HelpSpaces from './references/HelpSpaces.svelte';
  const props: CanvasProps = $props();
  const edit = $derived(props.edit ?? true);
  const movable = $derived(props.movable ?? true);
  const navigate = $derived(props.navigate ?? true);
  const help = $derived(props.showHelp ?? true);
  let nodes = $state.raw<MathFlowNode[]>([]);
  let edges = $state.raw<Edge[]>([]);
  let pan = $state(false);
  let ctrlPressed = $state(false);
  const effectivePan = $derived(pan || (navigate && ctrlPressed));
  function trackCtrl(event: KeyboardEvent) {
    ctrlPressed = event.ctrlKey;
  }
  let moving = false;
  setContext(symbolSelection, (id: string, owner: string) => props.onSymbol(id, owner));
  setContext(
    mathInteraction,
    canvasCommands(
      () => props,
      () => edit,
      () => movable,
    ),
  );
  setContext(
    referenceInteraction,
    untrack(() => props.references),
  );
  setContext(canvasAccess, {
    get edit() {
      return edit;
    },
    get move() {
      return movable;
    },
    get help() {
      return help;
    },
    visible: () => props.visible?.() ?? true,
  });
  const nodeTypes = { math: MathNode };

  $effect.pre(() => {
    nodes = projectNodes(
      untrack(() => nodes),
      moving,
      effectivePan || !movable,
      {
        visuals: props.visuals,
        focused: props.focused,
        presenting: props.presenting,
        symbol: props.symbol,
        dimensionSelection: props.dimensionSelection,
        explanations: props.explanations,
      },
    );
  });
  $effect.pre(() => {
    edges = projectEdges(props.links, props.visuals, props.focused);
  });

  function focusNodes(selection: MathFlowNode[]) {
    const next = selection.map((node) => node.id);
    const { focused } = props;
    if (next.length === focused.length && next.every((id) => focused.includes(id))) return;
    props.onFocus(next);
  }

  function finishDrag() {
    moving = false;
    if (movable) props.onMove(nodes.map(({ id, position }) => ({ id, position })));
  }
</script>

<svelte:window onkeydown={trackCtrl} onkeyup={trackCtrl} onblur={() => (ctrlPressed = false)} />

<SvelteFlow
  bind:nodes
  bind:edges
  {nodeTypes}
  colorMode={props.dark ? 'dark' : 'light'}
  minZoom={minimumZoom}
  maxZoom={2.5}
  panOnDrag={navigate && (effectivePan ? true : [1, 2])}
  zoomOnScroll={navigate}
  zoomOnPinch={navigate && !ctrlPressed}
  autoPanOnNodeFocus={navigate}
  autoPanOnNodeDrag={navigate}
  autoPanOnConnect={navigate}
  panActivationKey={navigate ? 'Control' : null}
  zoomActivationKey={null}
  nodesConnectable={edit}
  deleteKey={edit ? 'Backspace' : null}
  selectionOnDrag={!effectivePan}
  multiSelectionKey={['Shift', 'Meta']}
  zoomOnDoubleClick={false}
  onnodeclick={({ node, event }) => {
    const expression = node.data.item.kind === 'expression' && !node.data.geometry;
    if (edit && expression && event instanceof MouseEvent && event.detail === 2) props.onEdit(node.id);
  }}
  onselectionchange={({ nodes: selection }) => focusNodes(selection)}
  onnodedragstart={() => (moving = true)}
  onnodedragstop={finishDrag}
  onselectiondragstart={() => (moving = true)}
  onselectiondragstop={finishDrag}
  isValidConnection={(connection) => edit && canConnect(connection, props.visuals, props.links)}
  onconnect={props.onConnect}
  ondelete={({ nodes: removed, edges: disconnected }) =>
    props.onDelete(
      removed.map((node) => node.id),
      disconnected.map((edge) => edge.id),
    )}
>
  {#if !props.transparent}
    <Background gap={20} size={1.05} patternColor="var(--dot)" bgColor="var(--canvas)" />
  {/if}
  {#if help}
    <LinkedReferenceLines visuals={props.visuals} />
    <HelpSpaces visuals={props.visuals} />
  {/if}
  <CanvasViewport
    pan={effectivePan}
    setPan={(value: boolean) => (pan = value)}
    showTools={navigate && (props.showTools ?? true)}
    fitRequest={props.fitRequest}
    centerRequest={navigate ? props.centerRequest : undefined}
    playbackFocus={props.playbackFocus}
    responsiveFit={props.responsiveFit ?? false}
    authoredViewport={props.authoredViewport}
    padding={props.padding}
    onViewport={(viewport: WorkspaceViewport) => props.onViewport?.(viewport)}
  />
</SvelteFlow>
