<script lang="ts">
  import { tick } from 'svelte';
  import ExpressionSource from '../../components/ExpressionSource.svelte';
  import { format } from '../../engine/mathematics/expression';
  import { actionsFor } from '../../engine/transformations/registry';
  import type { GeometryOutput, GeometryProjection } from '../../engine/geometry/geometry';
  import {
    formulaRepresentation,
    type FormulaSide,
    type GeometryFormulaAction,
  } from '../../workspace/geometry-formula';
  import ExpressionNotation from './ExpressionNotation.svelte';

  const {
    geometry,
    output,
    side,
    onAction,
    onCalculation,
    onClose,
  }: {
    geometry: GeometryProjection;
    output: GeometryOutput;
    side: FormulaSide;
    onAction: (action: GeometryFormulaAction) => string | undefined;
    onCalculation: (target?: string) => void;
    onClose: () => void;
  } = $props();

  let selection = $state('');
  let argument = $state('');
  let activeRule = $state('');
  let rewriting = $state(false);
  let draft = $state('');
  let editor = $state<HTMLTextAreaElement>();
  let error = $state('');
  let known = $state('');
  let solving = $state(false);
  const expression = $derived(formulaRepresentation(geometry.state, output, side));
  const source = $derived(expression && (selection || expression.id));
  const offers = $derived(
    expression && source
      ? actionsFor(expression, source).filter(
          (offer) =>
            ![
              'substitute',
              'normalize',
              'consume-shift',
              'compensate-left',
              'compensate-right',
            ].includes(offer.id),
        )
      : [],
  );
  const chosen = $derived(offers.find((offer) => offer.id === activeRule) ?? offers[0]);

  function perform(action: GeometryFormulaAction) {
    error = onAction(action) ?? '';
    if (!error) {
      rewriting = false;
      selection = '';
      argument = '';
    }
  }

  async function editRewrite() {
    if (!expression) return;
    rewriting = true;
    draft = format(expression);
    error = '';
    await tick();
    editor?.focus();
    editor?.select();
  }
</script>

<div class="formula-panel" role="group" aria-label={output.definition.label + ' operations'}>
  <div class="formula-tools">
    <h3>{geometry.definition.name} · {output.definition.label}</h3>
    <button type="button" aria-label="Close formula operations" onclick={onClose}>×</button>
  </div>
  {#if expression}
    {#if rewriting}
      <ExpressionSource
        label="Equivalent expression"
        bind:value={draft}
        bind:element={editor}
        invalid={!!error}
        onCommit={() => perform({ kind: 'rewrite', text: draft })}
        onCancel={() => {
          rewriting = false;
          error = '';
        }}
      />
      <div class="formula-tools">
        <button type="button" onclick={() => perform({ kind: 'rewrite', text: draft })}
          >Apply rewrite</button
        >
        <button
          type="button"
          onclick={() => {
            rewriting = false;
            error = '';
          }}>Cancel</button
        >
      </div>
    {:else}
      <div class="selection">
        <ExpressionNotation
          {expression}
          selected={selection}
          onSymbol={(id: string) => {
            selection = id;
            activeRule = '';
          }}
        />
      </div>
      {#if chosen && source}
        <div class="formula-tools">
          <select
            aria-label="Geometry operation"
            value={chosen.id}
            onchange={(event) => (activeRule = event.currentTarget.value)}
          >
            {#each offers as offer (offer.id)}
              <option value={offer.id}>{offer.name}</option>
            {/each}
          </select>
          <button
            type="button"
            onclick={() => {
              if (source)
                perform({
                  kind: 'rule',
                  request: { rule: chosen.id, source, argument: argument || undefined },
                });
            }}>Apply</button
          >
        </div>
        {#if chosen.parameter}
          <input aria-label="Operation argument" bind:value={argument} placeholder={chosen.parameter} />
        {/if}
      {/if}
      <button type="button" onclick={editRewrite}>Propose equivalent expression</button>
    {/if}
  {/if}
  {#if output.measurement && output.status !== 'invalid'}
    <div class="formula-tools more">
      <button type="button" onclick={() => perform({ kind: 'substitute' })}>Substitute dimensions</button
      >
      <button type="button" onclick={() => (solving = !solving)}>Solve for a dimension</button>
      <button type="button" onclick={() => onCalculation()}>Open formula in expression tile</button>
    </div>
    {#if solving}
      <div class="formula-tools">
        <input aria-label="Known measurement" bind:value={known} placeholder={output.measurement.unit} />
        <button type="button" disabled={!known.trim()} onclick={() => onCalculation(known)}
          >Make equation</button
        >
      </div>
    {/if}
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</div>

<style>
  .formula-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding: 9px;
    background: var(--surface);
    border-radius: 8px;
  }

  .formula-tools {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }

  .formula-tools > h3 {
    font-size: var(--pane-title-size);
    font-weight: var(--pane-title-weight);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .formula-tools.more {
    justify-content: flex-start;
  }

  .selection {
    overflow: auto;
  }

  .formula-panel :global(textarea),
  select,
  input,
  button {
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 5px;
    min-width: 0;
    padding: 4px 7px;
  }

  .formula-tools > input,
  .formula-tools > select {
    flex: 1 1 110px;
    max-width: 100%;
  }

  .formula-panel :global(textarea) {
    width: 100%;
    resize: none;
    font-family: var(--pane-expression-font);
  }

  button {
    max-width: 100%;
    white-space: normal;
    justify-self: start;
    cursor: pointer;
  }

  p {
    font-size: var(--pane-detail-size);
    color: var(--scene-negative);
    margin: 0;
  }
</style>
