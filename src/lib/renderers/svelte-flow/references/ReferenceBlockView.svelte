<script lang="ts">
  import PredictionView from '../learning/PredictionView.svelte';
  import IllustrationView from '../learning/IllustrationView.svelte';
  import KnowledgeWall from '../learning/KnowledgeWall.svelte';
  import Button from '../../../components/ui/Button.svelte';
  import Checkbox from '../../../components/ui/Checkbox.svelte';
  import type { InputChange } from '../../../components/ui/callbacks';
  import type {
    ReferenceBlock,
    ReferenceOptions,
    TableSelection,
  } from '../../../workspace/references/model';
  import { referenceById } from '../../../workspace/references/registry';
  import LearningReferenceBlock from '../learning/LearningReferenceBlock.svelte';
  import NumberSystems from './NumberSystems.svelte';
  import QuantityExample from './QuantityExample.svelte';
  import ReferenceInteractiveTable from './ReferenceInteractiveTable.svelte';
  import ReferenceNumbers from './ReferenceNumbers.svelte';
  import ReferenceSequence from './ReferenceSequence.svelte';

  const {
    block,
    options,
    referenceId,
    changeOptions,
    onNavigate,
  }: {
    block: ReferenceBlock;
    options: ReferenceOptions;
    referenceId: string;
    changeOptions: (patch: ReferenceOptions) => void;
    onNavigate: (id: string) => void;
  } = $props();
</script>

{#if block.kind === 'text'}
  <p>{block.text}</p>
{:else if block.kind === 'observation'}
  <aside class="reference-observation">
    <strong>Key idea</strong>
    <p>{block.text}</p>
  </aside>
{:else if block.kind === 'number-systems'}
  <NumberSystems />
{:else if block.kind === 'quantity'}
  <QuantityExample initial={block.initial} />
{:else if block.kind === 'formula' || block.kind === 'diagram' || block.kind === 'table'}
  <IllustrationView {block} {onNavigate} />
{:else if block.kind === 'prediction'}
  <PredictionView {block} {options} {changeOptions} {referenceId} {onNavigate} />
{:else if block.kind === 'checkpoint'}
  <KnowledgeWall {block} {options} {changeOptions} {onNavigate} />
{:else if block.kind === 'list'}
  <section class="reference-list">
    {#if block.title}<h4>{block.title}</h4>{/if}
    <ul>
      {#each block.entries as entry, entryIndex (entryIndex)}
        <li>{entry}</li>
      {/each}
    </ul>
  </section>
{:else if block.kind === 'numbers'}
  <ReferenceNumbers
    fields={block.fields}
    presets={block.squarePresets}
    {options}
    onOptions={changeOptions}
  />
{:else if block.kind === 'sequence'}
  <ReferenceSequence {block} />
{:else if block.kind === 'interactive-table'}
  <ReferenceInteractiveTable
    model={block.model}
    onSelect={({ row, column }: TableSelection) => changeOptions({ row, column })}
  />
{:else if block.kind === 'toggle'}
  <Checkbox
    checked={options[block.key] === true}
    onchange={(event: InputChange) => changeOptions({ [block.key]: event.currentTarget.checked })}
    >{block.label}</Checkbox
  >
{:else if block.kind === 'links'}
  <nav class="reference-related" aria-label="Related references">
    {#each block.ids as id (id)}
      {@const target = referenceById(id)}
      {#if target && target.id !== referenceId}
        <Button tone="text" onclick={() => onNavigate(id)}>{target.title}</Button>
      {/if}
    {/each}
  </nav>
{:else}
  <LearningReferenceBlock {block} {onNavigate} />
{/if}
