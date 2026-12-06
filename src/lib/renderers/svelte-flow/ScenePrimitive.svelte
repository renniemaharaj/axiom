<svelte:options namespace="svg" />

<script lang="ts">
  import { shiftMarkPath } from '../../engine/layout/mathGlyphs';
  import type { Point, Primitive } from '../../engine/scene/model';
  const { element, interactive }: { element: Primitive; interactive: boolean } = $props();

  function path(points: (Point | null)[], close = false): string {
    let pen = false;
    let drawing = '';

    for (const point of points) {
      if (!point) {
        pen = false;
        continue;
      }

      drawing += `${pen ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`;
      pen = true;
    }

    return drawing + (close && drawing ? 'Z' : '');
  }
</script>

{#if element.kind === 'text'}
  {#if element.hit && interactive}
    <rect
      class="symbol-hit"
      x={element.x - 2}
      y={element.y - element.hit.height * 0.77}
      width={element.hit.width + 4}
      height={element.hit.height}
      rx="3"
    />
  {/if}
  <text
    x={element.x}
    y={element.y}
    font-size={element.size}
    font-style={element.italic ? 'italic' : 'normal'}
    text-anchor={element.anchor ?? 'start'}
    class:ui-text={element.family === 'ui'}>{element.text}</text
  >
{:else if element.kind === 'pending-shift'}
  {@const left = element.direction === 'left'}
  {@const size = element.height}
  {@const markX = left ? size * 0.19 : element.width - size * 0.73}
  <g transform={`translate(${element.x} ${element.y})`}>
    <rect class="pending-chip" width={element.width} height={size} rx={size * 0.2} />
    <path
      d={shiftMarkPath(element.direction)}
      transform={`translate(${markX} 0) scale(${size / 24})`}
      stroke-width="1.9"
    />
    <text
      x={left ? element.width - size * 0.22 : size * 0.18}
      y={size * 0.73}
      font-size={size * 0.76}
      text-anchor={left ? 'end' : 'start'}>{element.count}</text
    >
  </g>
{:else if element.kind === 'line'}
  {#if element.owner && interactive}
    <rect
      class="symbol-hit"
      x={Math.min(element.x, element.x2) - 3}
      y={Math.min(element.y, element.y2) - 6}
      width={Math.abs(element.x2 - element.x) + 6}
      height={Math.abs(element.y2 - element.y) + 12}
      rx="3"
    />
  {/if}
  <line
    x1={element.x}
    y1={element.y}
    x2={element.x2}
    y2={element.y2}
    stroke-width={element.stroke ?? 1}
    stroke-dasharray={element.dashed ? '4 4' : undefined}
  />
{:else if element.kind === 'rect'}
  <rect
    class={element.owner && !element.strokeTone ? 'symbol-hit' : 'geometry'}
    x={element.x}
    y={element.y}
    width={element.width}
    height={element.height}
    rx={element.radius ?? 0}
    stroke={element.strokeTone ? `var(--scene-${element.strokeTone})` : 'none'}
  />
{:else if element.kind === 'circle'}
  <circle
    class="geometry"
    cx={element.x}
    cy={element.y}
    r={element.radius}
    fill={element.id === 'outline' ? 'none' : undefined}
    stroke={element.strokeTone ? `var(--scene-${element.strokeTone})` : 'none'}
  />
{:else}
  {#if element.owner && interactive}
    <path class="line-hit" d={path(element.points)} stroke-width="14" />
  {/if}
  <path
    d={path(element.points, element.filled)}
    stroke-width={element.stroke ?? 1.5}
    class:filled={element.filled}
  />
{/if}
