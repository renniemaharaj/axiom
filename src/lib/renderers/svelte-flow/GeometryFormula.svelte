<script lang="ts">
  import { tick } from 'svelte';
  import { on } from 'svelte/events';
  import { ArrowLeftRight, Equal, ExternalLink, Repeat2, Variable, X } from 'lucide-svelte';
  import ExpressionSource from '../../components/ExpressionSource.svelte';
  import MathActionButton from '../../components/MathActionButton.svelte';
  import MathActionToolbar from '../../components/MathActionToolbar.svelte';
  import { format, walk } from '../../engine/mathematics/expression';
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

  type Tool = 'rule' | 'rewrite' | 'solve';

  let activeTool = $state<Tool>();
  let trigger: HTMLButtonElement | undefined;
  let form = $state<HTMLFormElement>();
  let selection = $state('');
  let argument = $state('');
  let activeRule = $state('');
  let draft = $state('');
  let error = $state('');
  let known = $state('');

  const expression = $derived(formulaRepresentation(geometry.state, output, side));
  const source = $derived(
    expression && (walk(expression).some((node) => node.id === selection) ? selection : expression.id),
  );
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
  const replacement = $derived(offers.find((offer) => offer.id === 'replace-operator'));
  const chosen = $derived(offers.find((offer) => offer.id === activeRule) ?? replacement ?? offers[0]);
  const ruleLabel = $derived(!replacement && chosen ? 'Transform expression' : 'Replace operator');
  const measurementUnavailable = $derived.by(() => {
    if (output.measurement && output.status !== 'invalid') return undefined;
    if ('reason' in output.result && output.result.reason) return output.result.reason;
    return 'Enter valid dimensions to calculate this measurement.';
  });

  function dismissTool(restoreFocus = false) {
    activeTool = undefined;
    error = '';
    if (restoreFocus) trigger?.focus();
    trigger = undefined;
  }

  function escapeTool(panel: HTMLElement) {
    const destroy = on(panel, 'keydown', (event) => {
      if (!activeTool || event.key !== 'Escape' || event.defaultPrevented) return;

      event.preventDefault();
      dismissTool(true);
    });
    return { destroy };
  }

  async function toggleTool(tool: Tool, button: HTMLButtonElement) {
    if (activeTool === tool) {
      dismissTool();
      return;
    }

    activeTool = tool;
    trigger = button;
    error = '';
    if (tool === 'rule') {
      activeRule = '';
      argument = '';
    } else if (tool === 'rewrite' && expression) {
      draft = format(expression);
    }

    await tick();
    if (activeTool !== tool) return;
    const field = form?.querySelector('select, input, textarea');
    if (field instanceof HTMLElement) field.focus();
    if (field instanceof HTMLTextAreaElement) field.select();
  }

  function selectSymbol(id: string) {
    selection = id;
    activeRule = '';
    argument = '';
    error = '';
    if (activeTool === 'rule' && !chosen) dismissTool();
  }

  function perform(action: GeometryFormulaAction) {
    const problem = onAction(action);
    if (problem) {
      error = problem;
      return;
    }

    dismissTool(true);
    selection = '';
  }

  function applyRule() {
    if (!chosen || !source) return;

    perform({
      kind: 'rule',
      request: { rule: chosen.id, source, argument: argument || undefined },
    });
  }

  function applyRewrite() {
    perform({ kind: 'rewrite', text: draft });
  }
</script>

<div
  class="formula-panel"
  role="group"
  aria-label={output.definition.label + ' operations'}
  use:escapeTool
