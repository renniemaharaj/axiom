<script lang="ts">
  import SelectFrame from '../../components/ui/SelectFrame.svelte';
  import ExpressionSource from '../../components/ExpressionSource.svelte';
  import Button from '../../components/ui/Button.svelte';
  import type { FormulaEditor, GeometryFormulaProps } from './geometry-formula-editor.svelte';

  const {
    editor,
    output,
    onCalculation,
  }: {
    editor: FormulaEditor;
    output: GeometryFormulaProps['output'];
    onCalculation: GeometryFormulaProps['onCalculation'];
  } = $props();
  const chosen = $derived(editor.chosen);
  const { applyRule, applyRewrite, dismissTool } = $derived(editor);
  let known = $state('');
</script>

{#if editor.activeTool === 'rule' && chosen && editor.source}
  <form
    class="formula-fields"
    bind:this={editor.form}
    onsubmit={(event) => {
      event.preventDefault();
      applyRule();
    }}
  >
    <SelectFrame>
      <select
        aria-label="Geometry operation"
        value={chosen.id}
        onchange={(event) => editor.setRule(event.currentTarget.value)}
      >
        {#each editor.offers as offer (offer.id)}
          <option value={offer.id}>{offer.name}</option>
        {/each}
      </select>
    </SelectFrame>
    {#if chosen.parameter}
      <input
        aria-label="Operation argument"
        bind:value={editor.argument}
        placeholder={chosen.parameter}
        oninput={() => (editor.error = '')}
      />
    {/if}
    <Button tone="secondary" type="submit" disabled={!!chosen.parameter && !editor.argument.trim()}
      >Apply</Button
    >
  </form>
{:else if editor.activeTool === 'rewrite' && editor.expression}
  <form
    class="formula-fields"
    bind:this={editor.form}
    onsubmit={(event) => {
      event.preventDefault();
      applyRewrite();
    }}
  >
    <ExpressionSource
      label="Equivalent expression"
      bind:value={editor.draft}
      invalid={!!editor.error}
      onInput={() => (editor.error = '')}
      onCommit={applyRewrite}
      onCancel={() => dismissTool(true)}
    />
    <Button tone="secondary" type="submit">Apply rewrite</Button>
    <Button tone="secondary" onclick={() => dismissTool(true)}>Cancel</Button>
  </form>
{:else if editor.activeTool === 'solve' && output.measurement && !editor.measurementUnavailable}
  <form
    class="formula-fields"
    bind:this={editor.form}
    onsubmit={(event) => {
      event.preventDefault();
      if (known.trim()) onCalculation(known);
    }}
  >
    <input
      aria-label="Known measurement"
      bind:value={known}
      placeholder={output.measurement.unit === '1' ? 'Value' : output.measurement.unit}
    />
    <Button tone="secondary" type="submit" disabled={!known.trim()}>Make equation</Button>
  </form>
{/if}
