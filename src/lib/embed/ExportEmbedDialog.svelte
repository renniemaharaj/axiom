<script lang="ts">
  import { Copy } from 'lucide-svelte';
  import Dialog from '../components/ui/Dialog.svelte';
  import Button from '../components/ui/Button.svelte';
  import IconButton from '../components/IconButton.svelte';
  import Tabs from '../components/ui/Tabs.svelte';
  import StatusMessage from '../components/ui/StatusMessage.svelte';
  import { getStudio } from '../studio/studio.svelte';
  import EmbedPreview from './EmbedPreview.svelte';
  import EmbedSettings from './EmbedSettings.svelte';
  import { embedDefaults, type EmbedDefinition } from './definition';
  import { embedHtml, embedUrl } from './host';
  import './embed-export.css';

  let { open = $bindable() }: { open: boolean } = $props();
  const studio = getStudio();
  const { playback, selection } = studio;
  const defaults = embedDefaults();
  defaults.presentation.theme = studio.layout.dark ? 'dark' : 'light';
  defaults.playback = {
    ...defaults.playback,
    speed: playback.speed,
    mode: playback.mode,
    scope: playback.scope,
    focusedExpression: selection.focusedExpression,
    participants: $state.snapshot(playback.participants),
    easing: playback.easing,
    stepDuration: playback.stepDuration,
    explanations: playback.explanations,
  };
  const definition = $state<EmbedDefinition>({
    version: 1,
    workspace: studio.document.workspaceSnapshot(),
    settings: defaults,
  });
  const runtime = new URL('/embed', location.origin).href;
  const instructions = $derived(JSON.stringify(definition));
  const url = $derived(embedUrl(runtime, instructions));
  const formats = [
    { id: 'html', label: 'Embed HTML' },
    { id: 'url', label: 'Embed URL' },
    { id: 'json', label: 'Workspace instructions' },
  ] as const;

  let selected = $state<(typeof formats)[number]['id']>('html');
  let result = $state('');
  let error = $state(false);
  let output = $state<HTMLTextAreaElement>();

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      error = false;
      result = label + ' copied.';
    } catch {
      error = true;
      result = 'Clipboard access is unavailable. Copy the selected text.';
      output?.focus();
      output?.select();
    }
  }
</script>

<Dialog title="Export embed" bind:open class="embed-export">
  {#snippet children(close)}
    <Tabs label="Export format" options={formats} bind:selected>
      {#snippet children(format)}
        {@const label = formats.find(({ id }) => id === format)?.label ?? ''}
        {@const value =
          format === 'html'
            ? embedHtml(runtime, definition, instructions)
            : format === 'url'
              ? url
              : JSON.stringify(definition, null, 2)}
        {#if value}
          <div class="embed-output">
            <textarea
              bind:this={output}
              class="embed-code"
              aria-label={label + ' output'}
              readonly
              {value}
              rows="8"
            ></textarea>
            <IconButton icon={Copy} label={'Copy ' + label} onclick={() => copy(value, label)} />
          </div>
        {:else}
          <StatusMessage
            message="This workspace exceeds the URL size limit. Use Embed HTML to initialize it with a script."
          />
        {/if}
      {/snippet}
    </Tabs>
    <StatusMessage message={result} kind={error ? 'error' : 'valid'} />
    <div class="embed-export-body">
      <section aria-label="Configuration">
        <EmbedSettings {definition} />
      </section>
      <section aria-label="Preview">
        <EmbedPreview {runtime} {instructions} presentation={definition.settings.presentation} />
      </section>
    </div>
    <div class="panel-actions"><Button onclick={close}>Done</Button></div>
  {/snippet}
</Dialog>
