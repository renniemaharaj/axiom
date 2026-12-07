<script lang="ts">
  import type { EmbedSettings } from './definition';
  import { attachEmbed } from './host';
  import { protocol, protocolVersion } from './protocol';

  const {
    runtime,
    instructions,
    presentation,
  }: {
    runtime: string;
    instructions: string;
    presentation: EmbedSettings['presentation'];
  } = $props();
  let frame = $state<HTMLIFrameElement>();

  $effect(() => {
    return frame ? attachEmbed(frame, runtime, instructions, protocol, protocolVersion) : undefined;
  });
</script>

<iframe
  bind:this={frame}
  title="Live embed preview"
  class="embed-preview"
  style:--preview-width={presentation.responsive ? '100%' : presentation.width + 'px'}
  style:aspect-ratio={presentation.width + '/' + presentation.height}
></iframe>
