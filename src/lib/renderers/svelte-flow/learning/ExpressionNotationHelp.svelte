<script lang="ts">
  import { getContext } from 'svelte';
  import type { Expr } from '../../../engine/mathematics/expression';
  import { notationById, notationFor } from '../../../workspace/learning/notation';
  import { referenceInteraction, type ReferenceInteraction } from '../references/interaction';
  import { useCanvasAccess } from '../canvas-access';
  import NotationLink from './NotationLink.svelte';

  const {
    node,
    id,
    openReference,
  }: {
    node?: Expr | undefined;
    id?: string | undefined;
    openReference?: ((id: string) => void) | undefined;
  } = $props();
  const access = useCanvasAccess();
  const commands = getContext<ReferenceInteraction>(referenceInteraction);
  const entry = $derived(id ? notationById(id) : node ? notationFor(node) : undefined);
</script>

{#if entry}
  <NotationLink
    {entry}
    onNavigate={access.edit ? (openReference ?? commands?.openFromContext ?? commands?.open) : undefined}
    showName
  />
{/if}
