<script lang="ts">
  import StudioLayout from './lib/studio/StudioLayout.svelte';
  import { provideStudio } from './lib/studio/studio.svelte';
  const studio = provideStudio();
  const shortcut = studio.layout.shortcut;
</script>

<svelte:window onkeydown={shortcut} />
<StudioLayout />
