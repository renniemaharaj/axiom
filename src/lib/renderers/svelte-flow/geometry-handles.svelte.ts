import { tick } from 'svelte';
import { useUpdateNodeInternals } from '@xyflow/svelte';
import type { GeometryProjection } from '../../engine/geometry/geometry';
import type { DimensionField } from '../../engine/geometry/definitions';
import { geometryInputFields, type GeometryPresentation } from '../../engine/geometry/presentation';
import { geometryInput, type InputPort } from '../../workspace/signals';

export function visibleGeometryPorts(
  geometry: GeometryProjection,
  connected: ReadonlyMap<string, InputPort>,
  presentation: GeometryPresentation,
): DimensionField[] {
  const occupied = new Set(
    geometry.definition.fields
      .filter(({ key }) => connected.has(geometryInput(key)))
      .map(({ key }) => key),
  );
  return geometryInputFields(geometry, occupied, presentation);
}

export function observeGeometryHandles(
  nodeId: () => string,
  element: () => HTMLElement | undefined,
  layout: () => [width: number, height: number, tileWidth: number, outputs: string[], inputs: string[]],
): void {
  const update = useUpdateNodeInternals();
  const signature = $derived(JSON.stringify(layout()));

  $effect(() => {
    const id = nodeId();
    const body = element();
    if (!body) return;
    const observer = new ResizeObserver(() => update(id));
    observer.observe(body);
    return () => observer.disconnect();
  });

  $effect(() => {
    signature;
    const id = nodeId();
    void tick().then(() => update(id));
  });
}
