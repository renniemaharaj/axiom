<script lang="ts">
  import { FunctionSquare, Plus } from 'lucide-svelte';
  import Button from '../components/ui/Button.svelte';
  import GeometryIcon from '../renderers/svelte-flow/GeometryIcon.svelte';
  import { shapes } from '../engine/geometry/definitions';
  import type { Topic } from '../workspace/references/progression';
  import { spatialTools } from './studio-tools';
  import { getStudio } from './studio.svelte';

  const { topic }: { topic: Topic } = $props();
  const studio = getStudio();
  const tools = $derived(
    (topic.tools ?? []).flatMap((kind) => spatialTools.filter((tool) => tool.kind === kind)),
  );
  let geometry = $state(false);
</script>

{#if topic.tools?.includes('expression')}
  <Button class="library-tool" onclick={studio.editing.addExpression}>
    <FunctionSquare size={15} /> <span>Expression</span><Plus size={13} />
  </Button>
{/if}
{#if topic.geometry}
  <Button class="library-tool" aria-expanded={geometry} onclick={() => (geometry = !geometry)}>
    <span>Geometry</span><Plus size={13} />
  </Button>
  {#if geometry}
    <div class="spatial-menu" aria-label="Geometry shapes">
      {#each [...shapes.values()] as shape (shape.id)}
        <Button
          class="library-tool"
          aria-label={'Create ' + shape.name}
          onclick={() => studio.geometry.addGeometry(shape.id)}
        >
          <GeometryIcon shape={shape.id} size={15} /><span>{shape.name}</span>
        </Button>
      {/each}
    </div>
  {/if}
{/if}
{#each tools as tool (tool.kind)}
  <Button class="library-tool" onclick={() => studio.spatial.addSpatial(tool)}>
    <tool.icon size={15} /> <span>{tool.name}</span><Plus size={13} />
  </Button>
{/each}
