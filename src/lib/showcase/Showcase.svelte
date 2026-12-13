<script lang="ts">
  import { Moon, Sun } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import Tabs from '../components/ui/Tabs.svelte';
  import ScrollArea from '../components/ui/ScrollArea.svelte';
  import ShowcaseDocument from './ShowcaseDocument.svelte';
  import ShowcaseControls from './ShowcaseControls.svelte';
  import ShowcaseTypography from './ShowcaseTypography.svelte';
  import ShowcaseTile from './ShowcaseTile.svelte';
  import ShowcaseReference from './ShowcaseReference.svelte';
  import './showcase.css';

  const examples = [
    { id: 'controls', label: 'Controls' },
    { id: 'typography', label: 'Typography' },
    { id: 'tile', label: 'Canvas tile' },
    { id: 'document', label: 'Document and tile' },
    { id: 'help', label: 'Reference help' },
  ] as const;

  let selected = $state<(typeof examples)[number]['id']>('controls');
  let dark = $state(false);
</script>

<main class="studio showcase" class:dark>
  <ScrollArea class="showcase-scroll">
    <header class="showcase-header">
      <h1>Component showcase</h1>
      <IconButton
        icon={dark ? Sun : Moon}
        label={dark ? 'Use light theme' : 'Use dark theme'}
        onclick={() => (dark = !dark)}
      />
    </header>
    <Tabs label="Component examples" options={examples} bind:selected>
      {#snippet children(tab)}
        {#if tab === 'controls'}
          <ShowcaseControls />
        {:else if tab === 'typography'}
          <ShowcaseTypography />
        {:else if tab === 'tile'}
          <ShowcaseTile />
        {:else if tab === 'document'}
          <ShowcaseDocument />
        {:else}
          <ShowcaseReference />
        {/if}
      {/snippet}
    </Tabs>
  </ScrollArea>
</main>
