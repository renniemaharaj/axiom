<script lang="ts">
  import type { NodeProps } from '@xyflow/svelte';
  import { Check, Triangle } from 'lucide-svelte';
  import { parse } from '../engine/mathematics/expression';
  import { evaluateValue } from '../engine/mathematics/evaluation';
  import { editGeometry, newGeometry } from '../engine/geometry/state';
  import { projectGeometry, type GeometryReading } from '../engine/geometry/geometry';
  import GeometryView from '../renderers/svelte-flow/GeometryView.svelte';
  import TileSurface from '../renderers/svelte-flow/TileSurface.svelte';
  import TileHeader from '../renderers/svelte-flow/TileHeader.svelte';

  const state = editGeometry(newGeometry('triangle'), {
    kind: 'triangle',
    settings: { classification: 'right' },
    label: 'Right triangle',
  });
  const readings = new Map<string, GeometryReading>(
    [
      ['b', '3'],
      ['h', '4'],
    ].map(([key, value]) => {
      const magnitude = parse(value ?? '');
      return [
        String(key),
        {
          status: 'valid',
          result: evaluateValue(magnitude),
          measurement: { magnitude, unit: '1' },
          conditions: [],
        },
      ];
    }),
  );
  const geometry = projectGeometry(state, readings);
  const { id, selected }: NodeProps = $props();
</script>

<TileSurface {id} kind="geometry" {selected} experimental={false}>
  <TileHeader title="Right triangle">
    {#snippet icon()}<Triangle size={16} />{/snippet}
    <span class="geometry-status" data-status="determined"><Check size={14} />Fully determined</span>
  </TileHeader>
  <div class="node-body">
    <GeometryView {id} {geometry} inputs={[]} outputs={[]} playing />
  </div>
</TileSurface>
