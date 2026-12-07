<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import EmbeddedStudio from './EmbeddedStudio.svelte';
  import { receiveEmbed } from './receive';
  import type { EmbedDefinition } from './definition';
  import './embed.css';

  let definition = $state.raw<EmbedDefinition>();
  let message = $state('');
  let respond: (error?: string) => void;
  const dark = new MediaQuery('(prefers-color-scheme: dark)');

  onMount(() =>
    receiveEmbed(
      (workspace, response) => {
        respond = response;
        definition = workspace;
      },
      (error) => (message = error),
    ),
  );
</script>

{#if definition}
  <svelte:boundary
    onerror={(error) =>
      respond(error instanceof Error ? error.message : 'The workspace could not be initialized.')}
  >
    <EmbeddedStudio {definition} ready={() => respond()} />
    {#snippet failed()}
      <div class="studio embedded embed-status" class:dark={dark.current}>
        <StatusMessage {message} kind="error" assertive />
      </div>
    {/snippet}
  </svelte:boundary>
{:else}
  <div class="studio embedded embed-status" class:dark={dark.current}>
    <StatusMessage
      message={message || 'Waiting for workspace instructions…'}
      kind={message ? 'error' : 'neutral'}
    />
  </div>
{/if}
