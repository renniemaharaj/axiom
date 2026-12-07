<script lang="ts">
  import { BookOpen, ChevronDown, Plus } from 'lucide-svelte';
  import Button from '../components/ui/Button.svelte';
  import { allReferences } from '../workspace/references/registry';
  import type { ReferenceDefinition } from '../workspace/references/model';
  import { getStudio } from './studio.svelte';

  const { references } = getStudio();
  const groups = new Map<string, ReferenceDefinition[]>();
  let open = $state(false);

  for (const definition of allReferences()) {
    const category = definition.category.join(' / ');
    const group = groups.get(category) ?? [];
    groups.set(category, [...group, definition]);
  }
</script>

<Button class="library-tool" aria-expanded={open} onclick={() => (open = !open)}>
  <BookOpen size={17} />
  <span>References</span>
  <ChevronDown size={14} class={open ? 'rotated' : ''} />
</Button>
{#if open}
  <div class="spatial-menu reference-library" aria-label="Browse references">
    {#each groups as [category, definitions] (category)}
      <details>
        <summary>{category}</summary>
        {#each definitions as definition (definition.id)}
          <Button
            class="library-tool"
            aria-label={'Create ' + definition.title}
            title={definition.description}
            onclick={() => references.pin(definition.id)}
          >
            <span>{definition.title}</span>
            <Plus size={14} class="trailing-icon" />
          </Button>
        {/each}
      </details>
    {/each}
  </div>
{/if}
