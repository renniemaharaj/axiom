<script lang="ts">
  import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-svelte';
  import { tick } from 'svelte';
  import Button from '../components/ui/Button.svelte';
  import Input from '../components/ui/Input.svelte';
  import ScrollArea from '../components/ui/ScrollArea.svelte';
  import EmptyState from '../components/ui/EmptyState.svelte';
  import IconButton from '../components/IconButton.svelte';
  import { allReferences } from '../workspace/references/registry';
  import { indexReferences, matchesReference } from '../workspace/references/search';
  import { progression } from '../workspace/references/progression';
  import ReferenceCategories from './ReferenceCategories.svelte';
  import { referenceIcon } from './reference-icons';
  import { getStudio } from './studio.svelte';

  const { references, layout } = getStudio();
  const index = indexReferences(allReferences());
  const categories = ['All', ...new Set(progression.map((group) => group.category))];
  const pageSize = 5;
  let category = $state('All');
  let query = $state('');
  let page = $state(0);
  let search = $state<HTMLElement>();
  const matches = $derived(
    index.filter(
      ({ definition, terms }) =>
        (category === 'All' || definition.category.includes(category)) && matchesReference(terms, query),
    ),
  );
  const pages = $derived(Math.ceil(matches.length / pageSize));
  const visiblePages = $derived(
    Array.from(
      { length: Math.min(3, pages) },
      (_, index) => Math.max(0, Math.min(page - 1, pages - 3)) + index,
    ),
  );
  const shown = $derived(matches.slice(page * pageSize, (page + 1) * pageSize));

  $effect.pre(() => {
    void [query, category];
    page = 0;
  });

  $effect(() => {
    if (!layout.referenceSearchRequest) return;
    const topic = layout.referenceSearchTopic;
    if (topic) {
      category = categories.includes(topic) ? topic : 'All';
      query = categories.includes(topic) ? '' : topic;
    }
    void tick().then(() => search?.querySelector('input')?.focus());
  });
</script>

<section
  class="reference-library-pane"
  class:expanded={layout.referencesOpen}
  aria-label="Reference library"
>
  <Button
    class="reference-library-heading"
    aria-expanded={layout.referencesOpen}
    onclick={() => (layout.referencesOpen = !layout.referencesOpen)}
  >
    <BookOpen size={19} /> <span>References</span>
    <ChevronDown size={14} class={layout.referencesOpen ? '' : 'rotated'} />
  </Button>
  {#if layout.referencesOpen}
    <div class="reference-search" bind:this={search}>
      <Search size={15} aria-hidden="true" />
      <Input
        aria-label="Search references"
        type="search"
        placeholder="Search references…"
        bind:value={query}
      />
      {#if query}
        <IconButton
          icon={X}
          label="Clear search"
          onclick={() => {
            query = '';
            search?.querySelector('input')?.focus();
          }}
        />
      {:else}
        <kbd>{navigator.platform.includes('Mac') ? '⌘ K' : 'Ctrl K'}</kbd>
      {/if}
    </div>
    <ReferenceCategories {categories} bind:category />
    {#key page}
      <ScrollArea class="reference-results" aria-label="Reference results">
        {#each shown as { definition } (definition.id)}
          {@const Icon = referenceIcon(definition)}
          <Button
            class="reference-result"
            aria-label={definition.title}
            aria-current={references.selectedId === definition.id ? 'true' : undefined}
            title={definition.description}
            onclick={() => references.openFromContext(definition.id)}
          >
            <span class="reference-result-icon"><Icon size={17} /></span>
            <span class="reference-result-copy"
              ><strong>{definition.title}</strong><small>{definition.description}</small></span
            >
            <ChevronRight size={14} />
          </Button>
        {:else}
          <EmptyState message="No matching references." />
          {#if category !== 'All'}
            <Button onclick={() => (category = 'All')}>Search all topics</Button>
          {/if}
        {/each}
      </ScrollArea>
    {/key}
    <div class="reference-pagination">
      <span aria-live="polite">
        {#if matches.length}
          {page * pageSize + 1}–{Math.min((page + 1) * pageSize, matches.length)} of {matches.length} results
        {:else}
          0 results
        {/if}
      </span>
      {#if pages > 1}
        <IconButton
          icon={ChevronLeft}
          label="Previous reference page"
          disabled={page === 0}
          onclick={() => page--}
        />
        {#each visiblePages as index (index)}
          <Button
            class="reference-page-button"
            aria-current={page === index ? 'page' : undefined}
            aria-label={'Reference page ' + (index + 1)}
            onclick={() => (page = index)}
          >
            {index + 1}
          </Button>
        {/each}
        <IconButton
          icon={ChevronRight}
          label="Next reference page"
          disabled={page >= pages - 1}
          onclick={() => page++}
        />
      {/if}
    </div>
  {/if}
</section>
