<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { ExternalLink, Sigma } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import StudioLayout from '../studio/StudioLayout.svelte';
  import { provideStudio } from '../studio/studio.svelte';
  import type { EmbedDefinition } from './definition';
  import { openInAxiom } from './transfer';
  import { observeEmbed } from './visibility.svelte';

  const { definition, ready }: { definition: EmbedDefinition; ready: () => void } = $props();
  const studio = provideStudio(untrack(() => definition));
  const settings = $derived(definition.settings);
  const { playback, layout } = studio;
  let root: HTMLDivElement;
  let message = $state('');
  let cancelTransfer: (() => void) | undefined;

  onMount(() => {
    if (settings.playback.initialTime !== undefined) playback.seek(settings.playback.initialTime);
    else if (playback.previewing && playback.time > playback.duration) playback.seek(playback.duration);

    const stopObservation = observeEmbed(studio, root);
    const theme = matchMedia('(prefers-color-scheme: dark)');
    function applyTheme(event: MediaQueryListEvent) {
      layout.dark = event.matches;
    }
    if (settings.presentation.theme === 'system') theme.addEventListener('change', applyTheme);
    ready();

    return () => {
      theme.removeEventListener('change', applyTheme);
      stopObservation();
      cancelTransfer?.();
    };
  });

  function openWorkspace() {
    cancelTransfer?.();
    message = '';
    cancelTransfer = openInAxiom(studio.document.workspaceSnapshot(), (error) => (message = error));
  }
</script>

<svelte:window onkeydown={layout.shortcut} />
<div bind:this={root} class="embed-root" class:offscreen={!playback.visible}>
  <StudioLayout>
    {#snippet header()}
      {#if settings.interface.toolbar}
        <header class="embed-bar">
          <Sigma size={18} aria-hidden="true" />
          <strong>{studio.document.project.name}</strong>
        </header>
      {/if}
    {/snippet}
    {#snippet footer()}
      {#if (settings.interface.transport && !settings.interface.timeline) || settings.interface.open}
        <div class="embed-bar embed-controls">
          {#if settings.interface.transport && !settings.interface.timeline}
            {#await import('../studio/timeline/TimelineTransport.svelte') then { default: TimelineTransport }}
              <TimelineTransport />
            {/await}
          {/if}
          {#if settings.interface.open}
            <IconButton icon={ExternalLink} label="Open in Axiom" onclick={openWorkspace} />
          {/if}
        </div>
      {/if}
      <StatusMessage {message} kind="error" />
      {#if layout.editPanel}
        {#await import('../studio/StudioEditorDialog.svelte') then { default: StudioEditorDialog }}
          <StudioEditorDialog />
        {/await}
      {/if}
    {/snippet}
  </StudioLayout>
</div>
