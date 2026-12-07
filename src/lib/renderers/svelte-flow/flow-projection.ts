import type { Connection, Edge } from '@xyflow/svelte';
import { branchColor, branchOutput, mainBranch, solutionBranches } from '../../workspace/derivations';
import {
  inputHandle,
  vacantInput,
  componentPrefix,
  geometryPortAvailable,
} from '../../workspace/signals';
import type { Link, VisualItem } from '../../workspace/project';
import type { MathFlowNode } from './types';

interface NodePresentation {
  visuals: VisualItem[];
  focused: string[];
  presenting: string[];
  symbol?: string | undefined;
  dimensionSelection?: { id: string; key: string } | undefined;
  explanations: boolean;
}

export function projectNodes(
  currentNodes: MathFlowNode[],
  moving: boolean,
  pan: boolean,
  { visuals, focused, presenting, symbol, dimensionSelection, explanations }: NodePresentation,
): MathFlowNode[] {
  const previous = new Map(currentNodes.map((node) => [node.id, node]));
  const names = new Map(visuals.map(({ item }) => [item.id, item.name]));
  return visuals.map((visual) => {
    const { item } = visual;
    const current = previous.get(item.id);
    const selected = focused.includes(item.id);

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
        dimensionKey:
          selected && dimensionSelection?.id === item.id ? dimensionSelection.key : undefined,
        bindingName:
          item.kind === 'spatial' && item.spec.expressionId
            ? names.get(item.spec.expressionId)
            : undefined,
      },
    };
    return node;
  });
}

export function projectEdges(links: Link[], visuals: VisualItem[], focused: string[]): Edge[] {
  return links.map((link) => {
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
    const active = focused.includes(link.source) && 'branch:' + visual?.mathSelection?.branch === handle;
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
}

export function canConnect(
  connection: Connection | Edge,
  visuals: VisualItem[],
  links: Link[],
): boolean {
  if (connection.source === connection.target) return false;
  const target = visuals.find((visual) => visual.item.id === connection.target)?.item;
  const source = visuals.find((visual) => visual.item.id === connection.source)?.item;
  if (!target || target.kind === 'reference' || source?.kind === 'reference') return false;
  if (target.kind === 'expression') {
    return (
      connection.targetHandle === vacantInput(target) ||
      (!!connection.targetHandle && geometryPortAvailable(target, connection.targetHandle, links))
    );
  }
  return target.spec.kind === 'blocks' || !connection.sourceHandle?.startsWith(componentPrefix);
}
