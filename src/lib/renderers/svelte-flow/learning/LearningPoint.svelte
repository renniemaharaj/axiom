<script lang="ts">
  import NumberStepper from '../../../components/ui/NumberStepper.svelte';
  import ReferenceDiagram from '../references/ReferenceDiagram.svelte';
  import { label, point, segment } from '../../../engine/education/diagrams';
  import { graphSampler } from '../../../engine/mathematics/graph';
  import { emptyScope } from '../../../engine/mathematics/evaluation';
  import type { Expr } from '../../../engine/mathematics/expression';
  import type { Scene } from '../../../engine/scene/model';

  let {
    x = $bindable(0),
    y = $bindable(0),
    complex = false,
    graph,
    disabled = false,
  }: {
    x?: number;
    y?: number;
    complex?: boolean;
    graph?: Expr | undefined;
    disabled?: boolean;
  } = $props();
  const curve = $derived.by(() => {
    if (!graph) return [];
    const sampler = graphSampler(graph, [], emptyScope, {});
    return Array.from({ length: 101 }, (_, index) => {
      const x = index / 10 - 5;
      const y = sampler.sample(x);
      return Number.isFinite(y) && Math.abs(y) <= 5 ? point(89 + 15 * x, 85 - 15 * y) : null;
    });
  });

  const scene = $derived<Scene>({
    width: 188,
    height: 170,
    elements: [
      ...Array.from({ length: 11 }, (_, index) =>
        segment('row-' + index, point(14, 10 + index * 15), point(164, 10 + index * 15), 'grid'),
      ),
      ...Array.from({ length: 11 }, (_, index) =>
        segment('col-' + index, point(14 + index * 15, 10), point(14 + index * 15, 160), 'grid'),
      ),
      segment('x-axis', point(14, 85), point(164, 85), 'axis'),
      segment('y-axis', point(89, 10), point(89, 160), 'axis'),
      ...(curve.length
        ? [{ id: 'curve', kind: 'path', points: curve, tone: 'guide', stroke: 2 } as const]
        : []),
      label('x-name', complex ? 'Re' : 'x', 175, 89),
      label('y-name', complex ? 'Im' : 'y', 103, 19),
      { id: 'point', kind: 'circle', tone: 'accent', x: 89 + 15 * x, y: 85 - 15 * y, radius: 4 },
    ],
  });
</script>

<div class="reference-numbers">
  <NumberStepper
    label={complex ? 'Real part' : 'x coordinate'}
    value={x}
    min={-5}
    max={5}
    {disabled}
    onChange={(value: number) => (x = value)}
  />
  <NumberStepper
    label={complex ? 'Imaginary coefficient' : 'y coordinate'}
    value={y}
    min={-5}
    max={5}
    {disabled}
    onChange={(value: number) => (y = value)}
  />
</div>
<ReferenceDiagram {scene} label={'Point at (' + x + ', ' + y + ')'} />
{#if complex}<p role="math" aria-label={'Real part ' + x + ', imaginary coefficient ' + y}>
    {x}
    {y < 0 ? '−' : '+'}
    {Math.abs(y)}i
  </p>{/if}
