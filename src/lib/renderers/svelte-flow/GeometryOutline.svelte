<script lang="ts">
  import type { GeometryDiagram } from '../../engine/geometry/visualization';
  import {
    edgeResizeDirection,
    scaleFromEdgeDrag,
    type OutlineScale,
  } from '../../engine/geometry/visual-scale';
  import { resizePointer } from '../../resize/pointer';

  const {
    diagram,
    onPreview,
    onFinish,
  }: {
    diagram: GeometryDiagram;
    onPreview: (value: number) => void;
    onFinish: (value?: number) => void;
  } = $props();

  function gripAt(path: SVGPathElement, event: PointerEvent, matrix: DOMMatrix) {
    const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    const length = path.getTotalLength();
    let offset = 0;
    let closest = Infinity;

    for (let step = 0; step <= 32; step++) {
      const distance = (length * step) / 32;
      const point = path.getPointAtLength(distance);
      const gap = Math.hypot(point.x - pointer.x, point.y - pointer.y);
      if (gap < closest) {
        offset = distance;
        closest = gap;
      }
    }

    const grip = path.getPointAtLength(offset);
    const before = path.getPointAtLength(Math.max(0, offset - 1));
    const after = path.getPointAtLength(Math.min(length, offset + 1));
    return { grip, tangent: { x: after.x - before.x, y: after.y - before.y } };
  }

  function directionAt(
    path: SVGPathElement,
    event: PointerEvent,
    matrix: DOMMatrix,
    outline: OutlineScale,
  ) {
    const { grip, tangent } = gripAt(path, event, matrix);
    const { center, scale } = outline;
    const direction = edgeResizeDirection(
      tangent,
      { x: grip.x - center.x, y: grip.y - center.y },
      scale,
      outline.referenceSpan,
    );
    const angle = Math.atan2(direction.y, direction.x);
    const cursors = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
    path.style.cursor = cursors[(Math.round(angle / (Math.PI / 4)) + 4) % 4] ?? 'ew-resize';
    return { grip, direction };
  }

  function start(event: PointerEvent) {
    const path = event.currentTarget;
    const outline = diagram.outline;
    if (!(path instanceof SVGPathElement) || !outline) return;
    const matrix = path.getScreenCTM()?.inverse();
    if (!matrix) return;
    const origin = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    const { grip, direction } = directionAt(path, event, matrix, outline);
    let value: number | undefined;

    return {
      move(next: PointerEvent) {
        const pointer = new DOMPoint(next.clientX, next.clientY).matrixTransform(matrix);
        const scale = scaleFromEdgeDrag(outline, grip, direction, {
          x: pointer.x - origin.x,
          y: pointer.y - origin.y,
        });
        if (value === undefined && scale === outline.scale) return;
        value = scale;
        onPreview(scale);
      },
      finish(cancelled: boolean) {
        onFinish(cancelled || value === outline.scale ? undefined : value);
      },
    };
  }
</script>

<svg
  class="geometry-outline"
  viewBox={'0 0 ' + diagram.scene.width + ' ' + diagram.scene.height}
  aria-hidden="true"
>
  {#each diagram.resizeEdges ?? [] as edge (edge.id)}
    <path class="geometry-edge-highlight" d={edge.path} />
  {/each}
  {#each diagram.resizeEdges ?? [] as edge (edge.id)}
    <path
      class="geometry-edge-hit nodrag nopan"
      role="presentation"
      data-edge={edge.id}
      data-geometry-feature={edge.features?.join(' ')}
      d={edge.path}
      use:resizePointer={start}
      onpointermove={(event) => {
        const path = event.currentTarget;
        if (path.hasAttribute('data-resizing') || !diagram.outline) return;
        const matrix = path.getScreenCTM()?.inverse();
        if (matrix) directionAt(path, event, matrix, diagram.outline);
      }}
    />
  {/each}
</svg>
