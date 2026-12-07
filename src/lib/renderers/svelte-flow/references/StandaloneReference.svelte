<script lang="ts">
  import { getContext, untrack } from 'svelte';
  import type { ReferenceOptions } from '../../../workspace/references/model';
  import type { ReferenceItem } from '../../../workspace/project';
  import { referenceById } from '../../../workspace/references/registry';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import ReferenceContent from './ReferenceContent.svelte';
  import { referenceInteraction, type ReferenceInteraction } from './interaction';

  import { useCanvasAccess } from '../canvas-access';
  const access = useCanvasAccess();
  const { item }: { item: ReferenceItem } = $props();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const session = untrack(() => commands?.explore?.(item.id));
  const definition = $derived(referenceById(item.reference));
  const parent = $derived(item.parentId ? commands?.find(item.parentId) : undefined);
</script>

{#if definition}
  <ReferenceContent
    {definition}
    {session}
    context={{ parent, options: item.options ?? {} }}
    onOptions={access.edit
      ? (patch: ReferenceOptions) => commands?.setOptions(item.id, item.reference, patch)
      : undefined}
  />
{:else}
  <StatusMessage message="This reference is unavailable in this version of Axiom." />
{/if}
