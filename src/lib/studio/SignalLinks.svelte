<script lang="ts">
  import { X } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import { type VisualItem } from '../workspace/project';
  import { getStudio } from './studio.svelte';
  const { ports }: { ports: VisualItem['inputs'] } = $props();
  const studio = getStudio();
  const removeObjects = studio.objects.removeObjects;
</script>

{#each ports ?? [] as port (port.id)}
  <div class="binding-connection" data-state={port.state} title={port.detail}>
    <span>{port.detail}</span>
    <IconButton
      icon={X}
      label={'Disconnect signal · ' + port.detail}
      size={13}
      onclick={() => removeObjects([], [port.id])}
    />
  </div>
{/each}
