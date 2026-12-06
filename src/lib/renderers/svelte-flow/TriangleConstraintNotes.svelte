<script lang="ts">
  import { triangleSideRoles } from '../../engine/geometry/triangle-annotations';
  import type { TriangleProjection } from '../../engine/geometry/triangle-projection';

  const { triangle }: { triangle: TriangleProjection } = $props();
  const roles = $derived(triangleSideRoles(triangle));
</script>

{#if roles}<p class="input-hint">{roles}</p>{/if}
{#each triangle.conflicts as conflict (conflict.key)}
  <p class="inspector-error">{conflict.reason}</p>
{/each}