>
  <div class="formula-heading">
    <h3>{geometry.definition.name} · {output.definition.label}</h3>
    <button class="close" type="button" aria-label="Close formula operations" onclick={onClose}>
      <X size={13} aria-hidden="true" />
    </button>
  </div>
  {#if expression}
    <div class="selection">
      <ExpressionNotation {expression} selected={selection} onSymbol={selectSymbol} />
    </div>
  {/if}
  <MathActionToolbar label="Formula actions">
    <MathActionButton
      icon={Repeat2}
      label={ruleLabel}
      unavailable={chosen
        ? undefined
        : expression
          ? 'Select an operator in the expression.'
          : 'This expression is unavailable.'}
      expanded={activeTool === 'rule'}
      onclick={(button: HTMLButtonElement) => void toggleTool('rule', button)}
    />
    <MathActionButton
      icon={Equal}
      label="Propose equivalent expression"
      unavailable={expression ? undefined : 'This expression is unavailable.'}
      expanded={activeTool === 'rewrite'}
      onclick={(button: HTMLButtonElement) => void toggleTool('rewrite', button)}
    />
    <MathActionButton
      icon={ArrowLeftRight}
      label="Substitute dimensions"
      unavailable={measurementUnavailable}
      onclick={() => {
        dismissTool();
        perform({ kind: 'substitute' });
      }}
    />
    <MathActionButton
      icon={Variable}
      label="Solve for a dimension"
      unavailable={measurementUnavailable}
      expanded={activeTool === 'solve'}
      onclick={(button: HTMLButtonElement) => void toggleTool('solve', button)}
    />
    <MathActionButton
      icon={ExternalLink}
      label="Open formula in expression tile"
      unavailable={measurementUnavailable}
      onclick={() => {
        dismissTool();
        onCalculation();
      }}
    />
  </MathActionToolbar>
  {#if activeTool === 'rule' && chosen && source}
    <form
      class="formula-fields"
      bind:this={form}
      onsubmit={(event) => {
        event.preventDefault();
        applyRule();
      }}
    >
      <select
        aria-label="Geometry operation"
        value={chosen.id}
        onchange={(event) => {
          activeRule = event.currentTarget.value;
          argument = '';
          error = '';
        }}
      >
        {#each offers as offer (offer.id)}
          <option value={offer.id}>{offer.name}</option>
        {/each}
      </select>
      {#if chosen.parameter}
        <input
          aria-label="Operation argument"
          bind:value={argument}
          placeholder={chosen.parameter}
          oninput={() => (error = '')}
        />
      {/if}
      <button type="submit" disabled={!!chosen.parameter && !argument.trim()}>Apply</button>
    </form>
  {:else if activeTool === 'rewrite' && expression}
    <form
      class="formula-fields"
      bind:this={form}
      onsubmit={(event) => {
        event.preventDefault();
        applyRewrite();
      }}
    >
      <ExpressionSource
        label="Equivalent expression"
        bind:value={draft}
        invalid={!!error}
        onInput={() => (error = '')}
        onCommit={applyRewrite}
        onCancel={() => dismissTool(true)}
      />
      <button type="submit">Apply rewrite</button>
      <button type="button" onclick={() => dismissTool(true)}>Cancel</button>
    </form>
  {:else if activeTool === 'solve' && output.measurement && !measurementUnavailable}
    <form
      class="formula-fields"
      bind:this={form}
      onsubmit={(event) => {
        event.preventDefault();
        if (known.trim()) onCalculation(known);
      }}
    >
      <input aria-label="Known measurement" bind:value={known} placeholder={output.measurement.unit} />
      <button type="submit" disabled={!known.trim()}>Make equation</button>
    </form>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</div>

<style>
  .formula-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 9px;
    padding: 9px;
    background: var(--surface);
    border-radius: 8px;
  }

  .formula-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  h3 {
    font-size: var(--pane-title-size);
    font-weight: var(--pane-title-weight);
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .close {
    display: grid;
    place-items: center;
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
  }

  .selection {
    overflow: auto;
    min-height: 35px;
    padding: 5px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--panel);
  }

  .formula-fields {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }

  .formula-fields :global(textarea),
  select,
  input,
  .formula-fields button,
  .close {
    color: var(--ink);
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 5px;
    min-width: 0;
  }

  select,
  input,
  .formula-fields button,
  .formula-fields :global(textarea) {
    max-width: 100%;
    padding: 4px 7px;
  }

  .formula-fields button:not(:disabled):hover,
  .close:hover {
    border-color: var(--accent-stroke);
    color: var(--accent-ink);
  }

  .formula-fields > input,
  .formula-fields > select {
    flex: 1 1 100%;
  }

  .formula-fields :global(textarea) {
    width: 100%;
    resize: none;
    font-family: var(--pane-expression-font);
  }

  p {
    font-size: var(--pane-detail-size);
    color: var(--danger);
    margin: 0;
  }
</style>
