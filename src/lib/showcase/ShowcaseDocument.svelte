<script lang="ts">
  import { BookOpen, Layers3 } from 'lucide-svelte';
  import Button from '../components/ui/Button.svelte';
  import ReferenceArticle from '../renderers/svelte-flow/references/ReferenceArticle.svelte';
  import ReferenceContent from '../renderers/svelte-flow/references/ReferenceContent.svelte';
  import type { ReferenceSession } from '../renderers/svelte-flow/references/interaction';
  import TileHeader from '../renderers/svelte-flow/TileHeader.svelte';
  import TileSurface from '../renderers/svelte-flow/TileSurface.svelte';
  import { referenceById } from '../workspace/references/registry';
  import type { ReferenceOptions } from '../workspace/references/model';

  const lesson = referenceById('parity');
  const session = $state<ReferenceSession>({ section: 'experiment', completed: 0 });
  let options = $state<ReferenceOptions>({});
  let document = $state(true);
</script>

<p class="type-description">
  Predict what adding a pair will change. Show the comparison, then switch presentations with the result
  open.
</p>
{#snippet content()}
  {#if lesson}
    <ReferenceContent
      definition={lesson}
      context={{ options }}
      {session}
      onOptions={(patch: ReferenceOptions) => (options = { ...options, ...patch })}
    />
  {/if}
{/snippet}
{#if lesson}
  {#if document}
    <ReferenceArticle title={lesson.title} category={lesson.category[0]}>
      {#snippet actions()}<Button tone="text" onclick={() => (document = false)}
          ><Layers3 size={15} /> Preview tile</Button
        >{/snippet}
      {@render content()}
    </ReferenceArticle>
  {:else}
    <Button tone="text" onclick={() => (document = true)}><BookOpen size={15} /> Read as document</Button
    >
    <TileSurface id="showcase-lesson" kind="reference" width={440} selected={false} experimental={false}>
      <TileHeader title={lesson.title}>{#snippet icon()}<BookOpen size={15} />{/snippet}</TileHeader>
      {@render content()}
    </TileSurface>
  {/if}
{/if}
