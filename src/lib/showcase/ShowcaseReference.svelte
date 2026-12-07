<script lang="ts">
  import { BookOpen } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import type { ReferenceOptions } from '../workspace/references/model';
  import { referenceById } from '../workspace/references/registry';
  import TileHeader from '../renderers/svelte-flow/TileHeader.svelte';
  import TileSurface from '../renderers/svelte-flow/TileSurface.svelte';
  import ReferenceContent from '../renderers/svelte-flow/references/ReferenceContent.svelte';
  import '../renderers/svelte-flow/references/references.css';

  const proof = referenceById('pythagoras-proof');
  let visible = $state(true);
  let options = $state<ReferenceOptions>({});
</script>

<IconButton
  icon={BookOpen}
  label={visible ? 'Hide help space' : 'Show help space'}
  active={visible}
  pressed={visible}
  onclick={() => (visible = !visible)}
/>
{#if proof && visible}
  <TileSurface id="showcase-proof" kind="help" width={360} selected={false} experimental={false}>
    <TileHeader title={proof.title}>
      {#snippet icon()}<BookOpen size={15} />{/snippet}
    </TileHeader>
    <ReferenceContent
      definition={proof}
      context={{ options }}
      onOptions={(patch: ReferenceOptions) => {
        options = { ...options, ...patch };
      }}
    />
  </TileSurface>
{/if}
