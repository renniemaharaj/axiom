<script lang="ts">
  import SelectFrame from '../components/ui/SelectFrame.svelte';
  import { BookOpen, Focus, ListChecks, ListX, Maximize2, Minimize2, Pin, PinOff } from 'lucide-svelte';
  import type { InputChange } from '../components/ui/callbacks';
  import Checkbox from '../components/ui/Checkbox.svelte';
  import IconButton from '../components/IconButton.svelte';
  import ActionGroup from '../components/ui/ActionGroup.svelte';
  import InspectorRow from '../components/inspector/InspectorRow.svelte';
  import InspectorSection from '../components/inspector/InspectorSection.svelte';
  import type { VisualItem } from '../workspace/project';
  import type { HelpPreferences } from '../workspace/references/model';
  import { referencesFor, referenceSelected } from '../workspace/references/registry';
  import { getStudio } from './studio.svelte';

  const { parent }: { parent: VisualItem } = $props();
  const studio = getStudio();
  const help = $derived(parent.item.help);
  const references = $derived(referencesFor(parent));
  const applicable = $derived(references.filter(({ assessment }) => assessment.state === 'applies'));
  const all = $derived(
    applicable.length > 0 && applicable.every((entry) => referenceSelected(parent, entry)),
  );
  const status = {
    applies: 'Applicable',
    possible: 'More information needed',
    unavailable: 'Not applicable',
  };

  function update(patch: Partial<HelpPreferences>) {
    studio.references.updateHelp(parent.item.id, patch);
  }

  function expand(id: string, expanded: boolean) {
    const current = help?.expanded ?? [];
    update({ expanded: expanded ? current.filter((key) => key !== id) : [...current, id] });
  }

  function toggleAll() {
    const selected = { ...help?.selected };
    for (const { definition } of applicable) selected[definition.id] = !all;
    update({ selected });
  }
</script>

<InspectorSection title="Help" expanded={false}>
  <div class="reference-inspector">
    <Checkbox
      checked={help?.enabled ?? false}
      onchange={(event: InputChange) => update({ enabled: event.currentTarget.checked })}
    >
      <BookOpen size={15} /> Help mode
    </Checkbox>
    <ActionGroup label="Help space actions">
      <IconButton
        icon={all ? ListX : ListChecks}
        label={all ? 'Disable all applicable references' : 'Enable all applicable references'}
        disabled={!applicable.length}
        onclick={toggleAll}
      />
      <IconButton
        icon={Focus}
        label="Fit objects and help spaces"
        onclick={() => (studio.layout.fitRequest += 1)}
      />
    </ActionGroup>
    {#each references as reference (reference.definition.id)}
      {@const { definition, assessment } = reference}
      {@const id = definition.id}
      {@const expanded = help?.expanded?.includes(id) ?? false}
      <div class="reference-inspector-entry">
        <Checkbox
          checked={referenceSelected(parent, reference)}
          onchange={(event: InputChange) =>
            update({ selected: { ...help?.selected, [id]: event.currentTarget.checked } })}
          >{definition.title}</Checkbox
        >
        <small title={assessment.reason}>{status[assessment.state]}</small>
        <ActionGroup label={definition.title + ' actions'}>
          <IconButton
            icon={expanded ? Minimize2 : Maximize2}
            size={14}
            label={(expanded ? 'Collapse ' : 'Expand ') + definition.title}
            pressed={expanded}
            onclick={() => expand(id, expanded)}
          />
          <IconButton
            icon={Pin}
            size={14}
            label={'Pin linked ' + definition.title}
            onclick={() => studio.references.pin(id, parent.item.id, true)}
          />
          <IconButton
            icon={PinOff}
            size={14}
            label={'Pin independent ' + definition.title}
            onclick={() => studio.references.pin(id, parent.item.id)}
          />
        </ActionGroup>
      </div>
    {/each}
    <InspectorRow label="Help layout">
      {#snippet children(id)}
        <SelectFrame>
          <select
            {id}
            value={help?.layout ?? 'auto'}
            onchange={(event) =>
              update({ layout: event.currentTarget.value === 'columns' ? 'columns' : 'auto' })}
          >
            <option value="auto">Automatic</option>
            <option value="columns">Side columns</option>
          </select>
        </SelectFrame>
      {/snippet}
    </InspectorRow>
    <Checkbox
      checked={help?.animate !== false}
      onchange={(event: InputChange) => update({ animate: event.currentTarget.checked })}
      >Animate help tiles</Checkbox
    >
  </div>
</InspectorSection>
