<script lang="ts">
  import GeometryIcon from '../renderers/svelte-flow/GeometryIcon.svelte';
  import { shapes } from '../engine/geometry/definitions';
  import { ChevronDown, FunctionSquare, Grid2X2, Plus, Square } from 'lucide-svelte';
  import { getStudio } from './studio.svelte';
  import { spatialTools } from './studio-tools';

  import ReferenceLibrary from './ReferenceLibrary.svelte';

  const studio = getStudio();
  const showShapes = $derived(studio.layout.showShapes);
  const showGeometry = $derived(studio.layout.showGeometry);
  const addExpression = studio.editing.addExpression;
  const addGeometry = studio.geometry.addGeometry;
  const addSpatial = studio.spatial.addSpatial;
</script>

<div class="library-section tools-section">
  <p class="section-label">CREATE</p>
  <button type="button" class="library-tool add-expression" onclick={addExpression}>
    <FunctionSquare size={17} /> <span>Expression</span><Plus size={14} class="trailing-icon" />
  </button>
  <button
    type="button"
    class="library-tool"
    aria-expanded={showGeometry}
    onclick={() => (studio.layout.showGeometry = !showGeometry)}
  >
    <Square size={17} /> <span>Geometry</span><ChevronDown
      size={14}
      class={showGeometry ? 'rotated' : ''}
    />
  </button>
  {#if showGeometry}
    <div class="spatial-menu" aria-label="Geometry shapes">
      {#each [...shapes.values()] as shape (shape.id)}
        <button
          type="button"
          class="library-tool"
          aria-label={'Create ' + shape.name}
          onclick={() => addGeometry(shape.id)}
          ><GeometryIcon shape={shape.id} size={16} /><span>{shape.name}</span></button
        >
      {/each}
    </div>
  {/if}
  {#each spatialTools.slice(0, 2) as tool (tool.kind)}
    <button type="button" class="library-tool" onclick={() => addSpatial(tool)}>
      <tool.icon size={17} /> <span>{tool.name}</span><Plus size={14} class="trailing-icon" />
    </button>
  {/each}
  <button
    type="button"
    class="library-tool more-tools"
    aria-expanded={showShapes}
    onclick={() => (studio.layout.showShapes = !showShapes)}
  >
    <Grid2X2 size={17} /> <span>More objects</span><ChevronDown
      size={14}
      class={showShapes ? 'rotated' : ''}
    />
  </button>
  {#if showShapes}
    <div class="spatial-menu">
      {#each spatialTools.slice(2) as tool (tool.kind)}
        <button type="button" class="library-tool" onclick={() => addSpatial(tool)}
          ><tool.icon size={16} /> <span>{tool.name}</span></button
        >
      {/each}
    </div>
  {/if}
  <ReferenceLibrary />
</div>
