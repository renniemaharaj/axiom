<script lang="ts">
  import {
    ChevronDown,
    ChevronsDownUp,
    ChevronsUpDown,
    Layers3,
    PanelLeftClose,
    Plus,
  } from 'lucide-svelte';
  import IconButton from '../components/IconButton.svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import Button from '../components/ui/Button.svelte';
  import PanelHeading from '../components/ui/PanelHeading.svelte';
  import ScrollArea from '../components/ui/ScrollArea.svelte';
  import { progression, recapId, recapTitle } from '../workspace/references/progression';
  import { getStudio } from './studio.svelte';
  import { spatialTools } from './studio-tools';
  import ProgressionTools from './ProgressionTools.svelte';

  const studio = getStudio();
  const expanded = $state<Record<string, boolean>>({ numbers: true });

  function setAllExpanded(value: boolean) {
    for (const group of progression) expanded[group.id] = value;
  }
</script>

<section class="progression-pane" aria-label="Mathematical Progression">
  <PanelHeading title="Mathematical Progression">
    {#snippet leading()}<Layers3 size={20} />{/snippet}
    {#if studio.embed?.settings.interface.toolbar ?? true}
      <IconButton
        icon={PanelLeftClose}
        label="Collapse workspace panel"
        onclick={() => (studio.layout.leftOpen = false)}
      />
    {/if}
  </PanelHeading>
  <div class="progression-summary">
    <p class="progression-description">A structured path from the foundations upward.</p>
    <ActionGroup label="Mathematical progression sections">
      <IconButton icon={ChevronsDownUp} label="Collapse all" onclick={() => setAllExpanded(false)} />
      <IconButton icon={ChevronsUpDown} label="Expand all" onclick={() => setAllExpanded(true)} />
    </ActionGroup>
  </div>
  <ScrollArea class="progression-scroll">
    {#each progression as group, index (group.id)}
      <Button
        class={['progression-group', expanded[group.id] && 'expanded'].filter(Boolean).join(' ')}
        aria-expanded={expanded[group.id] ?? false}
        onclick={() => (expanded[group.id] = !expanded[group.id])}
      >
        <span class="progression-index">{index + 1}</span>
        <span>{group.title}</span>
        <ChevronDown size={14} class={expanded[group.id] ? 'rotated' : ''} />
      </Button>
      {#if expanded[group.id]}
        <ol class="progression-topics">
          {#each [...group.topics, { reference: recapId(group.id), title: recapTitle, tools: undefined, geometry: false }] as topic, topicIndex (topic.title)}
            {@const shortcut =
              topic.reference && topic.tools?.length === 1
                ? spatialTools.find((tool) => tool.kind === topic.tools?.[0])
                : undefined}
            <li>
              <Button
                class="progression-topic"
                aria-current={studio.references.selectedId === topic.reference ? 'true' : undefined}
                onclick={() => studio.references.open(topic.reference)}
              >
                <strong>{index + 1}.{topicIndex + 1}</strong> <span>{topic.title}</span>
              </Button>
              {#if studio.canEdit && shortcut}
                <span class="progression-create">
                  <IconButton
                    compact
                    icon={Plus}
                    size={13}
                    label={'Create ' + shortcut.name}
                    onclick={() => studio.spatial.addSpatial(shortcut)}
                  />
                </span>
              {:else if studio.canEdit && (topic.tools?.length || topic.geometry)}
                <div class="progression-tools"><ProgressionTools {topic} /></div>
              {/if}
            </li>
          {/each}
        </ol>
      {/if}
    {/each}
  </ScrollArea>
</section>
