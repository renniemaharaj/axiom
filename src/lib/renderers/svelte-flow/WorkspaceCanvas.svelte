<script lang="ts">
  import { setContext, untrack } from 'svelte';
  import { Background, SvelteFlow, type Connection, type Edge } from '@xyflow/svelte';
  import type { Point } from '../../engine/scene/model';
  import type { PlaybackFocus } from '../../workspace/timeline';
  import { branchColor, branchOutput, mainBranch, solutionBranches } from '../../workspace/derivations';
  import { inputHandle, vacantInput, componentPrefix } from '../../workspace/signals';
  import type { Link, VisualItem } from '../../workspace/project';
  import { mathInteraction, type MathInteraction } from './mathInteraction';
  import MathNode from './MathNode.svelte';
  import ViewportTools from './ViewportTools.svelte';
  import { minimumZoom, symbolSelection, type MathFlowNode } from './types';

  const {
    visuals,
    links,
    focused,
    symbol,
    dark,
    fitRequest,
    centerRequest,
    playbackFocus,
    presenting,
    onEdit,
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
    onToggleStructure,
  }: {
    visuals: VisualItem[];
    links: Link[];
    focused: string[];
    symbol?: string | undefined;
    dark: boolean;
    fitRequest: number;
    centerRequest?: { x: number; y: number; request: number; preserveZoom?: boolean } | undefined;
    playbackFocus?: PlaybackFocus | undefined;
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
    onRenameBranch: MathInteraction['rename'];
    onPinState: MathInteraction['pin'];
    explanations: boolean;
    onToggleStructure: MathInteraction['toggleStructure'];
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
    rename: (...args) => onRenameBranch(...args),
    pin: (...args) => onPinState(...args),
    toggleStructure: (...args) => onToggleStructure(...args),
    resize: (...args) => onResizeMath(...args),
  });
  const nodeTypes = { math: MathNode };

  $effect.pre(() => {
    const previous = new Map(untrack(() => nodes).map((node) => [node.id, node]));
    const names = new Map(visuals.map(({ item }) => [item.id, item.name]));
    nodes = visuals.map((visual) => {
      const { item } = visual;
      const current = previous.get(item.id);
      const selected = focused.includes(item.id);

      const dimensions = item.dimensions;
      const node: MathFlowNode = {
        ...current,
        id: item.id,
        type: 'math',
        position: moving && current ? current.position : item.position,
        selected,
        dragHandle: '.node-drag',
        draggable: !pan,
        data: {
          ...visual,
          explanations,
          focused: selected,
          presenting: presenting.includes(item.id),
          symbol: selected ? symbol : undefined,
          bindingName:
            item.kind === 'spatial' && item.spec.expressionId
              ? names.get(item.spec.expressionId)
              : undefined,
        },
      };
      if (dimensions) {
        node.width = dimensions.width;
        node.height = dimensions.height;
      } else {
        delete node.width;
        delete node.height;
      }
      return node;
    });
  });

  $effect.pre(() => {
    edges = links.map((link) => {
      const visual = visuals.find((visual) => visual.item.id === link.source);
      const item = visual?.item;
      const handle =
        link.sourceHandle ?? (item?.kind === 'expression' ? branchOutput(mainBranch) : undefined);
      const branches =
        item?.kind === 'expression' && item.derivation ? solutionBranches(item.derivation) : [];
      const pin =
        item?.kind === 'expression'
          ? item.derivation?.pins?.find((pin) => 'pin:' + pin.id === handle)
          : undefined;
      const branch = branches.find(
        (branch) => branchOutput(branch.id) === handle || branch.id === pin?.branch,
      );
      const active =
        focused.includes(link.source) && 'branch:' + visual?.mathSelection?.branch === handle;
      const playing = visual?.playingBranches?.includes(branch?.id ?? mainBranch) ?? false;
      const target = visuals.find((visual) => visual.item.id === link.target);
      const port = target?.inputs?.find((port) => port.id === link.id);
      const unavailable = visual?.components?.some((port) => port.handle === handle && !port.node);
      let color = branch
        ? branchColor(branch.color)
        : link.binding
          ? 'var(--edge-bound)'
          : 'var(--accent)';
      if (unavailable || port?.state === 'unused' || port?.state === 'conflicting')
        color = 'var(--scene-negative)';
      else if (port?.state === 'unresolved') color = 'var(--warning)';
      else if (port?.state === 'incompatible') color = 'var(--scene-axis)';
      const targetHandle = target?.item.kind === 'expression' || port ? inputHandle(link) : undefined;
      return {
        id: link.id,
        source: link.source,
        target: link.target,
        ...(handle !== undefined ? { sourceHandle: handle } : {}),
        ...(targetHandle !== undefined ? { targetHandle } : {}),
        type: 'smoothstep',
        animated: playing,
        style: `stroke: ${color}; stroke-width: ${active || playing ? 2.5 : 1.5}; ${link.binding ? 'stroke-dasharray: 4 4' : ''}`,
      };
    });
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
    if (event instanceof MouseEvent && event.detail === 2 && node.data.item.kind === 'expression')
      onEdit(node.id);
  }}
  onselectionchange={({ nodes: selection }) => focusNodes(selection)}
  onnodedragstart={() => (moving = true)}
  onnodedragstop={finishDrag}
  onselectiondragstart={() => (moving = true)}
  onselectiondragstop={finishDrag}
  isValidConnection={(connection) => {
    if (connection.source === connection.target) return false;
    const target = visuals.find((visual) => visual.item.id === connection.target)?.item;
    if (!target) return false;
    if (target.kind === 'expression') return connection.targetHandle === vacantInput(target);
    return target.spec.kind === 'blocks' || !connection.sourceHandle?.startsWith(componentPrefix);
  }}
  onconnect={onConnect}
  ondelete={({ nodes: removed, edges: disconnected }) =>
    onDelete(
      removed.map((node) => node.id),
      disconnected.map((edge) => edge.id),
    )}
>
  <Background gap={20} size={1.05} patternColor="var(--dot)" bgColor="var(--canvas)" />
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
