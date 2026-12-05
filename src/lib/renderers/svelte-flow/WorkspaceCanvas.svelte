<script lang="ts">
  import { setContext, untrack } from 'svelte';
  import { Background, SvelteFlow, type Connection, type Edge } from '@xyflow/svelte';
  import type { Point } from '../../engine/scene/model';
  import type { PlaybackFocus } from '../../workspace/timeline';
  import type { Link, VisualItem } from '../../workspace/project';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import MathNode from './MathNode.svelte';
  import ViewportTools from './ViewportTools.svelte';
  import { minimumZoom, symbolSelection, type MathFlowNode } from './types';

  let { visuals, links, focused, symbol, dark, fitRequest, centerRequest, playbackFocus, presenting, onEdit,
    onFocus, onSymbol, onMove, onConnect, onDelete, onMathAction, onInspectSubstitution, onApplySubstitution, onBrowseStep, onActivateBranch, onAuthorStep, onResizeMath }: {
    visuals: VisualItem[];
    links: Link[];
    focused: string[];
    symbol?: string;
    dark: boolean;
    fitRequest: number;
    centerRequest?: { x: number; y: number; request: number };
    playbackFocus?: PlaybackFocus;
    presenting: string[];
    onEdit: (id: string) => void;
    onFocus: (ids: string[]) => void;
    onSymbol: (id: string, symbol: string) => void;
    onMove: (nodes: { id: string; position: Point }[]) => void;
    onConnect: (connection: Connection) => void;
    onDelete: (nodes: string[], edges: string[]) => void;
    onMathAction: MathInteraction['action'];
    onInspectSubstitution: MathInteraction['inspectSubstitution'];
    onApplySubstitution: MathInteraction['applySubstitution'];
    onBrowseStep: MathInteraction['browse'];
    onActivateBranch: MathInteraction['activate'];
    onAuthorStep: MathInteraction['author'];
    onResizeMath: MathInteraction['resize'];
  } = $props();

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
    author: (...args) => onAuthorStep(...args),
    resize: (...args) => onResizeMath(...args),
  });
  const nodeTypes = { math: MathNode };

  $effect.pre(() => {
    const previous = new Map(untrack(() => nodes).map(node => [node.id, node]));
    const names = new Map(visuals.map(({ item }) => [item.id, item.name]));
    nodes = visuals.map(visual => {
      const { item } = visual;
      const current = previous.get(item.id);
      const selected = focused.includes(item.id);

      const dimensions = item.kind === 'expression' ? item.dimensions : undefined;
      return {
        ...current,
        width: dimensions?.width, height: dimensions?.height,
        id: item.id, type: 'math', position: moving && current ? current.position : item.position,
        selected, dragHandle: '.node-drag', draggable: !pan,
        data: {
          ...visual, focused: selected, presenting: presenting.includes(item.id), symbol: selected ? symbol : undefined,
          bindingName: item.kind === 'spatial' && item.spec.expressionId ? names.get(item.spec.expressionId) : undefined,
        },
      };
    });
  });

  $effect.pre(() => {
    edges = links.map(link => ({
      ...link, type: 'smoothstep', animated: false,
      style: link.binding ? 'stroke: var(--edge-bound); stroke-width: 1.5; stroke-dasharray: 4 4' : 'stroke: var(--accent); stroke-width: 1.5',
    }));
  });

  function focusNodes(selection: MathFlowNode[]) {
    const next = selection.map(node => node.id);
    if (next.length === focused.length && next.every(id => focused.includes(id))) return;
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
  fitView
  fitViewOptions={{ padding: 0.14, maxZoom: 1.04 }}
  minZoom={minimumZoom}
  maxZoom={2.5}
  panOnDrag={pan ? true : [1, 2]}
  selectionOnDrag={!pan}
  multiSelectionKey={['Shift', 'Meta', 'Control']}
  zoomOnDoubleClick={false}
  onnodeclick={({ node, event }) => {
    if (event instanceof MouseEvent && event.detail === 2 && node.data.item.kind === 'expression') onEdit(node.id);
  }}
  onselectionchange={({ nodes: selection }) => focusNodes(selection)}
  onnodedragstart={() => moving = true}
  onnodedragstop={finishDrag}
  onselectiondragstart={() => moving = true}
  onselectiondragstop={finishDrag}
  onconnect={onConnect}
  ondelete={({ nodes: removed, edges: disconnected }) => onDelete(removed.map(node => node.id), disconnected.map(edge => edge.id))}
>
  <Background gap={20} size={1.05} patternColor="var(--dot)" bgColor="var(--canvas)" />
  <ViewportTools {pan} setPan={(value) => pan = value} {fitRequest} {centerRequest} {playbackFocus} />
</SvelteFlow>
