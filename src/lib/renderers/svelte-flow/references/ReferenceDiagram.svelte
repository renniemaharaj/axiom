<script lang="ts">
  import type { Scene } from '../../../engine/scene/model';
  import SvgScene from '../SvgScene.svelte';

  const { scene, label }: { scene: Scene; label: string } = $props();
</script>

<figure class="reference-diagram" role="img" aria-label={label}>
  <SvgScene {scene} decorative />
</figure>
