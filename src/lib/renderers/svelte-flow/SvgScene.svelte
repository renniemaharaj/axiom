<script lang="ts">
  import ScenePrimitive from './ScenePrimitive.svelte';
  import './scene.css';
  import type { Primitive, Scene } from '../../engine/scene/model';

  const {
    scene,
    selected,
    selections = [],
    targets = {},
    targetQualities = {},
    activeTarget,
    onSymbol,
    symbolLabels,
    onNavigate,
    featureKeys,
    activeFeatures = [],
    decorative = false,
    fit = false,
  }: {
    scene: Scene;
    selected?: string | undefined;
    selections?: string[];
    targets?: Record<string, number>;
    targetQualities?: Record<string, 'high' | 'moderate' | 'low'>;
    activeTarget?: string | undefined;
    symbolLabels?: ReadonlyMap<string, string> | undefined;
    onSymbol?: ((id: string, event: MouseEvent | KeyboardEvent) => void) | undefined;
    onNavigate?: ((event: KeyboardEvent, id: string) => void) | undefined;
    featureKeys?: ReadonlyMap<string, readonly string[]> | undefined;
    activeFeatures?: readonly string[] | undefined;
    decorative?: boolean;
    fit?: boolean;
  } = $props();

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

<svg
  class="svg-scene"
  class:fit
  width={scene.width}
  height={scene.height}
  viewBox={`0 0 ${scene.width} ${scene.height}`}
  aria-hidden={decorative || undefined}
  role="group"
  aria-label={onSymbol ? 'Interactive mathematical notation' : 'Spatial representation'}
>
  {#each scene.elements as element (element.id)}
    {@const features = element.features ?? (element.owner ? featureKeys?.get(element.owner) : undefined)}
    {@const featured = features?.some((feature) => activeFeatures.includes(feature))}
    {#if element.owner && onSymbol && (!symbolLabels || symbolLabels.has(element.owner))}
      <g
        class="nodrag symbol"
        class:active={selected === element.owner || selections.includes(element.owner)}
        class:target={targets[element.owner] !== undefined}
        class:destination={activeTarget === element.owner}
        data-pending-shift={element.kind === 'pending-shift' ? element.direction : undefined}
        data-shift-count={element.kind === 'pending-shift' ? element.count : undefined}
        data-rank={targets[element.owner]}
        data-quality={targetQualities[element.owner]}
        style:color={featured ? 'var(--accent-ink)' : `var(--scene-${element.tone})`}
        opacity={element.opacity ?? 1}
        role="button"
        tabindex="0"
        data-symbol={element.owner}
        data-geometry-feature={features?.join(' ')}
        data-feature-active={featured || undefined}
        aria-label={symbolLabels?.get(element.owner) ??
          (element.kind === 'text'
            ? `Select ${element.text}`
            : `Select ${element.label ?? 'mathematical operator'}`) +
            (element.kind === 'pending-shift' ? `, ${element.count} decimal places` : '') +
            (targets[element.owner] !== undefined ? `, target rank ${targets[element.owner]}` : '')}
        onclick={(event) => select(event, element)}
        onkeydown={(event) => key(event, element)}
      >
        <ScenePrimitive {element} interactive={!!onSymbol} />
      </g>
    {:else}
      <g
        data-scene-id={element.id}
        data-geometry-feature={features?.join(' ')}
        data-feature-active={featured || undefined}
        style:color={featured ? 'var(--accent-ink)' : `var(--scene-${element.tone})`}
        opacity={element.opacity ?? 1}
      >
        {#if element.label && element.kind === 'text' && !element.owner && element.label !== element.text}<title
            >{element.label}</title
          >{/if}
        <ScenePrimitive {element} interactive={!!onSymbol} />
      </g>
    {/if}
  {/each}
</svg>
