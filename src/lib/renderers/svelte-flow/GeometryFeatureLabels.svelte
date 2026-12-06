<script lang="ts">
  import type { Snippet } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';
  import {
    placeFeatureAnnotations,
    type AnnotationSize,
  } from '../../engine/geometry/feature-annotation-layout';
  import type { GeometryDiagram } from '../../engine/geometry/visualization';
  import { useGeometryHighlight } from './geometry-highlight.svelte';

  let {
    diagram,
    dimensionLabel,
    overflow = $bindable(0),
  }: {
    diagram: GeometryDiagram;
    dimensionLabel: Snippet<[string, string[]?]>;
    overflow?: number;
  } = $props();

  const sizes = new SvelteMap<string, AnnotationSize>();
  const highlight = useGeometryHighlight();
  const layout = $derived(placeFeatureAnnotations(diagram.scene, diagram.labels, sizes));

  $effect(() => {
    overflow = layout.overflow;
  });

  function measure(node: HTMLElement, id: string) {
    const save = () => {
      const width = node.offsetWidth;
      const height = node.offsetHeight;
      if (!width || !height) return;
      const previous = sizes.get(id);
      if (previous?.width !== width || previous?.height !== height) {
        sizes.set(id, { width, height });
      }
    };
    const observer = new ResizeObserver(save);
    observer.observe(node);
    save();
    return { destroy: () => observer.disconnect() };
  }
</script>

<svg
  class="annotation-leaders"
  width={diagram.scene.width}
  height={diagram.scene.height + layout.overflow}
  viewBox={`0 0 ${diagram.scene.width} ${diagram.scene.height + layout.overflow}`}
  aria-hidden="true"
>
  {#each diagram.labels as marker (marker.id)}
    {@const line = layout.placed.get(marker.id)?.leader}
    {#if line}
      <g data-annotation-leader={marker.key} class:active={highlight?.active.includes(marker.key)}>
        {#if line.via}
          <path
            d={`M${line.from.x},${line.from.y} L${line.via.x},${line.via.y} L${line.to.x},${line.to.y}`}
          />
        {:else}
          <line x1={line.from.x} y1={line.from.y} x2={line.to.x} y2={line.to.y} />
        {/if}
        <circle cx={line.from.x} cy={line.from.y} r="2.6" />
      </g>
    {/if}
  {/each}
</svg>

{#each diagram.labels as marker (marker.id)}
  {@const box = layout.placed.get(marker.id)}
  <div
    class="feature-label"
    data-annotation={marker.key}
    class:positioned={!!box}
    style:left={(box?.x ?? marker.x) + 'px'}
    style:top={(box?.y ?? marker.y) + 'px'}
    use:measure={marker.id}
  >
    {@render dimensionLabel(marker.key, marker.aliases)}
  </div>
{/each}
