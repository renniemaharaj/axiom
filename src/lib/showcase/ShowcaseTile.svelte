<script lang="ts">
  import { SvelteFlow, type Node } from '@xyflow/svelte';
  import ShowcaseTileNode from './ShowcaseTileNode.svelte';

  const nodeTypes = { example: ShowcaseTileNode };
  let nodes = $state.raw<Node[]>([
    { id: 'showcase', type: 'example', position: { x: 0, y: 0 }, data: {} },
  ]);
</script>

<div class="canvas showcase-canvas">
  <SvelteFlow bind:nodes {nodeTypes} fitView fitViewOptions={{ maxZoom: 1 }} />
</div>
