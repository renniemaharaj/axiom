<script lang="ts">
  import { Layers3 } from 'lucide-svelte';
  import { setContext } from 'svelte';
  import Button from '../components/ui/Button.svelte';
  import { canvasAccess } from '../renderers/svelte-flow/canvas-access';
  import { referenceInteraction } from '../renderers/svelte-flow/references/interaction';
  import ReferenceArticle from '../renderers/svelte-flow/references/ReferenceArticle.svelte';
  import StandaloneReference from '../renderers/svelte-flow/references/StandaloneReference.svelte';
  import type { ReferenceItem } from '../workspace/project';
  import { referenceById } from '../workspace/references/registry';
  import { getStudio } from './studio.svelte';

  const { item }: { item: ReferenceItem } = $props();
  const studio = getStudio();
  const definition = $derived(referenceById(item.reference));
  setContext(referenceInteraction, studio.references);
  setContext(canvasAccess, {
    edit: studio.canEdit,
    move: false,
    help: studio.embed?.settings.interface.help ?? true,
    visible: () => studio.playback.visible,
  });
</script>

<ReferenceArticle title={definition?.title ?? item.name} category={definition?.category[0]}>
  {#snippet actions()}
    <Button tone="text" onclick={() => studio.canvases.setPresentation('canvas')}>
      <Layers3 size={15} /> View on canvas
    </Button>
  {/snippet}
  <StandaloneReference {item} />
</ReferenceArticle>
