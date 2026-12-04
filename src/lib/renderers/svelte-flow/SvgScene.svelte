<script lang="ts">
  import type { Point, Primitive, Scene } from '../../engine/scene/model';

  let { scene, selected, onSymbol }: {
    scene: Scene;
    selected?: string;
    onSymbol?: (id: string) => void;
  } = $props();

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

  function select(event: MouseEvent | KeyboardEvent, element: Primitive) {
    if (!element.owner || !onSymbol) return;
    event.stopPropagation();
    onSymbol(element.owner);
  }

  function key(event: KeyboardEvent, element: Primitive) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(event, element);
    }
  }
</script>

{#snippet shape(element: Primitive)}
  {#if element.kind === 'text'}
    {#if element.hit && onSymbol}
      <rect class="symbol-hit" x={element.x - 2} y={element.y - element.hit.height * 0.77}
        width={element.hit.width + 4} height={element.hit.height} rx="3" />
    {/if}
    <text
      x={element.x}
      y={element.y}
      font-size={element.size}
      font-style={element.italic ? 'italic' : 'normal'}
      text-anchor={element.anchor ?? 'start'}
      class:ui-text={element.family === 'ui'}
    >{element.text}</text>
  {:else if element.kind === 'line'}
    {#if element.owner && onSymbol}
      <line class="line-hit" x1={element.x} y1={element.y} x2={element.x2} y2={element.y2} stroke-width="13" />
    {/if}
    <line x1={element.x} y1={element.y} x2={element.x2} y2={element.y2}
      stroke-width={element.stroke ?? 1} stroke-dasharray={element.dashed ? '4 4' : undefined} />
  {:else if element.kind === 'rect'}
    <rect class={element.owner ? 'symbol-hit' : 'geometry'} x={element.x} y={element.y}
      width={element.width} height={element.height} rx={element.radius ?? 0}
      stroke={element.strokeTone ? `var(--scene-${element.strokeTone})` : 'none'} />
  {:else if element.kind === 'circle'}
    <circle class="geometry" cx={element.x} cy={element.y} r={element.radius}
      fill={element.id === 'outline' ? 'none' : undefined}
      stroke={element.strokeTone ? `var(--scene-${element.strokeTone})` : 'none'} />
  {:else}
    <path d={path(element.points, element.filled)} stroke-width={element.stroke ?? 1.5}
      class:filled={element.filled} />
  {/if}
{/snippet}

<svg width={scene.width} height={scene.height} viewBox={`0 0 ${scene.width} ${scene.height}`}
  role="group" aria-label={onSymbol ? 'Interactive mathematical notation' : 'Spatial representation'}>
  {#each scene.elements as element (element.id)}
    {#if element.owner && onSymbol}
      <g class="nodrag symbol" class:active={selected === element.owner} style:color={`var(--scene-${element.tone})`}
        opacity={element.opacity ?? 1} role="button" tabindex="0" data-symbol={element.owner}
        aria-label={element.kind === 'text' ? `Select ${element.text}` : `Select ${element.label ?? 'mathematical operator'}`}
        onclick={(event) => select(event, element)} onkeydown={(event) => key(event, element)}>
        {@render shape(element)}
      </g>
    {:else}
      <g style:color={`var(--scene-${element.tone})`} opacity={element.opacity ?? 1}>
        {@render shape(element)}
      </g>
    {/if}
  {/each}
</svg>

<style>
  svg {
    display: block;
    max-width: none;
    overflow: visible;
  }

  text {
    fill: currentColor;
    font-family: 'STIX Two Text', Georgia, serif;
  }

  .ui-text {
    font-family: 'Inter Variable', sans-serif;
  }

  line, path {
    stroke: currentColor;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  path.filled, .geometry:not([fill]) {
    fill: currentColor;
  }

  .symbol {
    cursor: pointer;
    outline: none;
  }

  .symbol-hit {
    fill: transparent;
  }

  .line-hit {
    stroke: transparent;
  }

  .symbol:hover .symbol-hit, .symbol:focus-visible .symbol-hit, .symbol.active .symbol-hit {
    fill: var(--accent-soft);
  }

  .symbol:hover > line:not(.line-hit), .symbol.active > line:not(.line-hit) {
    stroke: var(--accent);
  }

  .symbol.active text {
    fill: var(--accent);
  }
</style>
