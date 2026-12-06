<script lang="ts">
  import { shiftMarkPath } from '../../engine/layout/mathGlyphs';
  import type { Point, Primitive, Scene } from '../../engine/scene/model';

  const {
    scene,
    selected,
    selections = [],
    targets = {},
    targetQualities = {},
    activeTarget,
    onSymbol,
    onNavigate,
    decorative = false,
    fit = false,
  }: {
    scene: Scene;
    selected?: string | undefined;
    selections?: string[];
    targets?: Record<string, number>;
    targetQualities?: Record<string, 'high' | 'moderate' | 'low'>;
    activeTarget?: string | undefined;
    onSymbol?: ((id: string, event: MouseEvent | KeyboardEvent) => void) | undefined;
    onNavigate?: (event: KeyboardEvent, id: string) => void;
    decorative?: boolean;
    fit?: boolean;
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
    onSymbol(element.owner, event);
  }

  function key(event: KeyboardEvent, element: Primitive) {
    if (element.owner) onNavigate?.(event, element.owner);
    if (!event.defaultPrevented && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      select(event, element);
    }
  }
</script>

{#snippet shape(element: Primitive)}
  {#if element.kind === 'text'}
    {#if element.hit && onSymbol}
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
    {#if element.owner && onSymbol}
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
    {#if element.owner && onSymbol}
      <path class="line-hit" d={path(element.points)} stroke-width="14" />
    {/if}
    <path
      d={path(element.points, element.filled)}
      stroke-width={element.stroke ?? 1.5}
      class:filled={element.filled}
    />
  {/if}
{/snippet}

<svg
  class:fit
  width={scene.width}
  height={scene.height}
  viewBox={`0 0 ${scene.width} ${scene.height}`}
  aria-hidden={decorative || undefined}
  role="group"
  aria-label={onSymbol ? 'Interactive mathematical notation' : 'Spatial representation'}
>
  {#each scene.elements as element (element.id)}
    {#if element.owner && onSymbol}
      <g
        class="nodrag symbol"
        class:active={selected === element.owner || selections.includes(element.owner)}
        class:target={targets[element.owner] !== undefined}
        class:destination={activeTarget === element.owner}
        data-pending-shift={element.kind === 'pending-shift' ? element.direction : undefined}
        data-shift-count={element.kind === 'pending-shift' ? element.count : undefined}
        data-rank={targets[element.owner]}
        data-quality={targetQualities[element.owner]}
        style:color={`var(--scene-${element.tone})`}
        opacity={element.opacity ?? 1}
        role="button"
        tabindex="0"
        data-symbol={element.owner}
        aria-label={(element.kind === 'text'
          ? `Select ${element.text}`
          : `Select ${element.label ?? 'mathematical operator'}`) +
          (element.kind === 'pending-shift' ? `, ${element.count} decimal places` : '') +
          (targets[element.owner] !== undefined ? `, target rank ${targets[element.owner]}` : '')}
        onclick={(event) => select(event, element)}
        onkeydown={(event) => key(event, element)}
      >
        {@render shape(element)}
      </g>
    {:else}
      <g
        data-scene-id={element.id}
        style:color={`var(--scene-${element.tone})`}
        opacity={element.opacity ?? 1}
      >
        {#if element.label && element.kind === 'text' && !element.owner && element.label !== element.text}<title
            >{element.label}</title
          >{/if}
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

  svg.fit {
    max-width: 100%;
    height: auto;
  }

  text {
    fill: currentColor;
    font-family: 'STIX Two Text', Georgia, serif;
  }

  .ui-text {
    font-family: 'Inter Variable', sans-serif;
  }

  line,
  path {
    stroke: currentColor;
    fill: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  path.filled,
  .geometry:not([fill]) {
    fill: currentColor;
  }

  .symbol {
    cursor: pointer;
    outline: none;
    touch-action: none;
    user-select: none;
  }

  .symbol-hit {
    fill: transparent;
  }

  .pending-chip {
    fill: var(--accent-soft);
    stroke: var(--accent-stroke);
    stroke-width: 0.8;
  }

  .symbol:hover .pending-chip,
  .symbol:focus-visible .pending-chip,
  .symbol.active .pending-chip {
    stroke: var(--accent);
    stroke-width: 1.3;
  }

  .line-hit {
    stroke: transparent;
  }

  .symbol:hover .symbol-hit,
  .symbol:focus-visible .symbol-hit,
  .symbol.active .symbol-hit {
    fill: var(--accent-soft);
  }

  .symbol:hover > line:not(.line-hit),
  .symbol.active > line:not(.line-hit) {
    stroke: var(--accent);
  }

  .symbol.target .symbol-hit,
  .symbol.target .line-hit {
    stroke: var(--warning);
    stroke-dasharray: 2 2;
  }

  .symbol.target[data-rank='1'] .symbol-hit,
  .symbol.target[data-rank='1'] .line-hit {
    stroke: var(--success);
    stroke-dasharray: none;
  }

  .symbol.target[data-quality='moderate'] .symbol-hit {
    stroke: var(--warning);
    stroke-dasharray: 4 2;
  }

  .symbol.target[data-quality='low'] .symbol-hit {
    stroke: var(--faint);
    stroke-dasharray: 1 3;
  }

  .symbol.destination .symbol-hit {
    fill: var(--accent-soft);
  }

  .symbol.active text {
    fill: var(--accent);
  }
</style>
