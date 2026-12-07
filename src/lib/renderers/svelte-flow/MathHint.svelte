<script lang="ts">
  import { useCanvasAccess } from './canvas-access';
  const access = useCanvasAccess();
  import { Settings2 } from 'lucide-svelte';
  import type { Scene } from '../../engine/scene/model';

  const { tile, scene }: { tile: string; scene: Scene } = $props();
  import { positionMathHint } from './math-hint-position';
</script>

{#if access.help && scene.explanation}
  <aside
    class="math-callout"
    data-hint-for={tile}
    aria-label="Mathematical explanation"
    use:positionMathHint
  >
    {#if scene.callout}<Settings2 size={14} aria-hidden="true" />{/if}
    <div>
      {#if scene.callout}
        <strong>{scene.callout.title}</strong>
        {#if scene.callout.action}<span>{scene.callout.action}</span>{/if}
      {/if}
      <p>{scene.explanation}</p>
    </div>
  </aside>
{/if}
