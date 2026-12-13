<script lang="ts">
  import WorkpadEditor from '../renderers/svelte-flow/learning/WorkpadEditor.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import { BookOpen, ChevronRight } from 'lucide-svelte';
  import Button from '../components/ui/Button.svelte';
  import type { ReferenceItem } from '../workspace/project';
  import { allReferences, referenceById } from '../workspace/references/registry';
  import { referenceIcon } from './reference-icons';
  import { getStudio } from './studio.svelte';

  const { item }: { item: ReferenceItem } = $props();
  const { references, layout, canvases } = getStudio();
  const pad = $derived(references.explore(item.id).activePad);
  const definition = $derived(referenceById(item.reference));
  const quickLinks = $derived(
    [
      ...new Set([
        item.reference,
        ...(definition?.related ??
          allReferences()
            .filter((entry) => entry.category[0] === definition?.category[0])
            .map((entry) => entry.id)),
      ]),
    ]
      .slice(0, 6)
      .flatMap((id) => referenceById(id) ?? []),
  );
</script>

{#if definition}
  {@const Icon = referenceIcon(definition)}
  <div class="inspector-object reference-inspector-identity">
    <span class="inspector-object-icon"><Icon size={22} /></span>
    <div>
      <h3>{definition.title}</h3>
      <div class="object-type">Mathematical reference</div>
    </div>
  </div>
  {#if pad}<InspectorSection title="Expression editor"
      >{#key pad.id}<WorkpadEditor {pad} />{/key}</InspectorSection
    >{/if}
  <section class="inspector-section reference-details">
    <h3>About this reference</h3>
    <p>{definition.description}</p>
    {#if canvases.eligibleDocument?.id === item.id && !canvases.documentReference}
      <Button tone="text" onclick={() => canvases.setPresentation('document')}>
        <BookOpen size={15} /> Read as document
      </Button>
    {/if}
  </section>
  <nav class="inspector-section reference-details" aria-label="Reference quick links">
    <h3>Quick links</h3>
    {#each quickLinks as entry (entry.id)}
      {@const LinkIcon = referenceIcon(entry)}
      <Button class="reference-quick-link" onclick={() => references.openFromContext(entry.id)}>
        <LinkIcon size={16} /> <span>{entry.title}</span>
        <ChevronRight size={14} />
      </Button>
    {/each}
  </nav>
  <section class="inspector-section reference-details">
    <h3>Related</h3>
    <div class="reference-topics">
      {#each definition.topics ?? definition.category as topic (topic)}
        <Button tone="secondary" onclick={() => layout.focusReferenceSearch(topic)}>{topic}</Button>
      {/each}
    </div>
  </section>
{:else}
  <InspectorSection title={item.name}>
    <p>This reference is unavailable.</p>
  </InspectorSection>
{/if}
