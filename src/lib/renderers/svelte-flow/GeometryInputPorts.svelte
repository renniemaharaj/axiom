<script lang="ts">
  import NodeConnector from './NodeConnector.svelte';
  import { Position } from '@xyflow/svelte';
  import { parse } from '../../engine/mathematics/expression';
  import type { GeometryProjection } from '../../engine/geometry/geometry';
  import { geometryInput, type InputPort } from '../../workspace/signals';
  import ExpressionNotation from './ExpressionNotation.svelte';

  const {
    geometry,
    connected,
  }: {
    geometry: GeometryProjection;
    connected: Map<string, InputPort>;
  } = $props();
</script>

{#each geometry.definition.fields as field, index (field.key)}
  {@const port = connected.get(geometryInput(field.key))}
  <div
    class="dimension-port"
    style:top={((index + 1) / (geometry.definition.fields.length + 1)) * 100 + '%'}
    data-state={port?.state}
  >
    <NodeConnector
      id={geometryInput(field.key)}
      type="target"
      position={Position.Left}
      class="geometry-input"
      isConnectable={!port}
      aria-label={'Connect ' + field.label}
      title={port?.detail ?? 'Connect ' + field.label}
    />
    <span aria-hidden="true"
      ><ExpressionNotation
        expression={parse(geometry.state.symbols?.[field.key] ?? field.key)}
        role="connector"
      /></span
    >
  </div>
{/each}
