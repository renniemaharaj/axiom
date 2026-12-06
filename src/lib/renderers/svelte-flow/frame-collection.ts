import { getViewportForBounds } from '@xyflow/svelte';
import type { useSvelteFlow } from '@xyflow/svelte';
import type { PlaybackFocus } from '../../workspace/timeline';
import { minimumZoom } from './types';

export function frameCollection(
  request: PlaybackFocus,
  flow: ReturnType<typeof useSvelteFlow>,
  { width, height }: { width: number; height: number },
): void {
  const snapshots = [...request.from, ...request.to];
  if (!width || !height || !snapshots.length) {
    request.complete();
    return;
  }

  const left = Math.min(...snapshots.map(({ item }) => item.position.x));
  const top = Math.min(...snapshots.map(({ item }) => item.position.y));
  let right = left;
  let bottom = top;

  for (const { item, scene, verdict } of snapshots) {
    const measured = flow.getNode(item.id)?.measured;
    const graph = item.kind === 'spatial' && item.spec.kind === 'graph';
    const footer =
      (item.kind === 'spatial' && item.spec.expressionId) ||
      verdict?.status === 'invalid' ||
      verdict?.status === 'unverified';
    const cardWidth =
      item.dimensions?.width ??
      Math.max(
        graph ? 353 : 318,
        measured?.width ?? 0,
        scene.width + (item.kind === 'expression' ? 30 : 18),
      );
    const cardHeight =
      item.dimensions?.height ??
      Math.max(measured?.height ?? 0, 45 + Math.max(94, scene.height + 6) + (footer ? 32 : 0));
    right = Math.max(right, item.position.x + cardWidth);
    bottom = Math.max(bottom, item.position.y + cardHeight);
  }

  const current = flow.getViewport();
  const padding = 24;
  const visible =
    left * current.zoom + current.x >= padding &&
    right * current.zoom + current.x <= width - padding &&
    top * current.zoom + current.y >= padding &&
    bottom * current.zoom + current.y <= height - padding;
  if (visible) {
    request.complete();
    return;
  }

  const bounds = { x: left, y: top, width: right - left, height: bottom - top };
  const target = getViewportForBounds(bounds, width, height, minimumZoom, current.zoom, `${padding}px`);
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260;
  void flow
    .setViewport(target, { duration, interpolate: 'linear' })
    .then(request.complete, request.complete);
}
