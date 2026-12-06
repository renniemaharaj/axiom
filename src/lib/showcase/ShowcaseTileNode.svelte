<script lang="ts">
  import { Position, type NodeProps } from '@xyflow/svelte';
  import { FunctionSquare } from 'lucide-svelte';
  import { parse } from '../engine/mathematics/expression';
  import TileSurface from '../renderers/svelte-flow/TileSurface.svelte';
  import TileHeader from '../renderers/svelte-flow/TileHeader.svelte';
  import NodeConnector from '../renderers/svelte-flow/NodeConnector.svelte';
  import ExpressionNotation from '../renderers/svelte-flow/ExpressionNotation.svelte';

  const { id, selected }: NodeProps = $props();
</script>

<TileSurface {id} kind="expression" {selected} experimental={false}>
  <TileHeader title="Area of a rectangle">
    {#snippet icon()}<FunctionSquare size={16} />{/snippet}
  </TileHeader>
  <div class="node-body">
    <ExpressionNotation expression={parse('A=w*h')} layout="display" role="display" fit />
  </div>
  <div class="node-footer type-math-result">12 cm²</div>
</TileSurface>
<NodeConnector type="target" position={Position.Left} aria-label="Connect dimensions" />
<NodeConnector type="source" position={Position.Right} aria-label="Connect area" />
