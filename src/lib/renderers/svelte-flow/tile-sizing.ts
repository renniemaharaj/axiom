import type { Point } from '../../engine/scene/model';
import type { WorkspaceItem } from '../../workspace/project';
import { clampSize } from '../../resize/panes';

export const tileEdges = {
  'top-left': [-1, -1],
  top: [0, -1],
  'top-right': [1, -1],
  right: [1, 0],
  'bottom-right': [1, 1],
  bottom: [0, 1],
  'bottom-left': [-1, 1],
  left: [-1, 0],
} as const;

export type TileEdge = keyof typeof tileEdges;

export interface TileBox {
  width: number;
  height: number;
  position: Point;
}

export function tileMinimum(
  item: WorkspaceItem,
  card?: HTMLElement,
  geometry = false,
): { width: number; height: number } {
  if (item.kind === 'reference') return { width: 250, height: 200 };
  if (geometry) {
    const diagram = card?.querySelector<HTMLElement>('.diagram');
    const triangle =
      item.kind === 'expression' && item.derivation?.steps[0]?.geometry?.shape === 'triangle';
    const drawingHeight = triangle ? 290 : 154;
    const height =
      diagram && card ? card.offsetHeight - diagram.offsetHeight + drawingHeight : drawingHeight;
    return { width: triangle ? 290 : 252, height };
  }
  if (item.kind === 'expression') {
    const resultHeight = card?.querySelector<HTMLElement>('.signal-result')?.offsetHeight ?? 0;
    return { width: 186, height: 140 + resultHeight };
  }
  const footerHeight = card?.querySelector<HTMLElement>('.node-footer')?.offsetHeight ?? 0;
  return { width: item.spec.kind === 'graph' ? 256 : 198, height: 139 + footerHeight };
}

export function resizeTile(
  initial: TileBox,
  edge: TileEdge,
  delta: Point,
  minimum: { width: number; height: number },
): TileBox {
  const [x, y] = tileEdges[edge];
  const width = x
    ? Math.round(clampSize(initial.width + delta.x * x, minimum.width, 1600))
    : initial.width;
  const height = y
    ? Math.round(clampSize(initial.height + delta.y * y, minimum.height, 1200))
    : initial.height;
  return {
    width,
    height,
    position: {
      x: initial.position.x + (x < 0 ? initial.width - width : 0),
      y: initial.position.y + (y < 0 ? initial.height - height : 0),
    },
  };
}
