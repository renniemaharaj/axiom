<script lang="ts">
  import { tick } from 'svelte';
  import { ArrowLeft } from 'lucide-svelte';
  import Button from '../../../components/ui/Button.svelte';
  import StatusMessage from '../../../components/ui/StatusMessage.svelte';
  import { format } from '../../../engine/mathematics/expression';
  import type {
    ReferenceContext,
    ReferenceDefinition,
    ReferenceOptions,
    TableSelection,
  } from '../../../workspace/references/model';
  import { referenceById } from '../../../workspace/references/registry';
  import ExpressionNotation from '../ExpressionNotation.svelte';
  import type { InputChange } from '../../../components/ui/callbacks';
  import Checkbox from '../../../components/ui/Checkbox.svelte';
  import ReferenceInteractiveTable from './ReferenceInteractiveTable.svelte';
  import ReferenceDiagram from './ReferenceDiagram.svelte';
  import ReferenceNumbers from './ReferenceNumbers.svelte';
  import ReferenceSequence from './ReferenceSequence.svelte';

  const {
    definition,
    context,
    onOptions,
  }: {
    definition: ReferenceDefinition;
    context: ReferenceContext;
    onOptions?: ((patch: ReferenceOptions) => void) | undefined;
  } = $props();

  let description: HTMLParagraphElement;
  let related = $state<string | undefined>();
  const active = $derived((related && referenceById(related)) || definition);
  const assessment = $derived(context.parent && active.applicability?.(context.parent));
  let relatedOptions = $state<Record<string, ReferenceOptions>>({});
  const options = $derived(relatedOptions[active.id] ?? (related ? {} : context.options));
  const blocks = $derived(
    assessment && assessment.state !== 'applies' ? [] : active.content({ ...context, options }),
  );
  async function navigate(id?: string) {
    related = id;
    await tick();
    description.focus();
  }

  function changeOptions(patch: ReferenceOptions) {
    if (related || !onOptions)
      relatedOptions = { ...relatedOptions, [active.id]: { ...options, ...patch } };
    else onOptions(patch);
  }
</script>

<div class="reference-content nodrag nopan nowheel">
  {#if related}
    <Button onclick={() => navigate()}><ArrowLeft size={14} /> {definition.title}</Button>
    <h3>{active.title}</h3>
  {/if}
  <p class="reference-description" tabindex="-1" bind:this={description}>{active.description}</p>
  {#if assessment?.reason}
    <StatusMessage
      message={assessment.reason}
      kind={assessment.state === 'unavailable' ? 'unverified' : 'neutral'}
    />
  {/if}
  {#key active.id}
    {#each blocks as block, index (`${index}:${block.kind}`)}
      {#if block.kind === 'text'}
        <p>{block.text}</p>
      {:else if block.kind === 'formula'}
        <div class="reference-formula">
          {#if block.label}<span>{block.label}</span>{/if}
          <div role="math" aria-label={format(block.expression)}>
            <ExpressionNotation expression={block.expression} />
          </div>
        </div>
      {:else if block.kind === 'list'}
        <section class="reference-list">
          {#if block.title}<h4>{block.title}</h4>{/if}
          <ul>
            {#each block.entries as entry, entryIndex (entryIndex)}
              <li>{entry}</li>
            {/each}
          </ul>
        </section>
      {:else if block.kind === 'table'}
        <div class="reference-table-scroll">
          <table aria-label={block.label}>
            <caption>{block.label}</caption>
            <thead>
              <tr>
                {#each block.headings as heading (heading)}
                  <th scope="col">{heading}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each block.rows as row, rowIndex (rowIndex)}
                <tr>
                  {#each row as cell, cellIndex (cellIndex)}
                    {#if cellIndex === 0}
                      <th scope="row">
                        {#if block.rowTones?.[rowIndex]}
                          <span
                            class="reference-swatch"
                            style:background={`var(--scene-${block.rowTones[rowIndex]})`}
                          ></span>
                        {/if}
                        {cell}
                      </th>
                    {:else}
                      <td>{cell}</td>
                    {/if}
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else if block.kind === 'diagram'}
        <ReferenceDiagram scene={block.scene} label={block.label} />
      {:else if block.kind === 'numbers'}
        <ReferenceNumbers fields={block.fields} {options} onOptions={changeOptions} />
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
      {:else}
        <nav class="reference-related" aria-label="Related references">
          {#each block.ids as id (id)}
            {@const target = referenceById(id)}
            {#if target && target.id !== active.id}
              <Button onclick={() => navigate(id)}>{target.title}</Button>
            {/if}
          {/each}
        </nav>
      {/if}
    {/each}
  {/key}
</div>
